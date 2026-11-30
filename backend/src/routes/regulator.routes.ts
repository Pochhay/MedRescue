import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.ts';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.ts';
import { daysUntilExpiry } from '../domain/dates.ts';
import { batchCustomMeta, resolveDefaultBrand } from '../services/inventory.service.ts';
import { leaseWorker } from '../workers/lease.worker.ts';

export const regulatorRouter = Router();

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isSafeLicenseRef(val: string): boolean {
  const lower = val.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return false;
  }
  return val.length <= 500;
}

export interface CustomCategoryEntry {
  id: string;
  code: string;
  name: string;
  defaultSafetyDays: number;
  description: string | null;
}

// Runtime registry for Regulator-added custom therapeutic categories (e.g. CAT_E, CAT_F)
export const customCategoriesMap = new Map<string, CustomCategoryEntry>();

const CreateRegulatorProductSchema = z.object({
  name: z.string().trim().min(2, 'Medicine name is required').max(255),
  activeIngredient: z.string().trim().min(2, 'Active ingredient is required').max(255),
  dosageForm: z.string().trim().min(2, 'Dosage form is required').max(100),
  categoryCode: z.enum(['CAT_A', 'CAT_B', 'CAT_C', 'CAT_D']),
  standardCourseDays: z.coerce.number().int().min(1).max(180).default(7),
  baseRetailPrice: z.coerce.number().positive('Retail price must be greater than $0').max(10000),
  barcode: z.string().trim().min(4, 'Barcode must be at least 4 characters').max(50),
  registrationId: z.string().trim().min(3, 'MoH registration ID is required').max(100),
});

regulatorRouter.get('/overview', requireAuth, requireRole('ADMIN'), async (_req, res, next) => {
  try {
    const [stores, auditLogs, batches, categories, products, users] = await Promise.all([
      prisma.store.findMany({
        orderBy: { createdAt: 'asc' },
        include: {
          _count: {
            select: { inventoryBatches: true, reservations: true },
          },
        },
      }),
      prisma.complianceAuditLog.findMany({
        orderBy: { timestamp: 'desc' },
        take: 50,
      }),
      prisma.inventoryBatch.findMany({
        orderBy: { expiryDate: 'asc' },
        take: 50,
        include: {
          product: { include: { category: true } },
          store: true,
        },
      }),
      prisma.category.findMany({
        orderBy: { code: 'asc' },
      }),
      prisma.product.findMany({
        orderBy: { createdAt: 'desc' },
        include: { category: true },
      }),
      prisma.user.findMany({
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          email: true,
          role: true,
          reliabilityScore: true,
        },
      }),
    ]);

    const storeMap = new Map(stores.map((s) => [s.id, s.name]));

    res.status(200).json({
      success: true,
      data: {
        stores: stores.map((s) => ({
          id: s.id,
          name: s.name,
          licenseNumber: s.licenseNumber,
          address: s.address,
          phone: s.phone,
          latitude: s.latitude,
          longitude: s.longitude,
          isVerified: s.isVerified,
          fulfillmentReliability: s.fulfillmentReliability,
          activeBatchCount: s._count.inventoryBatches,
          reservationCount: s._count.reservations,
        })),
        auditLogs: auditLogs.map((log) => ({
          id: log.id,
          reservationId: log.reservationId,
          storeId: log.storeId,
          storeName: storeMap.get(log.storeId) || 'Central Community Pharmacy',
          inventoryBatchId: log.inventoryBatchId,
          productName: log.productName,
          brandName: resolveDefaultBrand(log.productName),
          registrationId: log.registrationId,
          batchLot: log.batchLot,
          expiryDate: log.expiryDate.toISOString().slice(0, 10),
          daysToExpiryAtPickup: log.daysToExpiryAtPickup,
          action: log.action,
          timestamp: log.timestamp.toISOString(),
        })),
        batches: batches.map((b) => {
          const custom = batchCustomMeta.get(b.id);
          return {
            id: b.id,
            batchLot: b.batchLot,
            productName: b.product.name,
            brandName: custom?.brandName || resolveDefaultBrand(b.product.name),
            imageUrl: custom?.imageUrl,
            registrationId: b.product.registrationId,
            categoryCode: b.product.category.code,
            safetyCutoffDays: b.product.category.defaultSafetyDays,
            storeId: b.storeId,
            storeName: b.store.name,
            expiryDate: b.expiryDate.toISOString().slice(0, 10),
            daysToExpiry: daysUntilExpiry(b.expiryDate),
            availableStock: b.availableStock,
            heldStock: b.heldStock,
            currentDiscountPrice: Number(b.currentDiscountPrice),
            baseRetailPrice: Number(b.product.baseRetailPrice),
            status: b.status,
          };
        }),
        categories: [
          ...categories.map((c) => {
            const customOverride = customCategoriesMap.get(c.code);
            return customOverride || {
              id: c.id,
              code: c.code,
              name: c.name,
              defaultSafetyDays: c.defaultSafetyDays,
              description: c.description,
            };
          }),
          ...Array.from(customCategoriesMap.values()).filter(
            (cc) => !categories.some((c) => c.code === cc.code)
          ),
        ],
        products: products.map((p) => ({
          id: p.id,
          name: p.name,
          activeIngredient: p.activeIngredient,
          dosageForm: p.dosageForm,
          standardCourseDays: p.standardCourseDays,
          baseRetailPrice: Number(p.baseRetailPrice),
          barcode: p.barcode,
          registrationId: p.registrationId,
          isProhibited: p.isProhibited,
          categoryCode: p.category.code,
          categoryName: p.category.name,
          defaultSafetyDays: p.category.defaultSafetyDays,
          minCutoffDays: p.category.defaultSafetyDays + p.standardCourseDays,
        })),
        users,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Create / Register a new MoH-approved pharmaceutical product in master catalog
regulatorRouter.post('/products', requireAuth, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const parsed = CreateRegulatorProductSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'Invalid medicine registration payload.',
        },
      });
      return;
    }

    const input = parsed.data;
    const category = await prisma.category.findUnique({
      where: { code: input.categoryCode },
    });

    if (!category) {
      res.status(404).json({
        success: false,
        error: {
          code: 'CATEGORY_NOT_FOUND',
          message: `TSSG category ${input.categoryCode} was not found.`,
        },
      });
      return;
    }

    const existingBarcode = await prisma.product.findUnique({
      where: { barcode: input.barcode },
    });

    if (existingBarcode) {
      res.status(409).json({
        success: false,
        error: {
          code: 'DUPLICATE_BARCODE',
          message: `Barcode ${input.barcode} is already registered to "${existingBarcode.name}".`,
        },
      });
      return;
    }

    const created = await prisma.product.create({
      data: {
        categoryId: category.id,
        name: input.name,
        activeIngredient: input.activeIngredient,
        dosageForm: input.dosageForm,
        standardCourseDays: input.standardCourseDays,
        baseRetailPrice: input.baseRetailPrice,
        barcode: input.barcode,
        registrationId: input.registrationId,
        isProhibited: false,
      },
    });

    res.status(201).json({
      success: true,
      data: {
        id: created.id,
        name: created.name,
        activeIngredient: created.activeIngredient,
        dosageForm: created.dosageForm,
        standardCourseDays: created.standardCourseDays,
        baseRetailPrice: Number(created.baseRetailPrice),
        barcode: created.barcode,
        registrationId: created.registrationId,
        isProhibited: created.isProhibited,
        categoryCode: category.code,
        categoryName: category.name,
        defaultSafetyDays: category.defaultSafetyDays,
        minCutoffDays: category.defaultSafetyDays + created.standardCourseDays,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Create / Register a new MoH-verified Pharmacy Store on the platform
regulatorRouter.post('/stores', requireAuth, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const licenseNumber = String(req.body?.licenseNumber || '').trim().toUpperCase();
    const licensePdfUrl = req.body?.licensePdfUrl ? String(req.body.licensePdfUrl).trim() : null;
    const address = String(req.body?.address || '').trim();
    const phone = String(req.body?.phone || '+855 23 880 990').trim();
    const latitude = Number(req.body?.latitude ?? 11.5683);
    const longitude = Number(req.body?.longitude ?? 104.9212);
    const isVerified = req.body?.isVerified !== undefined ? Boolean(req.body.isVerified) : true;
    const fulfillmentReliability = Number(req.body?.fulfillmentReliability ?? 0.95);

    if (!name || name.length > 200 || !licenseNumber || licenseNumber.length > 100 || !address || address.length > 400) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Valid pharmacy name, MoH license number, and street address are required.',
        },
      });
      return;
    }

    if (
      !Number.isFinite(latitude) ||
      latitude < -90 ||
      latitude > 90 ||
      !Number.isFinite(longitude) ||
      longitude < -180 ||
      longitude > 180 ||
      !Number.isFinite(fulfillmentReliability)
    ) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Valid latitude (-90..90), longitude (-180..180), and fulfillment reliability are required.',
        },
      });
      return;
    }

    if (licensePdfUrl && !isSafeLicenseRef(licensePdfUrl)) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid license reference URL scheme.',
        },
      });
      return;
    }

    // Resolve store owner user ID
    let ownerId = req.user?.id;
    const existingOwner = ownerId
      ? await prisma.user.findUnique({ where: { id: ownerId } })
      : null;

    if (!existingOwner) {
      const fallbackStaff = await prisma.user.findFirst({
        where: { role: { in: ['STORE_STAFF', 'ADMIN'] } },
      });
      const anyUser = fallbackStaff || (await prisma.user.findFirst());
      ownerId = anyUser?.id;
    }

    if (!ownerId) {
      res.status(400).json({
        success: false,
        error: {
          code: 'OWNER_NOT_FOUND',
          message: 'No registered store owner account found in database.',
        },
      });
      return;
    }

    const created = await prisma.store.create({
      data: {
        ownerId,
        name,
        licenseNumber,
        licensePdfUrl,
        address,
        phone,
        latitude,
        longitude,
        isVerified,
        fulfillmentReliability: Math.min(1, Math.max(0, fulfillmentReliability)),
      },
    });

    // Populate PostGIS geography(Point, 4326) column using strict ST_MakePoint(longitude, latitude) ordering
    try {
      await prisma.$executeRawUnsafe(
        `UPDATE stores SET location = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography WHERE id = $3::uuid`,
        longitude,
        latitude,
        created.id
      );
    } catch {
      // Ignore if PostGIS raw update is unsupported in mock DB environment
    }

    res.status(201).json({
      success: true,
      data: {
        id: created.id,
        name: created.name,
        licenseNumber: created.licenseNumber,
        licensePdfUrl: created.licensePdfUrl,
        address: created.address,
        phone: created.phone,
        latitude: created.latitude,
        longitude: created.longitude,
        isVerified: created.isVerified,
        fulfillmentReliability: created.fulfillmentReliability,
        activeBatchCount: 0,
        reservationCount: 0,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Create or update a TSSG Therapeutic Medicine Category
regulatorRouter.post('/categories', requireAuth, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const rawCode = String(req.body?.code || '').trim().toUpperCase().replace(/\s+/g, '_');
    const code = rawCode.startsWith('CAT_') ? rawCode : `CAT_${rawCode}`;
    const name = String(req.body?.name || '').trim();
    const parsedSafetyDays = Number(req.body?.defaultSafetyDays ?? 30);
    const defaultSafetyDays = Number.isFinite(parsedSafetyDays)
      ? Math.min(365, Math.max(1, Math.round(parsedSafetyDays)))
      : 30;
    const description = String(req.body?.description || '').trim().slice(0, 500) ||
      `Requires minimum ${defaultSafetyDays}-day remaining shelf-life before dispensing.`;

    if (!rawCode || !/^[A-Z0-9_]{4,24}$/.test(code) || !name || name.length > 150) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Valid alphanumeric category code (e.g. CAT_E) and category name are required.',
        },
      });
      return;
    }

    const entry: CustomCategoryEntry = {
      id: `cat-${code.toLowerCase()}-${Date.now().toString(36)}`,
      code,
      name,
      defaultSafetyDays,
      description,
    };

    customCategoriesMap.set(code, entry);

    // If the code matches one of the 4 base Prisma enum values, also upsert in PostgreSQL
    if (['CAT_A', 'CAT_B', 'CAT_C', 'CAT_D'].includes(code)) {
      try {
        const dbCat = await prisma.category.upsert({
          where: { code: code as 'CAT_A' | 'CAT_B' | 'CAT_C' | 'CAT_D' },
          update: {
            name,
            defaultSafetyDays,
            description,
          },
          create: {
            code: code as 'CAT_A' | 'CAT_B' | 'CAT_C' | 'CAT_D',
            name,
            defaultSafetyDays,
            description,
          },
        });
        entry.id = dbCat.id;
      } catch {
        // Keep in customCategoriesMap
      }
    }

    res.status(201).json({
      success: true,
      data: entry,
    });
  } catch (err) {
    next(err);
  }
});

// Public / Authenticated endpoint to list all active TSSG categories (including Regulator-added ones)
regulatorRouter.get('/categories', async (_req, res, next) => {
  try {
    const dbCategories = await prisma.category.findMany({
      orderBy: { code: 'asc' },
    });
    const merged = [
      ...dbCategories.map((c) => {
        const customOverride = customCategoriesMap.get(c.code);
        return customOverride || {
          id: c.id,
          code: c.code,
          name: c.name,
          defaultSafetyDays: c.defaultSafetyDays,
          description: c.description,
        };
      }),
      ...Array.from(customCategoriesMap.values()).filter(
        (cc) => !dbCategories.some((c) => c.code === cc.code)
      ),
    ];
    res.status(200).json({
      success: true,
      data: merged,
    });
  } catch (err) {
    next(err);
  }
});

regulatorRouter.patch('/stores/:id/verify', requireAuth, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const storeId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!UUID_REGEX.test(storeId)) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid store ID format' },
      });
      return;
    }
    const isVerified = Boolean(req.body?.isVerified);
    const updated = await prisma.store.update({
      where: { id: storeId },
      data: { isVerified },
    });
    res.status(200).json({
      success: true,
      data: {
        id: updated.id,
        name: updated.name,
        isVerified: updated.isVerified,
      },
    });
  } catch (err) {
    next(err);
  }
});

regulatorRouter.patch('/batches/:id/status', requireAuth, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const batchId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!UUID_REGEX.test(batchId)) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid batch ID format' },
      });
      return;
    }
    const status = req.body?.status === 'DELISTED_EXPIRED' ? 'DELISTED_EXPIRED' : 'ACTIVE';
    const updated = await prisma.inventoryBatch.update({
      where: { id: batchId },
      data: { status },
    });
    res.status(200).json({
      success: true,
      data: {
        id: updated.id,
        status: updated.status,
      },
    });
  } catch (err) {
    next(err);
  }
});

regulatorRouter.post('/sweep-leases', requireAuth, requireRole('ADMIN'), async (_req, res, next) => {
  try {
    const reclaimedCount = await leaseWorker.processExpiredLeases();
    res.status(200).json({
      success: true,
      data: {
        reclaimedCount,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});
