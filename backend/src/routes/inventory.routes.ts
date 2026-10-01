import { Router } from 'express';
import { InventoryService } from '../services/inventory.service.ts';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.ts';
import { validateBody } from '../middlewares/validate.middleware.ts';
import { CreateInventoryBatchSchema } from '../shared/contracts/inventory.contract.ts';

export const inventoryRouter = Router();

inventoryRouter.post(
  '/ingest',
  requireAuth,
  requireRole('STORE_STAFF', 'ADMIN'),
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
  requireRole('STORE_STAFF', 'ADMIN'),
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
