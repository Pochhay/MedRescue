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

reservationRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const reservations = await ReservationService.getCustomerReservations(req.user!.id);
    res.status(200).json({
      success: true,
      data: reservations,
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

reservationRouter.get('/:id/stream', async (req, res, next) => {
  try {
    // 1. Resolve Auth Token from Header or Query Param (for browser EventSource)
    let token = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.split(' ')[1]
      : (req.query.token as string | undefined);

    if (!token) {
      res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Token required for SSE stream' } });
      return;
    }

    const { config } = await import('../config.ts');
    const jwt = (await import('jsonwebtoken')).default;
    let decoded: any;
    try {
      decoded = jwt.verify(token, config.jwtSecret);
    } catch {
      res.status(401).json({ success: false, error: { code: 'INVALID_TOKEN', message: 'Invalid or expired token' } });
      return;
    }

    const reservationId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const reservation = await ReservationService.getReservationById(decoded.id, reservationId);

    // 2. Set SSE Headers
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    });

    const expiresAtMs = new Date(reservation.expiresAt).getTime();
    let currentSecondsRemaining = Math.max(0, Math.floor((expiresAtMs - Date.now()) / 1000));

    // Send initial snapshot
    res.write(
      `data: ${JSON.stringify({
        event: 'INITIAL_STATE',
        reservationId,
        status: reservation.status,
        expiresAt: reservation.expiresAt,
        secondsRemaining: currentSecondsRemaining,
      })}\n\n`
    );

    if (req.query.once === 'true') {
      res.end();
      return;
    }

    // 3. Subscribe to real-time update events (FULFILLED, CANCELLED, EXPIRED)
    const { reservationEventHub } = await import('../services/events.service.ts');
    const unsubscribe = reservationEventHub.onReservationUpdated(reservationId, (payload) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
      if (['FULFILLED', 'CANCELLED', 'EXPIRED'].includes(payload.event)) {
        cleanup();
        res.end();
      }
    });

    // 4. Tick interval timer every 1 second
    const interval = setInterval(() => {
      currentSecondsRemaining = Math.max(0, Math.floor((expiresAtMs - Date.now()) / 1000));
      res.write(
        `data: ${JSON.stringify({
          event: 'TICK',
          reservationId,
          secondsRemaining: currentSecondsRemaining,
        })}\n\n`
      );

      if (currentSecondsRemaining <= 0) {
        res.write(
          `data: ${JSON.stringify({
            event: 'EXPIRED',
            reservationId,
            message: 'Reservation hold expired.',
          })}\n\n`
        );
        cleanup();
        res.end();
      }
    }, 1000);
    // Unref interval so it does not block Node process exit
    interval.unref();

    const cleanup = () => {
      clearInterval(interval);
      unsubscribe();
    };

    req.on('close', cleanup);
    res.on('close', cleanup);
    res.on('finish', cleanup);
  } catch (err) {
    next(err);
  }
});
