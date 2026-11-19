import { prisma } from '../db/prisma.ts';
import { AppError } from '../middlewares/error.middleware.ts';
import { daysUntilExpiry } from '../domain/dates.ts';
import { evaluateTSSG } from '../domain/tssg.ts';
import { calculateClampedDecay, calculateListingPrice } from '../domain/pricing.ts';
import type {
  CreateInventoryBatchInput,
  InventoryBatchResponse,
} from '../shared/contracts/inventory.contract.ts';

export interface BatchCustomMeta {
  brandName?: string;
  imageUrl?: string;
}

const MAX_CUSTOM_META_ENTRIES = 5000;
export const batchCustomMeta = new Map<string, BatchCustomMeta>();

function setBatchCustomMetaBounded(batchId: string, meta: BatchCustomMeta) {
  if (batchCustomMeta.size >= MAX_CUSTOM_META_ENTRIES && !batchCustomMeta.has(batchId)) {
    const oldestKey = batchCustomMeta.keys().next().value;
    if (oldestKey) batchCustomMeta.delete(oldestKey);
  }
  batchCustomMeta.set(batchId, meta);
}

export function resolveDefaultBrand(productName: string): string {
  const lower = (productName || '').toLowerCase();
  if (lower.includes('paracetamol') || lower.includes('acetaminophen')) return 'GSK Panadol';
  if (lower.includes('amoxicillin')) return 'Sanofi Amoxil';
  if (lower.includes('ciprofloxacin') || lower.includes('ofloxacin') || lower.includes('eye')) return 'Alcon Ciloxan';
  if (lower.includes('hydrocortisone')) return 'Pfizer Cortaid';
  if (lower.includes('saline') || lower.includes('chloride')) return 'B. Braun Medical';
  if (lower.includes('omeprazole')) return 'AstraZeneca Losec';
  if (lower.includes('povidone') || lower.includes('iodine')) return 'Mundipharma Betadine';
  return 'MoH Registered Brand';
}

export class InventoryService {
  /**
   * Ingest near-expiry inventory batch for authenticated pharmacy staff
   * Enforces TSSG safety gatekeeping and dynamic markdown pricing calculations.
   */
  static async ingestBatch(
    staffUserId: string,
    input: CreateInventoryBatchInput
  ): Promise<InventoryBatchResponse> {
    // 1. Strictly locate store owned/operated by authenticated staff member (no cross-store fallback)
    const store = await prisma.store.findFirst({
      where: { ownerId: staffUserId },
    });

    if (!store) {
      throw new AppError(403, 'FORBIDDEN', 'No verified store associated with this staff account');
    }

    // 2. Fetch exact pharmaceutical product and category (never fall back to a different product/TSSG category)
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

    const brandName = input.brandName?.trim() || resolveDefaultBrand(product.name);
    if (brandName || input.imageUrl) {
      setBatchCustomMetaBounded(batch.id, {
        brandName,
        imageUrl: input.imageUrl,
      });
    }

    return {
      batchId: batch.id,
      initialPrice: baseRetail,
      currentDiscountPrice,
      discountRate,
      status: batch.status,
    };
  }

  static async updateBatchMeta(staffUserId: string, batchId: string, meta: BatchCustomMeta) {
    const batch = await prisma.inventoryBatch.findUnique({
      where: { id: batchId },
      include: { store: true },
    });
    if (!batch) {
      throw new AppError(404, 'BATCH_NOT_FOUND', 'Inventory batch not found');
    }
    if (batch.store.ownerId !== staffUserId) {
      throw new AppError(403, 'FORBIDDEN', 'Cannot modify metadata for another store batch');
    }

    const existing = batchCustomMeta.get(batchId) || {};
    const updated: BatchCustomMeta = {
      brandName: meta.brandName !== undefined ? meta.brandName.trim().slice(0, 150) : existing.brandName,
      imageUrl: meta.imageUrl !== undefined ? meta.imageUrl : existing.imageUrl,
    };
    setBatchCustomMetaBounded(batchId, updated);
    return { batchId, ...updated };
  }

  /**
   * Withdraw / delist an active batch owned by the authenticated staff member's store
   */
  static async removeBatch(staffUserId: string, batchId: string) {
    const batch = await prisma.inventoryBatch.findUnique({
      where: { id: batchId },
      include: { store: true },
    });
    if (!batch) {
      throw new AppError(404, 'BATCH_NOT_FOUND', 'Inventory batch not found');
    }
    if (batch.store.ownerId !== staffUserId) {
      throw new AppError(403, 'FORBIDDEN', 'Cannot remove a batch belonging to another pharmacy');
    }

    const updated = await prisma.inventoryBatch.update({
      where: { id: batchId },
      data: { status: 'DELISTED_EXPIRED' },
    });

    return { id: updated.id, status: updated.status };
  }

  /**
   * List regulated pharmaceutical products catalog for staff ingestion dropdown
   */
  static async getProductsCatalog() {
    const products = await prisma.product.findMany({
      where: { isProhibited: false },
      include: { category: true },
      orderBy: { name: 'asc' },
    });

    return products.map((p) => ({
      id: p.id,
      name: p.name,
      defaultBrand: resolveDefaultBrand(p.name),
      activeIngredient: p.activeIngredient,
      dosageForm: p.dosageForm,
      categoryCode: p.category.code,
      categoryName: `${p.category.code} • ${p.category.name} (${p.standardCourseDays}d course + ${p.category.defaultSafetyDays}d buffer)`,
      cutoffDays: p.standardCourseDays + p.category.defaultSafetyDays,
      categorySafetyDays: p.category.defaultSafetyDays,
      standardCourseDays: p.standardCourseDays,
      baseRetailPrice: Number(p.baseRetailPrice),
    }));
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
      where: { storeId: store.id, status: 'ACTIVE' },
      include: { product: { include: { category: true } } },
      orderBy: { expiryDate: 'asc' },
    });

    return batches.map((b) => {
      const initialPrice = Number(b.product.baseRetailPrice);
      const currentDiscountPrice = Number(b.currentDiscountPrice);
      const discountRate = initialPrice > 0 ? Number(((initialPrice - currentDiscountPrice) / initialPrice).toFixed(2)) : 0.25;
      const custom = batchCustomMeta.get(b.id);
      const brandName = custom?.brandName || resolveDefaultBrand(b.product.name);

      return {
        id: b.id,
        productName: b.product.name,
        brandName,
        imageUrl: custom?.imageUrl,
        category: b.product.category.code,
        product: {
          name: b.product.name,
          brandName,
          categoryCode: b.product.category.code,
          dosageForm: b.product.dosageForm,
        },
        batchLot: b.batchLot,
        expiryDate: b.expiryDate.toISOString().slice(0, 10),
        daysToExpiry: daysUntilExpiry(b.expiryDate.toISOString()),
        totalStock: b.totalStock,
        availableStock: b.availableStock,
        heldStock: b.heldStock,
        unitCost: Number(b.unitCost),
        initialPrice,
        currentDiscountPrice,
        discountRate,
        status: b.status,
      };
    });
  }
}
