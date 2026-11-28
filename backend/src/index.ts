import { app } from './app.ts';
import { config } from './config.ts';
import { leaseWorker } from './workers/lease.worker.ts';
import { disconnectPrisma } from './db/prisma.ts';

if (!process.env.VERCEL) {
  const server = app.listen(config.port, () => {
    console.log(`🚀 MedRescue Backend API running on http://localhost:${config.port}`);
    console.log(`Environment: ${config.nodeEnv}`);

    // Start background worker for PostgreSQL lease expiration
    leaseWorker.start(30000);
  });

  // Graceful shutdown handling
  const shutdown = async (signal: string) => {
    console.log(`\n[Server] Received ${signal}. Initiating graceful shutdown...`);
    leaseWorker.stop();
    server.close(async () => {
      console.log('[Server] HTTP server closed.');
      await disconnectPrisma();
      console.log('[Server] Database connections closed.');
      process.exit(0);
    });

    setTimeout(() => {
      console.error('[Server] Forced shutdown after timeout.');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

export default app;
