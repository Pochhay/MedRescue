'use client';

import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { 
  Clock, 
  AlertTriangle, 
  X, 
  Store, 
  Copy, 
  Check,
  Download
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

    if (isOpen && reservationData) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen, reservationData]);

  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  // Render QR code onto canvas & high-contrast PNG data URL
  useEffect(() => {
    if (!isOpen || !reservationData) return;

    const qrPayloadString = JSON.stringify({
      rid: reservationData.reservation.id,
      sid: reservationData.qrToken?.payload?.sid,
      bid: reservationData.qrToken?.payload?.bid,
      qty: 1,
      exp: reservationData.qrToken?.payload?.exp,
      sig: reservationData.qrToken?.signature,
    });

    const qrOptions = {
      scale: 4,
      margin: 4,
      errorCorrectionLevel: 'M' as const,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    };

    if (canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, qrPayloadString, qrOptions, (err) => {
        if (err) console.error('QR Render error:', err);
      });
    }

    QRCode.toDataURL(qrPayloadString, qrOptions, (err, url) => {
      if (!err && url) {
        setQrDataUrl(url);
      }
    });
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
  const isExpired = timeLeftMs === 0;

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
    if (!confirm('Are you sure you want to cancel this hold? The unit will be returned to the store catalog.')) {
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

  const handleCopyRef = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(reservation.id);
      }
    } catch {
      // Gracefully fall back if clipboard write fails
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadQR = () => {
    const dataUrl = qrDataUrl || (canvasRef.current ? canvasRef.current.toDataURL('image/png') : '');
    if (!dataUrl) return;
    try {
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `MedRescue-Pass-${reservation.id.slice(0, 8)}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('QR download error:', err);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      aria-labelledby="modal-title"
      className="m-auto rounded-3xl bg-white border-2 border-gray-300 text-[#12263F] shadow-2xl p-0 max-w-md w-[94vw] max-h-[90dvh] open:flex open:flex-col overflow-hidden backdrop:bg-[#12263F]/50 outline-none"
    >
      {/* Header Bar */}
      <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#F9FAF7] border-b-2 border-gray-200 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-800 shrink-0">
            <Check className="w-5 h-5 sm:w-6 sm:h-6 stroke-[3]" />
          </div>
          <div>
            <h2 id="modal-title" className="text-base sm:text-lg font-black text-[#12263F]">
              Medicine Held for You
            </h2>
            <p className="text-xs text-gray-500 font-medium">Show this screen at the pharmacy</p>
          </div>
        </div>
        <button
          onClick={onClose}
          aria-label="Close dialog"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-200 transition-colors"
        >
          <X className="w-6 h-6" />
        </button>
      </div>

      <div className="p-4 sm:p-6 space-y-3.5 sm:space-y-4 bg-white overflow-y-auto flex-1">
        {/* Expired Notice Banner */}
        {isExpired && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-300 text-center text-xs font-bold text-red-700 flex items-center justify-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>This hold has expired and the medicine has been released</span>
          </div>
        )}

        {/* Medicine & Store Summary */}
        <div className="p-4 rounded-2xl bg-[#F9FAF7] border-2 border-gray-200 space-y-3">
          <div>
            <h3 className="font-black text-lg text-[#12263F] leading-snug">
              {reservation.productName}
            </h3>
            <div className="flex items-center gap-2 text-sm text-gray-600 mt-1 font-semibold">
              <Store className="w-4 h-4 text-emerald-800 shrink-0" />
              <span>{reservation.storeName}</span>
            </div>
          </div>

          <div className="pt-2 border-t border-gray-200 flex items-baseline justify-between">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wide">Pay at Counter:</span>
            <span className="text-2xl font-black text-emerald-800 font-mono">
              ${reservation.unitPriceAtHold.toFixed(2)}
            </span>
          </div>
        </div>

        {/* Big Countdown Timer */}
        <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 text-center space-y-1">
          <div className="text-xs font-extrabold text-amber-900 uppercase tracking-wider flex items-center justify-center gap-1.5">
            <Clock className="w-4 h-4 text-amber-700" />
            <span>Pick Up Before Time Runs Out</span>
          </div>

          <div className="text-4xl font-black font-mono tracking-tight text-amber-900 tabular-nums">
            {formattedTime}
          </div>

          {/* Simple Progress Bar */}
          <div className="w-full h-2.5 rounded-full bg-amber-200 overflow-hidden mt-2">
            <div
              className="h-full rounded-full transition-all duration-1000 bg-amber-600"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* QR Code Canvas */}
        <div className="flex flex-col items-center justify-center py-2">
          <div className={`p-3 rounded-2xl bg-white border-2 border-gray-300 shadow-sm flex items-center justify-center ${isExpired ? 'blur-sm opacity-40 select-none pointer-events-none' : ''}`}>
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt="QR code pickup pass for counter verification"
                className="block bg-white w-[220px] h-[220px] object-contain"
              />
            )}
            <canvas
              ref={canvasRef}
              aria-hidden={Boolean(qrDataUrl)}
              className={qrDataUrl ? 'hidden' : 'block bg-white w-[220px] h-[220px]'}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <span className="text-gray-500 font-mono text-xs tabular-nums">
              Pass ID: {reservation.id.slice(0, 14)}...
            </span>
            <button
              type="button"
              onClick={handleCopyRef}
              className="inline-flex items-center justify-center gap-1 text-xs font-bold text-emerald-800 px-3 py-2 min-h-[40px] rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            {!isExpired && (
              <button
                type="button"
                onClick={handleDownloadQR}
                className="inline-flex items-center justify-center gap-1 text-xs font-bold text-[#12263F] px-3 py-2 min-h-[40px] rounded-lg bg-[#F4F5F2] hover:bg-gray-200 border border-gray-300 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-emerald-800" />
                <span>Save QR</span>
              </button>
            )}
          </div>
        </div>

        {/* Short & Plain Advice */}
        <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200 text-center text-xs text-gray-600 font-medium">
          No payment online. Pay cash or QR directly to the pharmacist.
        </div>

        {/* Actions */}
        <div className="space-y-2 pt-2">
          <button
            onClick={onClose}
            className="w-full py-3.5 px-4 rounded-xl text-base font-extrabold text-white bg-emerald-800 hover:bg-emerald-900 transition-colors shadow-sm min-h-[52px]"
          >
            {isExpired ? 'Close' : "Got It, I'm On My Way"}
          </button>
          <button
            disabled={cancelling || isExpired}
            onClick={handleCancel}
            className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-red-700 hover:text-red-800 hover:bg-red-50 transition-colors disabled:opacity-50 min-h-[44px] flex items-center justify-center"
          >
            {cancelling ? 'Cancelling...' : 'Cancel This Hold'}
          </button>
        </div>
      </div>
    </dialog>
  );
}
