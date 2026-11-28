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
  Download,
  Navigation,
} from 'lucide-react';
import { ReservationData, api } from '../lib/api';
import { useToast } from './ToastProvider';
import ConfirmDialog from './ConfirmDialog';
import { useDialogLightDismiss } from '../lib/dialog-utils';

interface ReservationModalProps {
  reservationData: ReservationData | null;
  isOpen: boolean;
  onClose: () => void;
  onCancelled: () => void;
}

function buildDirectionsUrl(reservation: ReservationData['reservation']): string {
  if (typeof reservation.storeLatitude === 'number' && typeof reservation.storeLongitude === 'number') {
    return `https://www.google.com/maps/dir/?api=1&destination=${reservation.storeLatitude},${reservation.storeLongitude}`;
  }
  const fallbackQuery = [reservation.storeName, reservation.storeAddress || 'Phnom Penh, Cambodia']
    .filter(Boolean)
    .join(', ');
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(fallbackQuery)}`;
}

export default function ReservationModal({
  reservationData,
  isOpen,
  onClose,
  onCancelled,
}: ReservationModalProps) {
  const { showToast } = useToast();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [timeLeftMs, setTimeLeftMs] = useState<number>(0);
  const [cancelling, setCancelling] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useDialogLightDismiss(dialogRef, onClose);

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

  // Render square high-contrast QR code onto canvas & PNG data URL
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

  const totalSeconds = Math.floor(timeLeftMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const formattedTime = `${hours.toString().padStart(2, '0')}:${minutes
    .toString()
    .padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

  const totalLeaseMs = 120 * 60 * 1000;
  const progressPercent = Math.min(100, Math.max(0, (timeLeftMs / totalLeaseMs) * 100));

  const handleConfirmCancel = async () => {
    setCancelling(true);
    try {
      await api.cancelReservation(reservation.id);
      setConfirmCancelOpen(false);
      showToast('Hold cancelled — unit returned to pharmacy stock.', 'info');
      onCancelled();
      onClose();
    } catch (err: any) {
      showToast(`Cancellation failed: ${err.message}`, 'error');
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
      // Fall back gracefully
    }
    setCopied(true);
    showToast('Pickup pass ID copied to clipboard.', 'success');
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
      showToast('QR pickup pass image downloaded.', 'success');
    } catch (err) {
      console.error('QR download error:', err);
      showToast('Could not download QR pass image.', 'error');
    }
  };

  return (
    <>
      <dialog
        ref={dialogRef}
        {...({ closedby: 'any' } as any)}
        onClose={onClose}
        onCancel={onClose}
        aria-labelledby="modal-title"
        className="m-auto rounded-2xl sm:rounded-3xl bg-white border border-[#E1E7E3] text-[#0F2438] shadow-2xl p-0 max-w-md w-[94vw] max-h-[90dvh] open:flex open:flex-col overflow-hidden outline-none"
      >
        {/* Header Bar */}
        <div className="px-5 py-4 bg-white border-b border-[#E1E7E3] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#ECF7F1] flex items-center justify-center text-[#0B5D3B] shrink-0">
              <Check className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h2 id="modal-title" className="text-base font-bold text-[#0F2438] leading-snug">
                Medicine Held for You
              </h2>
              <p className="text-xs text-[#5A6B7C]">Show this pass at the pharmacy counter</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 rounded-xl text-[#5A6B7C] hover:text-[#0F2438] hover:bg-[#F2F5F2] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 bg-white overflow-y-auto flex-1 min-h-0">
          {isExpired && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-[#991B1B] flex items-center justify-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>This hold has expired and the medicine was released.</span>
            </div>
          )}

          {/* Medicine & Counter Price Summary */}
          <div className="p-4 rounded-2xl bg-[#F6F8F6] space-y-3">
            <div>
              <h3 className="font-bold text-base sm:text-lg text-[#0F2438] leading-snug">
                {reservation.productName}
              </h3>
              <div className="flex items-center gap-1.5 text-xs sm:text-sm text-[#3B4D61] mt-1 font-medium">
                <Store className="w-4 h-4 text-[#0B5D3B] shrink-0" />
                <span>{reservation.storeName}</span>
              </div>
            </div>

            <div className="pt-2.5 border-t border-[#E1E7E3] flex items-baseline justify-between">
              <span className="text-xs font-semibold text-[#5A6B7C]">Pay at counter (1 pack)</span>
              <span className="text-2xl font-extrabold text-[#0B5D3B] font-mono tabular-nums">
                ${reservation.unitPriceAtHold.toFixed(2)}
              </span>
            </div>
          </div>

          {/* Countdown Timer Strip */}
          <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-center space-y-1.5">
            <div className="text-xs font-semibold text-[#92400E] flex items-center justify-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Time remaining to pick up</span>
            </div>

            <div className="text-3xl sm:text-4xl font-extrabold font-mono tracking-tight text-[#78350F] tabular-nums">
              {formattedTime}
            </div>

            <div className="w-full h-2 rounded-full bg-amber-200/70 overflow-hidden mt-1.5">
              <div
                className="h-full rounded-full transition-all duration-1000 bg-amber-600"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* QR Code Pass */}
          <div className="flex flex-col items-center justify-center pt-1">
            <div
              className={`p-3 rounded-2xl bg-white border border-[#CBD5CE] shadow-xs flex items-center justify-center ${
                isExpired ? 'blur-sm opacity-40 select-none pointer-events-none' : ''
              }`}
            >
              {qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt="QR code pickup pass for counter verification"
                  className="block bg-white w-[216px] h-[216px] object-contain"
                />
              )}
              <canvas
                ref={canvasRef}
                aria-hidden={Boolean(qrDataUrl)}
                className={qrDataUrl ? 'hidden' : 'block bg-white w-[216px] h-[216px]'}
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <span className="text-[#5A6B7C] font-mono text-xs tabular-nums">
                ID: {reservation.id.slice(0, 12)}
              </span>
              <button
                type="button"
                onClick={handleCopyRef}
                className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#0B5D3B] px-3 py-2 min-h-[40px] rounded-xl bg-[#ECF7F1] hover:bg-[#D8EFE2] transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy ID'}</span>
              </button>
              {!isExpired && (
                <button
                  type="button"
                  onClick={handleDownloadQR}
                  className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#0F2438] px-3 py-2 min-h-[40px] rounded-xl bg-[#F2F5F2] hover:bg-[#E5ECE7] transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-[#0B5D3B]" />
                  <span>Save QR</span>
                </button>
              )}
            </div>
          </div>

          <p className="text-center text-xs text-[#5A6B7C]">
            No payment online. Inspect the sealed box and pay cash or QR directly at the counter.
          </p>

          {/* Actions */}
          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 px-4 rounded-xl text-sm font-semibold text-white bg-[#0B5D3B] hover:bg-[#08482D] transition-colors shadow-xs min-h-[48px]"
            >
              {isExpired ? 'Close' : "Got It, I'm On My Way"}
            </button>
            <a
              href={buildDirectionsUrl(reservation)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Get directions to ${reservation.storeName}`}
              className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold text-[#0B5D3B] bg-[#ECF7F1] hover:bg-[#DDF0E6] border border-[#C6E5D4] transition-colors min-h-[44px] inline-flex items-center justify-center gap-2"
            >
              <Navigation className="w-4 h-4 shrink-0" />
              <span>Get Directions</span>
            </a>
            <button
              type="button"
              disabled={cancelling || isExpired}
              onClick={() => setConfirmCancelOpen(true)}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-[#B91C1C] hover:bg-red-50 transition-colors disabled:opacity-50 min-h-[44px] flex items-center justify-center"
            >
              {cancelling ? 'Cancelling...' : 'Cancel This Hold'}
            </button>
          </div>
        </div>
      </dialog>

      <ConfirmDialog
        isOpen={confirmCancelOpen}
        title="Cancel this reservation hold?"
        description="The reserved pack will immediately return to the pharmacy's public catalog so another patient can claim it."
        confirmLabel="Yes, Cancel Hold"
        cancelLabel="Keep Hold"
        loading={cancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => setConfirmCancelOpen(false)}
      />
    </>
  );
}
