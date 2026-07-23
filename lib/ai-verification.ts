import { GoogleGenAI } from '@google/genai';

export interface AIVerificationResult {
  isPassed: boolean;
  isFashion: boolean;
  hasText: boolean;
  category?: string;
  rejectionReason?: string;
}

/**
 * Uses Google Gemini Vision API to analyze an image for fashion verification & text detection.
 * Requirements:
 * 1. Must contain fashion products (clothing, footwear, bags, accessories, jewelry).
 * 2. Must NOT contain readable text, watermarks, or text overlays.
 */
export async function verifyImageWithAI(
  buffer: Buffer,
  mimeType: string
): Promise<AIVerificationResult> {
  const apiKey = process.env.GEMINI_API_KEY;

  // Fallback mode if API key is not configured (for dev/offline testing)
  if (!apiKey || apiKey === 'your_gemini_api_key') {
    console.warn('GEMINI_API_KEY not configured. Running fallback verification check.');
    return {
      isPassed: true,
      isFashion: true,
      hasText: false,
      category: 'fashion item (fallback verification)',
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey });

    const prompt = `You are a strict marketplace image compliance inspector for a high-end fashion platform.
Analyze this image and answer the following two criteria precisely in valid JSON:

1. "isFashion": Does the image contain a primary fashion product (e.g. clothing, shirts, pants, dresses, footwear/shoes, bags, backpacks, fashion accessories, hats, jewelry, sunglasses, watches, coats, jackets)? Answer true or false.
2. "hasText": Does the image contain any readable human text, embedded letters, words, brand text overlays, watermarks, promotional text, website URLs, or phone numbers? Answer true or false. Note: Tiny non-intrusive brand logos etched on clothing are allowed, but any prominent text, written words, watermarks, or text overlays MUST return true.
3. "category": Identify the fashion category if present (e.g. clothing, footwear, bags, accessories, jewelry, outerwear, or non-fashion).
4. "rejectionReason": If isFashion is false OR hasText is true, provide a short 1-sentence user-friendly explanation of why it was rejected. Otherwise return null.

Return ONLY a JSON object matching this schema:
{
  "isFashion": boolean,
  "hasText": boolean,
  "category": string,
  "rejectionReason": string | null
}`;

    const base64Image = buffer.toString('base64');

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType,
                data: base64Image,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
      },
    });

    const responseText = response.text || '';
    const parsed = JSON.parse(responseText);

    const isFashion = Boolean(parsed.isFashion);
    const hasText = Boolean(parsed.hasText);

    let rejectionReason: string | undefined;

    if (!isFashion && hasText) {
      rejectionReason = 'Image rejected: Does not contain a fashion product and contains text/watermarks.';
    } else if (!isFashion) {
      rejectionReason = parsed.rejectionReason || 'Image rejected: Must contain a fashion product (clothing, shoes, bags, accessories).';
    } else if (hasText) {
      rejectionReason = parsed.rejectionReason || 'Image rejected: Images containing text, watermarks, or text overlays are not allowed.';
    }

    const isPassed = isFashion && !hasText;

    return {
      isPassed,
      isFashion,
      hasText,
      category: parsed.category || 'fashion item',
      rejectionReason,
    };
  } catch (error) {
    console.error('Error during AI image verification:', error);
    // Graceful error fallback
    return {
      isPassed: false,
      isFashion: false,
      hasText: false,
      rejectionReason: 'Unable to complete AI verification for this image. Please try again.',
    };
  }
}
