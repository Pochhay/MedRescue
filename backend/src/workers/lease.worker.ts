import { prisma } from '../db/prisma.ts';
import { reservationEventHub } from '../services/events.service.ts';

interface ExpiredReservationRow {
  id: string;
  user_id: string;
  inventory_batch_id: string;
  reserved_quantity: number;
}

export class LeaseExpirationWorker {
  private timer: NodeJS.Timeout | null = null;
  private isRunning: boolean = false;

  /**
   * Reclaims expired reservation holds using PostgreSQL FOR UPDATE SKIP LOCKED
   * Restores available stock and applies uncollected hold score penalty.
   */
  async processExpiredLeases(): Promise<number> {
    if (this.isRunning) return 0;
    this.isRunning = true;

    try {
      return await prisma.$transaction(async (tx) => {
        // 1. Select up to 50 expired holds with SKIP LOCKED to prevent lock contention
        const expiredRows = await tx.$queryRaw<ExpiredReservationRow[]>`
          SELECT 
            id, 
            user_id, 
            inventory_batch_id, 
            reserved_quantity
          FROM reservations
          WHERE status = 'HELD'
            AND expires_at < NOW()
          ORDER BY expires_at ASC
          LIMIT 50
          FOR UPDATE SKIP LOCKED;
        `;

        if (expiredRows.length === 0) {
          return 0;
        }

        for (const row of expiredRows) {
          // 2. Mark reservation status as EXPIRED_RELEASED
          await tx.reservation.update({
            where: { id: row.id },
            data: { status: 'EXPIRED_RELEASED' },
          });

          // 3. Atomically restore batch available stock
          await tx.$executeRaw`
            UPDATE inventory_batches
            SET available_stock = available_stock + ${row.reserved_quantity},
                held_stock = GREATEST(0, held_stock - ${row.reserved_quantity}),
                updated_at = NOW()
            WHERE id = ${row.inventory_batch_id}::uuid;
          `;

          // 4. Apply 10-point reliability penalty to customer for uncollected hold
          await tx.$executeRaw`
            UPDATE users
            SET reliability_score = GREATEST(0, reliability_score - 10),
                updated_at = NOW()
            WHERE id = ${row.user_id}::uuid;
          `;
        }

        console.log(`[LeaseWorker] Reclaimed ${expiredRows.length} expired reservation lease(s).`);

        // Emit real-time expiration notifications to connected clients
        for (const row of expiredRows) {
          reservationEventHub.notifyReservationUpdated({
            event: 'EXPIRED',
            reservationId: row.id,
            status: 'EXPIRED_RELEASED',
            message: 'Reservation hold expired. Item restored to public catalog.',
          });
        }

        return expiredRows.length;
      });
    } catch (err) {
      console.error('[LeaseWorker] Error processing expired leases:', err);
      return 0;
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Self-heals orphaned held stock: held_stock must equal the sum of live HELD reservations.
   */
  async reconcileHeldStock(): Promise<void> {
    try {
      await prisma.$executeRaw`
        UPDATE inventory_batches ib
        SET held_stock = COALESCE((
              SELECT SUM(r.reserved_quantity) FROM reservations r
              WHERE r.inventory_batch_id = ib.id AND r.status = 'HELD'
            ), 0),
            updated_at = NOW()
        WHERE ib.held_stock <> COALESCE((
              SELECT SUM(r.reserved_quantity) FROM reservations r
              WHERE r.inventory_batch_id = ib.id AND r.status = 'HELD'
            ), 0);
      `;
    } catch (err) {
      console.error('[LeaseWorker] Held stock reconciliation failed:', err);
    }
  }

  start(intervalMs: number = 30000): void {
    if (this.timer) return;
    this.reconcileHeldStock().catch(() => {});
    console.log(`[LeaseWorker] Started native PostgreSQL worker (Polling interval: ${intervalMs}ms).`);
    this.timer = setInterval(() => {
      this.processExpiredLeases().catch(() => {});
    }, intervalMs);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      console.log('[LeaseWorker] Stopped native PostgreSQL worker.');
    }
  }
}

export const leaseWorker = new LeaseExpirationWorker();
