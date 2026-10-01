import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { authRouter } from './routes/auth.routes.ts';
import { dealRouter } from './routes/deal.routes.ts';
import { reservationRouter } from './routes/reservation.routes.ts';
import { redemptionRouter } from './routes/redemption.routes.ts';
import { inventoryRouter } from './routes/inventory.routes.ts';
import { errorHandler } from './middlewares/error.middleware.ts';

export const app = express();

// Security and utility middlewares
app.use(helmet());
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json());

// Liveness / Readiness healthcheck
app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Mount Core API v1 Routes
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/deals', dealRouter);
app.use('/api/v1/reservations', reservationRouter);
app.use('/api/v1/counter', redemptionRouter);
app.use('/api/v1/inventory', inventoryRouter);

// Centralized error handling
app.use(errorHandler);
