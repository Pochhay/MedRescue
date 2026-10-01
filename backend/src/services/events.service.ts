import { EventEmitter } from 'node:events';

export interface ReservationEventPayload {
  event: 'FULFILLED' | 'CANCELLED' | 'EXPIRED' | 'TICK';
  reservationId: string;
  status?: string;
  fulfilledAt?: string;
  message?: string;
  secondsRemaining?: number;
}

class ReservationEventHub extends EventEmitter {
  notifyReservationUpdated(payload: ReservationEventPayload): void {
    this.emit(`reservation:${payload.reservationId}`, payload);
  }

  onReservationUpdated(
    reservationId: string,
    listener: (payload: ReservationEventPayload) => void
  ): () => void {
    const channel = `reservation:${reservationId}`;
    this.on(channel, listener);
    return () => {
      this.off(channel, listener);
    };
  }
}

export const reservationEventHub = new ReservationEventHub();
// Increase listener limit for high concurrent SSE streams
reservationEventHub.setMaxListeners(500);
