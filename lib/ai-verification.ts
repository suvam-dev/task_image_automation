import { GoogleGenAI } from '@google/genai';
import sharp from 'sharp';

export interface AIVerificationResult {
  isPassed: boolean;
  isFashion: boolean;
  hasHuman: boolean;
  isStockImage: boolean;
  isTiltedOrMisaligned: boolean;
  hasPIIText: boolean;
  category?: string;
  rejectionReason?: string;
  usage?: {
    promptTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
  };
}

/**
 * Safely extracts and parses JSON responses from Gemini.
 * Includes control character sanitization, unquoted key repair, and fallback regex extraction.
 */
function safeParseJSON(rawText: string): any {
  let jsonString = rawText.trim();
  const match = rawText.match(/\{[\s\S]*\}/);
  if (match) {
    jsonString = match[0];
  }

  try {
    return JSON.parse(jsonString);
  } catch {
    try {
      // 1. Sanitize control characters inside strings
      const sanitized = jsonString.replace(/[\u0000-\u001F\u007F-\u009F]/g, (c) => {
        if (c === '\n') return '\\n';
        if (c === '\r') return '\\r';
        if (c === '\t') return '\\t';
        return ' ';
      });

      // 2. Fix unquoted keys if present (e.g. TiltedOrMisaligned: -> "isTiltedOrMisaligned":)
      const fixedKeys = sanitized.replace(/([{,]\s*)([a-zA-Z0-9_]+)\s*:/g, '$1"$2":');
      return JSON.parse(fixedKeys);
    } catch {
      // 3. Fallback regex extraction for each key if JSON syntax is malformed
      console.warn('JSON.parse failed completely. Running regex attribute extraction fallback on raw text.');
      const isFashion = /"isFashion"\s*:\s*true|isFashion\s*:\s*true/i.test(rawText);
      const hasHuman = /"hasHuman"\s*:\s*true|hasHuman\s*:\s*true/i.test(rawText);
      const isStockImage = /"isStockImage"\s*:\s*true|isStockImage\s*:\s*true/i.test(rawText);
      const isTiltedOrMisaligned = /"isTiltedOrMisaligned"\s*:\s*true|isTiltedOrMisaligned\s*:\s*true|TiltedOrMisaligned/i.test(rawText);
      const hasPIIText = /"hasPIIText"\s*:\s*true|hasPIIText\s*:\s*true/i.test(rawText);

      const categoryMatch = rawText.match(/"category"\s*:\s*"([^"]+)"|category\s*:\s*"([^"]+)"/i);
      const category = categoryMatch ? (categoryMatch[1] || categoryMatch[2]) : 'Fashion Item';

      const reasonMatch = rawText.match(/"rejectionReason"\s*:\s*"([^"]+)"|rejectionReason\s*:\s*"([^"]+)"/i);
      const rejectionReason = reasonMatch ? (reasonMatch[1] || reasonMatch[2]) : undefined;

      return {
        isFashion,
        hasHuman,
        isStockImage,
        isTiltedOrMisaligned,
        hasPIIText,
        category,
        rejectionReason,
      };
    }
  }
}

/**
 * Collects all configured Gemini API keys from environment variables (GEMINI_API_KEY, GEMINI_API_KEY_2...10)
 */
function getAvailableApiKeys(): string[] {
  const keys: string[] = [];

  for (let i = 1; i <= 10; i++) {
    const envVar = i === 1 ? 'GEMINI_API_KEY' : `GEMINI_API_KEY_${i}`;
    const val = process.env[envVar];
    if (val) keys.push(val);
  }

  if (process.env.GEMINI_API_KEYS) {
    const splitKeys = process.env.GEMINI_API_KEYS.split(',').map((k) => k.trim());
    keys.push(...splitKeys);
  }

  // Unique list of non-empty, non-placeholder keys with quotes removed
  return Array.from(
    new Set(
      keys
        .map((k) => k.replace(/^["']|["']$/g, '').trim())
        .filter(
          (key) =>
            key &&
            key !== 'your_gemini_api_key' &&
            key !== 'your_gemini_api_key_here'
        )
    )
  );
}

/**
 * Uses Google Gemini Vision API to analyze an image for fashion verification, human model detection, stock photo detection, item alignment, & PII text moderation.
 * Supports multi-API-key fallback rotation across all 4 keys & automatic image resizing (max 768px).
 */
export async function verifyImageWithAI(
  buffer: Buffer,
  mimeType: string
): Promise<AIVerificationResult> {
  const apiKeys = getAvailableApiKeys();

  // Fallback mode if no API keys are configured (for dev/offline testing)
  if (apiKeys.length === 0) {
    console.warn('No valid GEMINI_API_KEY configured. Running dev fallback verification.');
    return {
      isPassed: true,
      isFashion: true,
      hasHuman: false,
      isStockImage: false,
      isTiltedOrMisaligned: false,
      hasPIIText: false,
      category: 'Fashion Item (Dev Mode)',
    };
  }

  try {
    // Resizing optimization: Resize large image buffers to max 768px box to minimize Gemini Vision tokens (~258 tokens per tile)
    let processedBuffer = buffer;
    let processedMimeType = mimeType;

    try {
      processedBuffer = await sharp(buffer)
        .resize({ width: 512, height: 512, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 80 })
        .toBuffer();
      processedMimeType = 'image/jpeg';
    } catch (resizeErr) {
      console.warn('Image resizing skipped, proceeding with original image:', resizeErr);
    }

    const prompt = `You are a strict marketplace image compliance inspector for a premium fashion platform.
Analyze this image and answer the following criteria in valid JSON:

1. "isFashion": Does the image contain a primary fashion product (e.g. clothing, shirts, pants, dresses, footwear/shoes, bags, backpacks, fashion accessories, hats, jewelry, sunglasses, watches, coats, jackets)? Answer true or false.
2. "hasHuman": Does the image contain a human face, human body, mannequin, or human model wearing or holding the item? Answer true or false.
   IMPORTANT INSTRUCTION FOR HUMAN MODELS & BODIES: Photos MUST ONLY feature the garment/product itself (e.g. flat lay, isolated product photography, hanger, or shoes/bag on a plain surface). If a human face, model, torso, leg, hand, or body part is visible in the photo, return true for "hasHuman" so it is rejected.
3. "isStockImage": Is this a commercial stock photo, stock image catalog photo, or image containing stock agency watermarks (e.g., Getty Images, Shutterstock, iStock, Alamy), studio model stock shots, or promotional watermarked graphics? Answer true or false.
4. "isTiltedOrMisaligned": Is the product item severely tilted, crooked, rotated sideways (90° or 270°), upside-down (180°), or poorly aligned instead of being straight and upright? Answer true or false.
   IMPORTANT INSTRUCTION FOR ALIGNMENT: Product items (e.g., shoes, shirts, pants, jackets, bags) should be presented straight, upright, and well-aligned. If the garment or item is rotated sideways, upside-down, diagonally skewed, or severely crooked, return true for "isTiltedOrMisaligned".
5. "hasPIIText": Does any text embedded or visible inside the image contain personal contact information or PII (such as personal phone numbers, email addresses, personal full names, social media handles like @username, website links, or ID numbers)? Answer true or false.
   IMPORTANT INSTRUCTION FOR TEXT: Normal graphic text on t-shirts, brand logos (e.g., NIKE, ADIDAS, SUPREME), garment tags, size labels, or general aesthetic slogans are ALLOWED (return false for hasPIIText). ONLY return true for hasPIIText if the text contains personal contact details, emails, phone numbers, or social media handles.
6. "category": Identify the fashion category if present (e.g. clothing, footwear, bags, accessories, jewelry, outerwear, or non-fashion).
7. "rejectionReason": If isFashion is false, hasHuman is true, isStockImage is true, isTiltedOrMisaligned is true, OR hasPIIText is true, provide a short 1-sentence user-friendly explanation of why it was rejected. Otherwise return null.

Return ONLY a JSON object matching this schema:
{
  "isFashion": boolean,
  "hasHuman": boolean,
  "isStockImage": boolean,
  "isTiltedOrMisaligned": boolean,
  "hasPIIText": boolean,
  "category": string,
  "rejectionReason": string | null
}`;

    const base64Image = processedBuffer.toString('base64');
    const candidateModels = ['gemini-1.5-flash', 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-latest'];

    let responseText = '';
    let usageData: AIVerificationResult['usage'] = undefined;
    let lastError: unknown = null;

    // Multi-key & Multi-model fallback loop
    keyLoop: for (let keyIdx = 0; keyIdx < apiKeys.length; keyIdx++) {
      const apiKey = apiKeys[keyIdx];
      const ai = new GoogleGenAI({ apiKey });

      for (const modelName of candidateModels) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: [
              {
                role: 'user',
                parts: [
                  { text: prompt },
                  {
                    inlineData: {
                      mimeType: processedMimeType,
                      data: base64Image,
                    },
                  },
                ],
              },
            ],
            config: {
              responseMimeType: 'application/json',
              maxOutputTokens: 500,
              temperature: 0.1,
            },
          });

          if (response.text) {
            responseText = response.text;
            if (response.usageMetadata) {
              usageData = {
                promptTokens: response.usageMetadata.promptTokenCount,
                outputTokens: response.usageMetadata.candidatesTokenCount,
                totalTokens: response.usageMetadata.totalTokenCount,
              };
              console.log(
                `[Gemini Token Count - Key #${keyIdx + 1} (${modelName})]: Input=${usageData.promptTokens}, Output=${usageData.outputTokens}, Total=${usageData.totalTokens}`
              );
            }
            break keyLoop; // Successfully generated content! Exit outer loop.
          }
        } catch (err) {
          lastError = err;
          console.warn(
            `Key #${keyIdx + 1} (${apiKey.substring(0, 8)}...) with model ${modelName} failed/rate-limited. Rotating to next key...`
          );
        }
      }
    }

    if (!responseText) {
      throw lastError || new Error('All configured Gemini API keys and models failed to process image.');
    }

    const parsed = safeParseJSON(responseText);

    const isFashion = Boolean(parsed.isFashion);
    const hasHuman = Boolean(parsed.hasHuman);
    const isStockImage = Boolean(parsed.isStockImage);
    const isTiltedOrMisaligned = Boolean(parsed.isTiltedOrMisaligned);
    const hasPIIText = Boolean(parsed.hasPIIText);

    let rejectionReason: string | undefined;

    if (hasHuman) {
      rejectionReason = parsed.rejectionReason || 'Image rejected: Photos containing human models, faces, or body parts wearing the item are not allowed. Please upload garment-only photos (flat lay, hanger, or isolated product shot).';
    } else if (isStockImage) {
      rejectionReason = parsed.rejectionReason || 'Image rejected: Commercial stock photos or watermarked studio images are not allowed. Please upload original product photography.';
    } else if (isTiltedOrMisaligned) {
      rejectionReason = parsed.rejectionReason || 'Image rejected: Product item is tilted, crooked, or misaligned. Please upload a straight, upright product photo.';
    } else if (!isFashion && hasPIIText) {
      rejectionReason = 'Image rejected: Does not contain a fashion product and contains personal contact details.';
    } else if (!isFashion) {
      rejectionReason = parsed.rejectionReason || 'Image rejected: Must contain a fashion product (clothing, shoes, bags, accessories).';
    } else if (hasPIIText) {
      rejectionReason = parsed.rejectionReason || 'Image rejected: Images containing personal contact info (phone numbers, emails, handles) are not allowed.';
    }

    const isPassed = isFashion && !hasHuman && !isStockImage && !isTiltedOrMisaligned && !hasPIIText;

    return {
      isPassed,
      isFashion,
      hasHuman,
      isStockImage,
      isTiltedOrMisaligned,
      hasPIIText,
      category: parsed.category || 'Fashion Item',
      rejectionReason,
      usage: usageData,
    };
  } catch (error: any) {
    console.error('Error during AI image verification:', error);
    const detailMsg = error?.message || 'Unable to complete image verification check.';
    return {
      isPassed: false,
      isFashion: false,
      hasHuman: false,
      isStockImage: false,
      isTiltedOrMisaligned: false,
      hasPIIText: false,
      rejectionReason: `AI Service Error: ${detailMsg}`,
    };
  }
}
