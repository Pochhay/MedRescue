import { Router } from 'express';
import { ReservationService } from '../services/reservation.service.ts';
import { requireAuth } from '../middlewares/auth.middleware.ts';
import { validateBody } from '../middlewares/validate.middleware.ts';
import { CreateReservationSchema } from '../shared/contracts/reservation.contract.ts';

export const reservationRouter = Router();

reservationRouter.post('/', requireAuth, validateBody(CreateReservationSchema), async (req, res, next) => {
  try {
    const result = await ReservationService.createReservation(req.user!.id, req.body);
    res.status(201).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
});

reservationRouter.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const reservationId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const reservation = await ReservationService.getReservationById(req.user!.id, reservationId);
    res.status(200).json({
      success: true,
      data: reservation,
    });
  } catch (err) {
    next(err);
  }
});

reservationRouter.post('/:id/cancel', requireAuth, async (req, res, next) => {
  try {
    const reservationId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    await ReservationService.cancelReservation(req.user!.id, reservationId);
    res.status(200).json({
      success: true,
      message: 'Reservation cancelled successfully. Inventory restored to public catalog.',
    });
  } catch (err) {
    next(err);
  }
});
