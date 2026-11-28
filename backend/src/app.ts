import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { config } from './config.ts';
import { authRouter } from './routes/auth.routes.ts';
import { dealRouter } from './routes/deal.routes.ts';
import { reservationRouter } from './routes/reservation.routes.ts';
import { redemptionRouter } from './routes/redemption.routes.ts';
import { inventoryRouter } from './routes/inventory.routes.ts';
import { regulatorRouter } from './routes/regulator.routes.ts';
import { errorHandler } from './middlewares/error.middleware.ts';

export const app = express();
app.set('trust proxy', 1);

// Security and utility middlewares
app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow same-origin / server-to-server / CLI requests with no Origin header
      if (!origin) {
        callback(null, true);
        return;
      }
      if (config.corsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
  })
);
// Tighter global body limit; inventory upload routes permit up to 5mb for medicine box photos
app.use('/api/v1/inventory', express.json({ limit: '5mb' }));
app.use(express.json({ limit: '100kb' }));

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
app.use('/api/v1/regulator', regulatorRouter);

// Centralized error handling
app.use(errorHandler);

export default app;
