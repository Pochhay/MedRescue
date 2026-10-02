'use client';

import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { 
  Clock, 
  MapPin, 
  AlertTriangle, 
  X, 
  CheckCircle2, 
  ShieldAlert, 
  QrCode as QrIcon,
  Store,
  DollarSign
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

  // Render QR code onto canvas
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
        width: 190,
        margin: 1,
        color: {
          dark: '#0284c7',
          light: '#0b0f19',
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

  const { reservation, qrToken } = reservationData;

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
      className="m-auto rounded-3xl bg-slate-950 border border-slate-800 text-slate-100 shadow-2xl p-0 max-w-lg w-full overflow-hidden backdrop:bg-slate-950/80 backdrop:backdrop-blur-md outline-none"
    >
      {/* Header Bar */}
      <div className="relative px-6 py-5 bg-gradient-to-r from-cyan-950/60 via-slate-900 to-slate-900 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
            <Clock className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <span>Active Reservation Hold</span>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-800/80">
                120m Lease
              </span>
            </h2>
            <p className="text-xs text-slate-400">BOPIS Counter Pickup Token</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-6 space-y-5">
        {/* Product & Store Summary */}
        <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-cyan-400 uppercase tracking-wide">
                Product Hold
              </div>
              <h3 className="font-bold text-base text-slate-100">{reservation.productName}</h3>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-400">Pay At Counter</div>
              <div className="text-xl font-extrabold text-emerald-400 font-mono">
                ${reservation.unitPriceAtHold.toFixed(2)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-300 pt-2 border-t border-slate-800/80">
            <Store className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="font-medium text-slate-200">{reservation.storeName}</span>
            <span className="text-slate-600">•</span>
            <span className="text-slate-400">Quantity: 1 unit (Limit Q = 1)</span>
          </div>
        </div>

        {/* Lease Countdown Timer */}
        <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800 text-center space-y-2">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>Time Remaining to Collect at Pharmacy</span>
          </div>

          <div className="text-3xl sm:text-4xl font-black font-mono tracking-tight text-amber-400">
            {formattedTime}
          </div>

          {/* Animated Progress Bar */}
          <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden relative">
            <div
              className="h-full rounded-full transition-all duration-1000 bg-gradient-to-r from-amber-500 to-cyan-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Dynamic HMAC QR Code */}
        <div className="flex flex-col items-center justify-center py-2">
          <div className="p-3 rounded-2xl bg-slate-900 border border-slate-700/80 shadow-inner flex items-center justify-center">
            <canvas ref={canvasRef} className="rounded-xl shadow-md" />
          </div>

          <div className="mt-3 flex items-center gap-2">
            <span className="text-xs text-slate-400 font-mono">
              Ref: {reservation.id.slice(0, 18)}...
            </span>
            <button
              onClick={handleCopyRef}
              className="text-[10px] font-bold text-cyan-400 hover:text-cyan-300 px-2 py-0.5 rounded bg-slate-800 border border-slate-700 transition-colors"
            >
              {copied ? 'Copied!' : 'Copy ID'}
            </button>
          </div>
        </div>

        {/* Regulatory Policy Notice */}
        <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-800/40 flex items-start gap-2.5 text-xs text-amber-200/90 leading-relaxed">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-amber-300">MedRescue BOPIS Commitment:</span> Show this
            QR code at the pharmacy counter before the timer expires. Unclaimed holds expire
            automatically and deduct 10 points from your user reliability score.
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 pt-2">
          <button
            disabled={cancelling}
            onClick={handleCancel}
            className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-rose-300 bg-rose-950/40 hover:bg-rose-950/70 border border-rose-800/60 transition-colors disabled:opacity-50"
          >
            {cancelling ? 'Restoring Stock...' : 'Cancel Hold & Restore Stock'}
          </button>
          <button
            onClick={onClose}
            className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors"
          >
            Keep Hold Active
          </button>
        </div>
      </div>
    </dialog>
  );
}
