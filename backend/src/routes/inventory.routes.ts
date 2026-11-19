import { Router } from 'express';
import { z } from 'zod';
import { InventoryService } from '../services/inventory.service.ts';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.ts';
import { validateBody } from '../middlewares/validate.middleware.ts';
import { AppError } from '../middlewares/error.middleware.ts';
import {
  CreateInventoryBatchSchema,
  SafeImageUrlSchema,
} from '../shared/contracts/inventory.contract.ts';

export const inventoryRouter = Router();

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const UpdateBatchMetaSchema = z.object({
  brandName: z.string().max(150).optional(),
  imageUrl: SafeImageUrlSchema.optional(),
});

inventoryRouter.get(
  '/products',
  requireAuth,
  requireRole('STORE_STAFF'),
  async (_req, res, next) => {
    try {
      const products = await InventoryService.getProductsCatalog();
      res.status(200).json({
        success: true,
        data: products,
      });
    } catch (err) {
      next(err);
    }
  }
);

inventoryRouter.post(
  '/ingest',
  requireAuth,
  requireRole('STORE_STAFF'),
  validateBody(CreateInventoryBatchSchema),
  async (req, res, next) => {
    try {
      const result = await InventoryService.ingestBatch(req.user!.id, req.body);
      res.status(201).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
);

inventoryRouter.get(
  '/batches',
  requireAuth,
  requireRole('STORE_STAFF'),
  async (req, res, next) => {
    try {
      const batches = await InventoryService.getStoreBatches(req.user!.id);
      res.status(200).json({
        success: true,
        data: batches,
      });
    } catch (err) {
      next(err);
    }
  }
);

inventoryRouter.delete(
  '/batches/:id',
  requireAuth,
  requireRole('STORE_STAFF'),
  async (req, res, next) => {
    try {
      const batchId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      if (!UUID_REGEX.test(batchId)) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid batch ID format');
      }
      const removed = await InventoryService.removeBatch(req.user!.id, batchId);
      res.status(200).json({
        success: true,
        data: removed,
      });
    } catch (err) {
      next(err);
    }
  }
);

inventoryRouter.patch(
  '/batches/:id/meta',
  requireAuth,
  requireRole('STORE_STAFF'),
  validateBody(UpdateBatchMetaSchema),
  async (req, res, next) => {
    try {
      const batchId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      if (!UUID_REGEX.test(batchId)) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid batch ID format');
      }
      const updated = await InventoryService.updateBatchMeta(req.user!.id, batchId, {
        brandName: req.body?.brandName,
        imageUrl: req.body?.imageUrl,
      });
      res.status(200).json({
        success: true,
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }
);
