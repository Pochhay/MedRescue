import { z } from 'zod';

export const CategoryCodeSchema = z.enum(['CAT_A', 'CAT_B', 'CAT_C', 'CAT_D']);
export type CategoryCode = z.infer<typeof CategoryCodeSchema>;

export const SearchListingsQuerySchema = z.object({
  lat: z.coerce.number().min(-90.0).max(90.0),
  lng: z.coerce.number().min(-180.0).max(180.0),
  radius: z.coerce.number().int().min(1000).max(50000).default(5000),
  category: CategoryCodeSchema.optional(),
  minDiscount: z.coerce.number().min(0.20).max(0.75).default(0.20),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(20),
});
export type SearchListingsQuery = z.infer<typeof SearchListingsQuerySchema>;

export const ListingDealItemSchema = z.object({
  batchId: z.string().uuid(),
  batchLot: z.string().optional(),
  productName: z.string(),
  brandName: z.string().optional(),
  imageUrl: z.string().optional(),
  activeIngredient: z.string(),
  categoryCode: CategoryCodeSchema,
  dosageForm: z.string(),
  store: z.object({
    id: z.string().uuid(),
    name: z.string(),
    address: z.string(),
    latitude: z.number(),
    longitude: z.number(),
    fulfillmentReliability: z.number().min(0.0).max(1.0),
  }),
  baseRetailPrice: z.number().positive(),
  currentDiscountPrice: z.number().positive(),
  discountRate: z.number().min(0.20).max(0.75),
  expiryDate: z.string(),
  daysToExpiry: z.number().int().nonnegative(),
  availableStock: z.number().int().nonnegative(),
  distanceMeters: z.number().nonnegative(),
  rankingScore: z.number().min(0.0).max(1.0),
});
export type ListingDealItem = z.infer<typeof ListingDealItemSchema>;
