import { z } from 'zod';

export const ReservationStatusSchema = z.enum([
  'HELD',
  'FULFILLED',
  'EXPIRED_RELEASED',
  'CANCELLED_BY_USER',
  'VOIDED_BY_STORE',
]);
export type ReservationStatus = z.infer<typeof ReservationStatusSchema>;

export const CreateReservationSchema = z
  .object({
    inventoryBatchId: z.string().uuid().optional(),
    listingId: z.string().uuid().optional(),
    quantity: z.literal(1, {
      errorMap: () => ({ message: 'MedRescue enforces strict limit Q = 1 per reservation for near-expiry lines.' }),
    }),
  })
  .refine((data) => data.inventoryBatchId || data.listingId, {
    message: 'Either inventoryBatchId or listingId must be provided',
    path: ['inventoryBatchId'],
  })
  .transform((data) => ({
    inventoryBatchId: (data.inventoryBatchId || data.listingId) as string,
    quantity: data.quantity,
  }));
export type CreateReservationInput = z.infer<typeof CreateReservationSchema>;

export const QRPayloadSchema = z.object({
  rid: z.string().uuid(),
  sid: z.string().uuid(),
  bid: z.string().uuid(),
  qty: z.literal(1),
  exp: z.number().int().positive(),
});
export type QRPayload = z.infer<typeof QRPayloadSchema>;

export const ReservationResponseSchema = z.object({
  reservation: z.object({
    id: z.string().uuid(),
    inventoryBatchId: z.string().uuid(),
    productName: z.string(),
    storeName: z.string(),
    storeAddress: z.string().optional(),
    storeLatitude: z.number().optional(),
    storeLongitude: z.number().optional(),
    reservedQuantity: z.literal(1),
    unitPriceAtHold: z.number().positive(),
    status: ReservationStatusSchema,
    expiresAt: z.string().datetime(),
    holdDurationMinutes: z.literal(120),
  }),
  qrToken: z.object({
    payload: QRPayloadSchema,
    signature: z.string().min(32),
  }),
});
export type ReservationResponse = z.infer<typeof ReservationResponseSchema>;
