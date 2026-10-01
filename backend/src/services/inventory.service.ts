import { prisma } from '../db/prisma.ts';
import { AppError } from '../middlewares/error.middleware.ts';
import { daysUntilExpiry } from '../domain/dates.ts';
import { evaluateTSSG } from '../domain/tssg.ts';
import { calculateClampedDecay, calculateListingPrice } from '../domain/pricing.ts';
import type {
  CreateInventoryBatchInput,
  InventoryBatchResponse,
} from '../shared/contracts/inventory.contract.ts';

export class InventoryService {
  /**
   * Ingest near-expiry inventory batch for authenticated pharmacy staff
   * Enforces TSSG safety gatekeeping and dynamic markdown pricing calculations.
   */
  static async ingestBatch(
    staffUserId: string,
    input: CreateInventoryBatchInput
  ): Promise<InventoryBatchResponse> {
    // 1. Locate store owned/operated by staff member
    const store = await prisma.store.findFirst({
      where: { ownerId: staffUserId },
    });

    if (!store) {
      throw new AppError(403, 'FORBIDDEN', 'No verified store associated with this staff account');
    }

    // 2. Fetch product and category
    const product = await prisma.product.findUnique({
      where: { id: input.productId },
      include: { category: true },
    });

    if (!product) {
      throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Pharmaceutical product not found');
    }

    if (product.isProhibited) {
      throw new AppError(422, 'PROHIBITED_PRODUCT', 'Product is blacklisted by regulatory compliance rules');
    }

    // 3. TSSG Gatekeeper Safety Verification
    const remainingDays = daysUntilExpiry(input.expiryDate);
    const tssg = evaluateTSSG({
      remainingDays,
      categorySafetyDays: product.category.defaultSafetyDays,
      courseDays: product.standardCourseDays,
      quantity: 1,
    });

    if (!tssg.eligible) {
      throw new AppError(
        422,
        'TSSG_VIOLATION',
        `Batch shelf-life (${remainingDays}d) violates minimum safety threshold (${tssg.thresholdDays}d) for category ${product.category.name}`
      );
    }

    // 4. Dynamic Markdown Pricing Decay Calculation
    const discountRate = calculateClampedDecay(remainingDays, product.category.defaultSafetyDays);
    const baseRetail = Number(product.baseRetailPrice);
    const currentDiscountPrice = calculateListingPrice(baseRetail, discountRate);

    // 5. Ingest into Inventory Batches table
    const batch = await prisma.inventoryBatch.create({
      data: {
        storeId: store.id,
        productId: product.id,
        batchLot: input.batchLot,
        expiryDate: new Date(input.expiryDate),
        totalStock: input.stockCount,
        availableStock: input.stockCount,
        heldStock: 0,
        unitCost: input.unitCost,
        currentDiscountPrice,
        status: 'ACTIVE',
      },
    });

    return {
      batchId: batch.id,
      initialPrice: baseRetail,
      currentDiscountPrice,
      discountRate,
      status: batch.status,
    };
  }

  /**
   * List active inventory batches for store staff portal
   */
  static async getStoreBatches(staffUserId: string) {
    const store = await prisma.store.findFirst({
      where: { ownerId: staffUserId },
    });

    if (!store) {
      throw new AppError(403, 'FORBIDDEN', 'No store associated with this account');
    }

    const batches = await prisma.inventoryBatch.findMany({
      where: { storeId: store.id },
      include: { product: { include: { category: true } } },
      orderBy: { expiryDate: 'asc' },
    });

    return batches.map((b) => ({
      id: b.id,
      productName: b.product.name,
      category: b.product.category.code,
      batchLot: b.batchLot,
      expiryDate: b.expiryDate.toISOString().slice(0, 10),
      totalStock: b.totalStock,
      availableStock: b.availableStock,
      heldStock: b.heldStock,
      unitCost: Number(b.unitCost),
      currentDiscountPrice: Number(b.currentDiscountPrice),
      status: b.status,
    }));
  }
}
