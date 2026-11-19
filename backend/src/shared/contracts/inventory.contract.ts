import { z } from 'zod';

const SAFE_IMAGE_URL_REGEX =
  /^(https:\/\/[^\s]+|\/images\/[a-zA-Z0-9/_.-]+|data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+)$/;

export const SafeImageUrlSchema = z
  .string()
  .max(3_000_000, 'Image payload too large (max ~2.2MB)')
  .refine((val) => SAFE_IMAGE_URL_REGEX.test(val), {
    message: 'Image URL must be an https URL, local /images/ asset, or base64 PNG/JPEG/WebP data URI',
  });

export const CreateInventoryBatchSchema = z.object({
  productId: z.string().uuid(),
  batchLot: z.string().min(2).max(100),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be formatted as YYYY-MM-DD'),
  stockCount: z.number().int().positive('Stock count must be at least 1').max(10000),
  unitCost: z.number().positive('Unit cost must be positive').max(100000),
  brandName: z.string().max(150).optional(),
  imageUrl: SafeImageUrlSchema.optional(),
});
export type CreateInventoryBatchInput = z.infer<typeof CreateInventoryBatchSchema>;

export const InventoryBatchResponseSchema = z.object({
  batchId: z.string().uuid(),
  initialPrice: z.number().positive(),
  currentDiscountPrice: z.number().positive(),
  discountRate: z.number().min(0.20).max(0.75),
  status: z.enum(['ACTIVE', 'DELISTED_EXPIRED', 'SOLD_OUT']),
});
export type InventoryBatchResponse = z.infer<typeof InventoryBatchResponseSchema>;
