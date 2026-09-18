import { z } from 'zod';

export const CreateInventoryBatchSchema = z.object({
  productId: z.string().uuid(),
  batchLot: z.string().min(2).max(100),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be formatted as YYYY-MM-DD'),
  stockCount: z.number().int().positive('Stock count must be at least 1'),
  unitCost: z.number().positive('Unit cost must be positive'),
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
