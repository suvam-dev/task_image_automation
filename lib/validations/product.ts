import { z } from 'zod';

/**
 * PII (Personally Identifiable Information) detection regular expressions.
 * Technical requirement: No personal information such as email addresses,
 * phone numbers, social media links/handles, or IDs can be provided or accepted.
 */
export const PII_PATTERNS = {
  // Matches email addresses (e.g. test@example.com)
  email: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/gi,

  // Matches phone numbers (10+ digits, international formats, dash/dot/space formatted)
  phone: /(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}|\b\d{10}\b/g,

  // Matches social media handles (@username) and platforms (instagram, twitter, facebook, telegram, whatsapp, etc.)
  social: /(?:instagram\.com|twitter\.com|x\.com|facebook\.com|t\.me|wa\.me|linkedin\.com|tiktok\.com|@[\w_]{3,})/gi,

  // Matches web URLs / links
  url: /(https?:\/\/[^\s]+|www\.[^\s]+)/gi,

  // Matches credit card numbers or 12-16 digit national IDs
  idOrCard: /\b(?:\d[ -]*?){13,16}\b/g,
};

/**
 * Helper function to detect PII in a given text string.
 * Returns an array of detected PII types/reasons, or null if clean.
 */
export function detectPII(text: string): string[] {
  const detected: string[] = [];

  if (PII_PATTERNS.email.test(text)) {
    detected.push('email addresses');
  }
  // Reset regex index state due to global flag 'g'
  PII_PATTERNS.email.lastIndex = 0;

  if (PII_PATTERNS.phone.test(text)) {
    detected.push('phone numbers');
  }
  PII_PATTERNS.phone.lastIndex = 0;

  if (PII_PATTERNS.social.test(text)) {
    detected.push('social media links or @handles');
  }
  PII_PATTERNS.social.lastIndex = 0;

  if (PII_PATTERNS.url.test(text)) {
    detected.push('website links');
  }
  PII_PATTERNS.url.lastIndex = 0;

  if (PII_PATTERNS.idOrCard.test(text)) {
    detected.push('identification or card numbers');
  }
  PII_PATTERNS.idOrCard.lastIndex = 0;

  return detected;
}

/**
 * Custom Zod validator refinement to reject strings containing PII.
 */
const piiFreeString = z.string().superRefine((val, ctx) => {
  const piiTypes = detectPII(val);
  if (piiTypes.length > 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Personal information is not allowed (detected: ${piiTypes.join(', ')}).`,
    });
  }
});

/**
 * Verified Image schema for form submission.
 */
export const ProductImageSchema = z.object({
  url: z.string().url('Invalid image URL'),
  publicId: z.string().min(1, 'Public ID is required'),
});

/**
 * Product Listing Zod Schema
 */
export const ProductListingSchema = z.object({
  title: piiFreeString
    .pipe(z.string().min(3, 'Title must be at least 3 characters').max(120, 'Title cannot exceed 120 characters')),
  description: piiFreeString
    .pipe(z.string().min(10, 'Description must be at least 10 characters').max(2000, 'Description cannot exceed 2000 characters')),
  images: z
    .array(ProductImageSchema)
    .min(2, 'You must upload at least 2 verified images')
    .max(5, 'You cannot upload more than 5 images'),
});

export type ProductListingFormValues = z.infer<typeof ProductListingSchema>;

/**
 * Image file metadata validation constraints.
 */
export const IMAGE_VALIDATION_CONSTRAINTS = {
  MAX_SIZE_BYTES: 5 * 1024 * 1024, // 5MB
  ALLOWED_TYPES: ['image/jpeg', 'image/png', 'image/jpg'],
  MIN_IMAGES: 2,
  MAX_IMAGES: 5,
};
