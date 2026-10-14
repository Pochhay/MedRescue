'use client';

import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { 
  Clock, 
  MapPin, 
  AlertTriangle, 
  X, 
  CheckCircle2, 
  ShieldCheck, 
  QrCode as QrIcon,
  Store,
  DollarSign,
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

    // Optical contrast: pure dark code on crisp white backing
    QRCode.toCanvas(
      canvasRef.current,
      qrPayloadString,
      {
        width: 196,
        margin: 1,
        color: {
          dark: '#090d16',
          light: '#ffffff',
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
      className="m-auto rounded-3xl bg-[#0f131d] border border-cyan-500/30 text-slate-100 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.9)] p-0 max-w-md w-full overflow-hidden backdrop:bg-[#060911]/85 backdrop:backdrop-blur-xl outline-none"
    >
      {/* Header Bar */}
      <div className="relative px-6 py-5 bg-gradient-to-r from-cyan-950/70 via-slate-900 to-slate-900 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-400 shadow-[0_0_12px_rgba(14,165,233,0.3)]">
            <Clock className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <span>BOPIS Reservation Lock</span>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-secondary-container/20 text-secondary border border-secondary/40 font-mono">
                120m Lease
              </span>
            </h2>
            <p className="text-xs text-slate-400">Atomic Stock Serialization Protocol</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-6 space-y-4">
        {/* Product & Store Telemetry Card */}
        <div className="p-4 rounded-2xl bg-[#171b26] border border-slate-800 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold text-cyan-400 uppercase tracking-wider">
                Reserved Unit (Q = 1)
              </div>
              <h3 className="font-bold text-base text-slate-100 leading-snug">{reservation.productName}</h3>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[11px] text-slate-400">Pay In-Store</div>
              <div className="text-xl font-black text-emerald-400 font-mono tabular-nums">
                ${reservation.unitPriceAtHold.toFixed(2)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-300 pt-2 border-t border-slate-800/80">
            <Store className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="font-semibold text-slate-200">{reservation.storeName}</span>
            <span className="text-slate-600">•</span>
            <span className="text-emerald-400 font-medium">Ready at Counter</span>
          </div>
        </div>

        {/* Lease Countdown Clock with Tabular Monospace */}
        <div className="p-4 rounded-2xl bg-[#1c1f2a]/80 border border-slate-800 text-center space-y-2">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>Lease Countdown Remaining</span>
          </div>

          <div className="text-3xl sm:text-4xl font-black font-mono tracking-tight text-amber-400 tabular-nums">
            {formattedTime}
          </div>

          {/* Animated Progress Bar */}
          <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden relative border border-slate-800">
            <div
              className="h-full rounded-full transition-all duration-1000 bg-gradient-to-r from-amber-500 via-teal-400 to-cyan-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* High-Contrast Inverted QR Authentication Sheet (Design Guideline Compliant) */}
        <div className="flex flex-col items-center justify-center py-1">
          <div className="p-3.5 rounded-2xl bg-white shadow-[0_0_24px_rgba(255,255,255,0.15)] flex items-center justify-center">
            <canvas ref={canvasRef} className="rounded-lg" />
          </div>

          <div className="mt-3 flex items-center gap-2 text-xs">
            <span className="text-slate-400 font-mono text-[11px] tabular-nums">
              Ref: {reservation.id.slice(0, 18)}...
            </span>
            <button
              onClick={handleCopyRef}
              className="inline-flex items-center gap-1 text-[10px] font-bold text-cyan-400 hover:text-cyan-300 px-2 py-0.5 rounded bg-slate-800/80 border border-slate-700 transition-colors"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        {/* Regulatory Policy Notice */}
        <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-800/40 flex items-start gap-2.5 text-xs text-amber-200/90 leading-relaxed">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-amber-300">MedRescue BOPIS Commitment:</span> Show this
            dynamic QR token to the pharmacy staff. Uncollected holds expire automatically and deduct 10 points from your customer reliability score.
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3 pt-1">
          <button
            disabled={cancelling}
            onClick={handleCancel}
            className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-rose-300 bg-rose-950/40 hover:bg-rose-950/70 border border-rose-800/60 transition-colors disabled:opacity-50"
          >
            {cancelling ? 'Restoring Stock...' : 'Cancel Hold & Restore'}
          </button>
          <button
            onClick={onClose}
            className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors"
          >
            Keep Active
          </button>
        </div>
      </div>
    </dialog>
  );
}
