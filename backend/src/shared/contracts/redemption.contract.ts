import { z } from 'zod';
import { QRPayloadSchema } from './reservation.contract.ts';

export const VerifyRedemptionSchema = z.object({
  reservationId: z.string().uuid(),
  qrPayload: QRPayloadSchema,
  signature: z.string().min(32),
});
export type VerifyRedemptionInput = z.infer<typeof VerifyRedemptionSchema>;

export const RedemptionConfirmationSchema = z.object({
  status: z.literal('FULFILLED'),
  productName: z.string(),
  batchLot: z.string(),
  quantity: z.literal(1),
  fulfilledAt: z.string().datetime(),
  message: z.string(),
});
export type RedemptionConfirmation = z.infer<typeof RedemptionConfirmationSchema>;
