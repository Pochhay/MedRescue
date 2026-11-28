import crypto from 'node:crypto';
import { prisma } from '../db/prisma.ts';
import { config } from '../config.ts';
import { AppError } from '../middlewares/error.middleware.ts';
import { daysUntilExpiry } from '../domain/dates.ts';
import { evaluateTSSG } from '../domain/tssg.ts';
import { calculateClampedDecay, calculateListingPrice } from '../domain/pricing.ts';
import { reservationEventHub } from './events.service.ts';
import type {
  CreateReservationInput,
  ReservationResponse,
  QRPayload,
} from '../shared/contracts/reservation.contract.ts';
import type {
  VerifyRedemptionInput,
  RedemptionConfirmation,
} from '../shared/contracts/redemption.contract.ts';

export class ReservationService {
  /**
   * Atomic Reservation Hold with Single SQL Row Serialization
   * Enforces 120-minute lease TTL and HMAC cryptographic token generation.
   */
  static async createReservation(
    userId: string,
    input: CreateReservationInput
  ): Promise<ReservationResponse> {
    const { inventoryBatchId, quantity } = input;

    // Strict Anti-Hoarding guardrail: Q = 1
    if (quantity !== 1) {
      throw new AppError(400, 'QUANTITY_LIMIT_EXCEEDED', 'MedRescue enforces limit Q = 1 per reservation');
    }

    // 1. Fetch batch, product, category, and store details
    const batch = await prisma.inventoryBatch.findUnique({
      where: { id: inventoryBatchId },
      include: {
        product: {
          include: { category: true },
        },
        store: true,
      },
    });

    if (!batch || batch.status !== 'ACTIVE') {
      throw new AppError(404, 'BATCH_NOT_FOUND', 'Inventory batch not found or inactive');
    }

    // 2. TSSG Safety Check
    const remainingDays = daysUntilExpiry(batch.expiryDate);
    const tssg = evaluateTSSG({
      remainingDays,
      categorySafetyDays: batch.product.category.defaultSafetyDays,
      courseDays: batch.product.standardCourseDays,
      quantity: 1,
    });

    if (!tssg.eligible) {
      throw new AppError(
        422,
        'TSSG_SAFETY_VIOLATION',
        `Medication shelf-life (${remainingDays}d) violates minimum safety threshold (${tssg.thresholdDays}d)`
      );
    }

    // 3. Calculate Dynamic Markdown Hold Price
    const discountRate = calculateClampedDecay(remainingDays, batch.product.category.defaultSafetyDays);
    const holdPrice = calculateListingPrice(Number(batch.product.baseRetailPrice), discountRate);

    // 4. Atomic Row Serialization in SQL
    // UPDATE inventory_batches SET available_stock = available_stock - :qty, held_stock = held_stock + :qty
    // WHERE id = :id AND available_stock >= :qty RETURNING id
    const result = await prisma.$transaction(async (tx) => {
      const updatedRows = await tx.$queryRaw<Array<{ id: string; available_stock: number; held_stock: number }>>`
        UPDATE inventory_batches
        SET available_stock = available_stock - 1,
            held_stock = held_stock + 1,
            updated_at = NOW()
        WHERE id = ${inventoryBatchId}::uuid
          AND available_stock >= 1
        RETURNING id, available_stock, held_stock;
      `;

      if (!updatedRows || updatedRows.length === 0) {
        throw new AppError(409, 'STOCK_UNAVAILABLE', 'Requested inventory unit is no longer available');
      }

      // 120-minute lease duration
      const expiresAt = new Date(Date.now() + config.holdDurationMinutes * 60 * 1000);

      // Generate HMAC-SHA256 signature for offline/online counter verification
      const reservationId = crypto.randomUUID();
      const qrPayload: QRPayload = {
        rid: reservationId,
        sid: batch.storeId,
        bid: batch.id,
        qty: 1,
        exp: Math.floor(expiresAt.getTime() / 1000),
      };

      const signature = crypto
        .createHmac('sha256', config.tokenSigningSecret)
        .update(JSON.stringify(qrPayload))
        .digest('hex');

      const created = await tx.reservation.create({
        data: {
          id: reservationId,
          userId,
          inventoryBatchId: batch.id,
          storeId: batch.storeId,
          reservedQuantity: 1,
          unitPriceAtHold: holdPrice,
          status: 'HELD',
          qrTokenSignature: signature,
          expiresAt,
        },
      });

      return {
        reservation: created,
        qrToken: {
          payload: qrPayload,
          signature,
        },
      };
    });

    return {
      reservation: {
        id: result.reservation.id,
        inventoryBatchId: batch.id,
        productName: batch.product.name,
        storeName: batch.store.name,
        storeAddress: batch.store.address,
        storeLatitude: batch.store.latitude,
        storeLongitude: batch.store.longitude,
        reservedQuantity: 1,
        unitPriceAtHold: holdPrice,
        status: result.reservation.status,
        expiresAt: result.reservation.expiresAt.toISOString(),
        holdDurationMinutes: 120,
      },
      qrToken: result.qrToken,
    };
  }

  /**
   * Cancel Active Reservation and atomically restore inventory to public marketplace.
   */
  static async cancelReservation(userId: string, reservationId: string): Promise<void> {
    await prisma.$transaction(async (tx) => {
      const reservation = await tx.reservation.findUnique({
        where: { id: reservationId },
      });

      if (!reservation) {
        throw new AppError(404, 'RESERVATION_NOT_FOUND', 'Reservation not found');
      }

      if (reservation.userId !== userId) {
        throw new AppError(403, 'FORBIDDEN', 'Cannot cancel another customer reservation');
      }

      if (reservation.status !== 'HELD') {
        throw new AppError(409, 'CANNOT_CANCEL', `Reservation is in ${reservation.status} status and cannot be cancelled`);
      }

      // 1. Atomically transition status from HELD -> CANCELLED_BY_USER (prevents double-cancel race condition)
      const updated = await tx.reservation.updateMany({
        where: { id: reservationId, status: 'HELD' },
        data: { status: 'CANCELLED_BY_USER' },
      });

      if (updated.count === 0) {
        throw new AppError(409, 'CANNOT_CANCEL', 'Reservation was already cancelled, fulfilled, or expired');
      }

      // 2. Restore available inventory stock
      await tx.$executeRaw`
        UPDATE inventory_batches
        SET available_stock = available_stock + 1,
            held_stock = GREATEST(0, held_stock - 1),
            updated_at = NOW()
        WHERE id = ${reservation.inventoryBatchId}::uuid;
      `;
    });

    reservationEventHub.notifyReservationUpdated({
      event: 'CANCELLED',
      reservationId,
      status: 'CANCELLED_BY_USER',
      message: 'Reservation cancelled by customer. Stock restored.',
    });
  }

  /**
   * Void Active Reservation by Store Staff (e.g., walk-in conflict or damaged physical unit)
   * Verifies store ownership and atomically transitions HELD -> VOIDED_BY_STORE.
   */
  static async voidReservationByStore(staffUserId: string, reservationId: string): Promise<void> {
    await prisma.$transaction(async (tx) => {
      const reservation = await tx.reservation.findUnique({
        where: { id: reservationId },
        include: { store: true },
      });

      if (!reservation) {
        throw new AppError(404, 'RESERVATION_NOT_FOUND', 'Reservation not found');
      }

      if (reservation.store.ownerId !== staffUserId) {
        throw new AppError(403, 'FORBIDDEN', 'Cannot void a reservation belonging to another pharmacy');
      }

      if (reservation.status !== 'HELD') {
        throw new AppError(409, 'CANNOT_VOID', `Reservation is in ${reservation.status} status and cannot be voided`);
      }

      const updated = await tx.reservation.updateMany({
        where: { id: reservationId, status: 'HELD' },
        data: { status: 'VOIDED_BY_STORE' },
      });

      if (updated.count === 0) {
        throw new AppError(409, 'CANNOT_VOID', 'Reservation was already modified or fulfilled');
      }

      await tx.$executeRaw`
        UPDATE inventory_batches
        SET held_stock = GREATEST(0, held_stock - 1),
            total_stock = GREATEST(available_stock, total_stock - 1),
            updated_at = NOW()
        WHERE id = ${reservation.inventoryBatchId}::uuid;
      `;
    });

    reservationEventHub.notifyReservationUpdated({
      event: 'CANCELLED',
      reservationId,
      status: 'VOIDED_BY_STORE',
      message: 'Reservation voided by pharmacy counter staff.',
    });
  }

  /**
   * Counter Redemption Verification Protocol
   * Validates dynamic cryptographic HMAC token, lease expiration, store ownership, and records audit ledger.
   */
  static async verifyAndFulfill(
    pharmacistId: string,
    input: VerifyRedemptionInput
  ): Promise<RedemptionConfirmation> {
    const { reservationId, qrPayload, signature } = input;

    // 1. Verify HMAC Signature using constant-time comparison to prevent timing side-channels
    const expectedSignature = crypto
      .createHmac('sha256', config.tokenSigningSecret)
      .update(JSON.stringify(qrPayload))
      .digest('hex');

    const sigBuf = Buffer.from(signature, 'utf8');
    const expBuf = Buffer.from(expectedSignature, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      throw new AppError(400, 'INVALID_QR_SIGNATURE', 'Cryptographic verification failed: QR token tampered or invalid');
    }

    if (qrPayload.rid !== reservationId) {
      throw new AppError(400, 'TOKEN_MISMATCH', 'QR token reference does not match reservation ID');
    }

    // 2. Check Lease Expiration Timestamp
    const nowEpoch = Math.floor(Date.now() / 1000);
    if (qrPayload.exp < nowEpoch) {
      throw new AppError(410, 'RESERVATION_EXPIRED', 'Reservation lease expired. Item restored to public catalog.');
    }

    // 3. Atomically Transition Status to FULFILLED and append Compliance Audit Log
    const result = await prisma.$transaction(async (tx) => {
      const reservation = await tx.reservation.findUnique({
        where: { id: reservationId },
        include: {
          inventoryBatch: {
            include: { product: true },
          },
          store: true,
        },
      });

      if (!reservation) {
        throw new AppError(404, 'RESERVATION_NOT_FOUND', 'Reservation not found');
      }

      if (reservation.store.ownerId !== pharmacistId) {
        throw new AppError(403, 'FORBIDDEN', 'Cannot fulfill a reservation issued for another pharmacy');
      }

      if (qrPayload.sid !== reservation.storeId || qrPayload.bid !== reservation.inventoryBatchId) {
        throw new AppError(400, 'TOKEN_MISMATCH', 'QR payload store or batch reference does not match reservation');
      }

      if (reservation.status !== 'HELD') {
        throw new AppError(409, 'INVALID_RESERVATION_STATUS', `Reservation cannot be fulfilled (Status: ${reservation.status})`);
      }

      const fulfilledAt = new Date();

      // Atomic conditional status transition prevents double-redemption race condition
      const updated = await tx.reservation.updateMany({
        where: { id: reservationId, status: 'HELD' },
        data: {
          status: 'FULFILLED',
          fulfilledAt,
        },
      });

      if (updated.count === 0) {
        throw new AppError(409, 'INVALID_RESERVATION_STATUS', 'Reservation has already been redeemed or released');
      }

      // Decrement held stock and total stock safely
      await tx.$executeRaw`
        UPDATE inventory_batches
        SET held_stock = GREATEST(0, held_stock - 1),
            total_stock = GREATEST(available_stock, total_stock - 1),
            updated_at = NOW()
        WHERE id = ${reservation.inventoryBatchId}::uuid;
      `;

      // Record compliance audit log in append-only ledger
      const remainingDaysAtPickup = daysUntilExpiry(reservation.inventoryBatch.expiryDate, fulfilledAt);

      await tx.complianceAuditLog.create({
        data: {
          reservationId: reservation.id,
          storeId: reservation.storeId,
          inventoryBatchId: reservation.inventoryBatchId,
          productName: reservation.inventoryBatch.product.name,
          registrationId: reservation.inventoryBatch.product.registrationId,
          batchLot: reservation.inventoryBatch.batchLot,
          expiryDate: reservation.inventoryBatch.expiryDate,
          daysToExpiryAtPickup: remainingDaysAtPickup,
          action: 'DISPENSED_AT_COUNTER',
          pharmacistId,
        },
      });

      return {
        status: 'FULFILLED' as const,
        productName: reservation.inventoryBatch.product.name,
        batchLot: reservation.inventoryBatch.batchLot,
        quantity: 1 as const,
        fulfilledAt: fulfilledAt.toISOString(),
        message: 'Redemption verified and successfully recorded.',
      };
    });

    reservationEventHub.notifyReservationUpdated({
      event: 'FULFILLED',
      reservationId,
      status: 'FULFILLED',
      fulfilledAt: result.fulfilledAt,
      message: 'Medication collected and verified at pharmacy counter.',
    });

    return result;
  }

  static async getReservationById(userId: string, reservationId: string) {
    const reservation = await prisma.reservation.findUnique({
      where: { id: reservationId },
      include: {
        inventoryBatch: {
          include: { product: true },
        },
        store: true,
      },
    });

    if (!reservation) {
      throw new AppError(404, 'RESERVATION_NOT_FOUND', 'Reservation not found');
    }

    if (reservation.userId !== userId) {
      throw new AppError(403, 'FORBIDDEN', 'Access denied to this reservation');
    }

    return {
      id: reservation.id,
      inventoryBatchId: reservation.inventoryBatchId,
      productName: reservation.inventoryBatch.product.name,
      storeName: reservation.store.name,
      storeAddress: reservation.store.address,
      storeLatitude: reservation.store.latitude,
      storeLongitude: reservation.store.longitude,
      reservedQuantity: reservation.reservedQuantity,
      unitPriceAtHold: Number(reservation.unitPriceAtHold),
      status: reservation.status,
      expiresAt: reservation.expiresAt.toISOString(),
      qrTokenSignature: reservation.qrTokenSignature,
      createdAt: reservation.createdAt.toISOString(),
    };
  }

  static async getCustomerReservations(userId: string, userRole?: string) {
    // Strict tenant/user scoping:
    // - CUSTOMER: strictly their own reservations (never leak other customers' holds or QR signatures)
    // - STORE_STAFF: strictly reservations belonging to stores owned/operated by this staff member
    // - ADMIN: regulatory overview across platform
    const whereClause =
      userRole === 'ADMIN'
        ? {}
        : userRole === 'STORE_STAFF'
        ? { store: { ownerId: userId } }
        : { userId };

    const reservations = await prisma.reservation.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        inventoryBatch: {
          include: { product: true },
        },
        store: true,
      },
    });

    return reservations.map((res) => {
      const expiresAt = res.expiresAt;
      const qrPayload: QRPayload = {
        rid: res.id,
        sid: res.storeId,
        bid: res.inventoryBatchId,
        qty: 1,
        exp: Math.floor(expiresAt.getTime() / 1000),
      };

      return {
        id: res.id,
        inventoryBatchId: res.inventoryBatchId,
        productName: res.inventoryBatch.product.name,
        dosageForm: res.inventoryBatch.product.dosageForm,
        storeId: res.storeId,
        storeName: res.store.name,
        storeAddress: res.store.address,
        storeLatitude: res.store.latitude,
        storeLongitude: res.store.longitude,
        reservedQuantity: res.reservedQuantity,
        unitPriceAtHold: Number(res.unitPriceAtHold),
        status: res.status,
        expiresAt: res.expiresAt.toISOString(),
        qrTokenSignature: res.qrTokenSignature,
        qrPayload,
        qrToken: {
          payload: qrPayload,
          signature: res.qrTokenSignature,
        },
        createdAt: res.createdAt.toISOString(),
      };
    });
  }
}
