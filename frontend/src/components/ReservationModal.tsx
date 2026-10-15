'use client';

import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { 
  Clock, 
  AlertTriangle, 
  X, 
  Store, 
  Copy, 
  Check 
} from 'lucide-react';
import { ReservationData, api } from '../lib/api';

interface ReservationModalProps {
  reservationData: ReservationData | null;
  isOpen: boolean;
  onClose: () => void;
  onCancelled: () => void;
}

export default function ReservationModal({
  reservationData,
  isOpen,
  onClose,
  onCancelled,
}: ReservationModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [timeLeftMs, setTimeLeftMs] = useState<number>(0);
  const [cancelling, setCancelling] = useState(false);
  const [copied, setCopied] = useState(false);

  // Sync native <dialog> state
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Render QR code onto canvas with high optical contrast
  useEffect(() => {
    if (!isOpen || !reservationData || !canvasRef.current) return;

    const qrPayloadString = JSON.stringify({
      rid: reservationData.reservation.id,
      sid: reservationData.qrToken.payload.sid,
      bid: reservationData.qrToken.payload.bid,
      qty: 1,
      exp: reservationData.qrToken.payload.exp,
      sig: reservationData.qrToken.signature,
    });

    QRCode.toCanvas(
      canvasRef.current,
      qrPayloadString,
      {
        width: 196,
        margin: 1,
        color: {
          dark: '#111827',
          light: '#FFFFFF',
        },
      },
      (err) => {
        if (err) console.error('QR Render error:', err);
      }
    );
  }, [isOpen, reservationData]);

  // 120-minute countdown clock
  useEffect(() => {
    if (!reservationData) return;

    const targetTime = new Date(reservationData.reservation.expiresAt).getTime();

    const updateTimer = () => {
      const now = Date.now();
      const remaining = Math.max(0, targetTime - now);
      setTimeLeftMs(remaining);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [reservationData]);

  if (!reservationData) return null;

  const { reservation } = reservationData;

  // Format hours, minutes, seconds
  const totalSeconds = Math.floor(timeLeftMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const formattedTime = `${hours.toString().padStart(2, '0')}:${minutes
    .toString()
    .padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

  // Progress percentage (120 minutes total)
  const totalLeaseMs = 120 * 60 * 1000;
  const progressPercent = Math.min(100, Math.max(0, (timeLeftMs / totalLeaseMs) * 100));

  const handleCancel = async () => {
    if (!confirm('Are you sure you want to cancel this hold? The unit will be returned to the store.')) {
      return;
    }
    setCancelling(true);
    try {
      await api.cancelReservation(reservation.id);
      onCancelled();
      onClose();
    } catch (err: any) {
      alert(`Cancellation failed: ${err.message}`);
    } finally {
      setCancelling(false);
    }
  };

  const handleCopyRef = () => {
    navigator.clipboard.writeText(reservation.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      className="m-auto rounded-2xl bg-white border border-gray-200 text-gray-900 shadow-2xl p-0 max-w-md w-full overflow-hidden backdrop:bg-gray-900/40 outline-none"
    >
      {/* Header Bar */}
      <div className="relative px-6 py-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-sky-100 flex items-center justify-center text-sky-700">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
              <span>Reservation Hold Pass</span>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 font-mono">
                120m Hold
              </span>
            </h2>
            <p className="text-xs text-gray-500">Show this QR to the pharmacy counter staff</p>
          </div>
        </div>
        <button
          onClick={onClose}
          aria-label="Close dialog"
          className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-200 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-6 space-y-4">
        {/* Product & Store Telemetry Card */}
        <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-semibold text-sky-700 uppercase tracking-wider">
                Reserved Unit (Quantity: 1)
              </div>
              <h3 className="font-bold text-base text-gray-900 leading-snug">{reservation.productName}</h3>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[11px] text-gray-500">Pay In-Store</div>
              <div className="text-xl font-black text-gray-900 font-mono tabular-nums">
                ${reservation.unitPriceAtHold.toFixed(2)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-gray-600 pt-2 border-t border-gray-200">
            <Store className="w-3.5 h-3.5 text-sky-600 shrink-0" />
            <span className="font-medium text-gray-800">{reservation.storeName}</span>
            <span className="text-gray-300">•</span>
            <span className="text-emerald-700 font-medium">Ready at counter</span>
          </div>
        </div>

        {/* Lease Countdown Clock */}
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-center space-y-1.5">
          <div className="text-xs font-semibold text-amber-800 uppercase tracking-wider flex items-center justify-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-700" />
            <span>Hold Expires In</span>
          </div>

          <div className="text-3xl sm:text-4xl font-black font-mono tracking-tight text-amber-900 tabular-nums">
            {formattedTime}
          </div>

          {/* Progress Bar */}
          <div className="w-full h-2 rounded-full bg-amber-100 overflow-hidden relative">
            <div
              className="h-full rounded-full transition-all duration-1000 bg-amber-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* QR Code */}
        <div className="flex flex-col items-center justify-center py-1">
          <div className="p-3 rounded-xl bg-white border border-gray-200 shadow-xs flex items-center justify-center">
            <canvas ref={canvasRef} className="rounded-lg" />
          </div>

          <div className="mt-3 flex items-center gap-2 text-xs">
            <span className="text-gray-500 font-mono text-[11px] tabular-nums">
              Ref: {reservation.id.slice(0, 18)}...
            </span>
            <button
              onClick={handleCopyRef}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:text-sky-800 px-2 py-0.5 rounded bg-gray-100 hover:bg-gray-200 border border-gray-200 transition-colors"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        {/* Notice */}
        <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200 flex items-start gap-2.5 text-xs text-gray-600 leading-relaxed">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-gray-800">Pharmacy Pickup Note:</span> Present this QR code
            at the store counter to complete payment and collect your medication before the 120-minute lease expires.
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3 pt-1">
          <button
            disabled={cancelling}
            onClick={handleCancel}
            className="flex-1 py-2.5 px-4 rounded-lg text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors min-h-[44px] disabled:opacity-50"
          >
            {cancelling ? 'Cancelling...' : 'Cancel Hold'}
          </button>
          <button
            onClick={onClose}
            className="flex-1 py-2.5 px-4 rounded-lg text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 transition-colors shadow-xs min-h-[44px]"
          >
            Done
          </button>
        </div>
      </div>
    </dialog>
  );
}
