import { Router } from 'express';
import { ReservationService } from '../services/reservation.service.ts';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.ts';
import { validateBody } from '../middlewares/validate.middleware.ts';
import { VerifyRedemptionSchema } from '../shared/contracts/redemption.contract.ts';

export const redemptionRouter = Router();

redemptionRouter.post(
  '/fulfill',
  requireAuth,
  requireRole('STORE_STAFF', 'ADMIN'),
  validateBody(VerifyRedemptionSchema),
  async (req, res, next) => {
    try {
      const result = await ReservationService.verifyAndFulfill(req.user!.id, req.body);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
);
