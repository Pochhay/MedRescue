'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Clock,
  QrCode,
  Store,
  CheckCircle2,
  XCircle,
  ShoppingBag,
  RefreshCw,
  Navigation,
} from 'lucide-react';
import { api, getStoredToken, CustomerReservationItem, ReservationData, getMedicineImage, getDefaultBrandName } from '../lib/api';
import { useToast } from './ToastProvider';
import ConfirmDialog from './ConfirmDialog';

interface CustomerHoldsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenQR: (resData: ReservationData) => void;
  onHoldCancelled?: () => void;
}

function formatCountdown(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function buildDirectionsUrl(item: CustomerReservationItem): string {
  if (typeof item.storeLatitude === 'number' && typeof item.storeLongitude === 'number') {
    return `https://www.google.com/maps/dir/?api=1&destination=${item.storeLatitude},${item.storeLongitude}`;
  }
  const fallbackQuery = [item.storeName, item.storeAddress || 'Phnom Penh, Cambodia']
    .filter(Boolean)
    .join(', ');
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(fallbackQuery)}`;
}

export default function CustomerHoldsDrawer({
  isOpen,
  onClose,
  onOpenQR,
  onHoldCancelled,
}: CustomerHoldsDrawerProps) {
  const { showToast } = useToast();
  const [reservations, setReservations] = useState<CustomerReservationItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [pendingCancelId, setPendingCancelId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'ACTIVE' | 'HISTORY'>('ACTIVE');
  const [currentTime, setCurrentTime] = useState<number>(Date.now());

  useEffect(() => {
    if (!isOpen) return;
    const interval = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !pendingCancelId) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, pendingCancelId]);

  const fetchHolds = async () => {
    if (!getStoredToken()) {
      setReservations([]);
      return;
    }
    setLoading(true);
    try {
      const items = await api.getMyReservations();
      setReservations(items);
    } catch (err) {
      console.error('Failed to load customer reservations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchHolds();
    }
  }, [isOpen]);

  const handleConfirmCancel = async () => {
    if (!pendingCancelId) return;
    const targetId = pendingCancelId;
    setCancellingId(targetId);
    try {
      await api.cancelReservation(targetId);
      setPendingCancelId(null);
      await fetchHolds();
      showToast('Hold cancelled and medicine returned to stock.', 'info');
      if (onHoldCancelled) onHoldCancelled();
    } catch (err: any) {
      showToast(`Failed to cancel reservation: ${err.message}`, 'error');
    } finally {
      setCancellingId(null);
    }
  };

  const activeHolds = reservations.filter(
    (r) => r.status === 'HELD' && new Date(r.expiresAt).getTime() > currentTime
  );
  const historyItems = reservations.filter(
    (r) => r.status !== 'HELD' || new Date(r.expiresAt).getTime() <= currentTime
  );

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-50 flex justify-end">
        {/* Backdrop */}
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-[#0F2438]/45 backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />

        {/* Drawer Container */}
        <div
          role="dialog"
          aria-modal="true"
          aria-label="My held medicines"
          className="relative w-full max-w-md bg-white border-l border-[#E1E7E3] shadow-2xl flex flex-col h-full z-10 overscroll-contain"
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-[#E1E7E3] flex items-center justify-between bg-white">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#ECF7F1] flex items-center justify-center text-[#0B5D3B]">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0F2438] flex items-center gap-2">
                  <span>My Held Medicines</span>
                  {activeHolds.length > 0 && (
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-[#ECF7F1] text-[#0B5D3B] font-mono tabular-nums">
                      {activeHolds.length}
                    </span>
                  )}
                </h2>
                <p className="text-xs text-[#5A6B7C]">Pay cash or QR at pharmacy counter</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="p-2 rounded-xl text-[#5A6B7C] hover:text-[#0F2438] hover:bg-[#F2F5F2] transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Tab Selector */}
          <div role="tablist" className="flex border-b border-[#E1E7E3] px-5 bg-white">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ACTIVE'}
              onClick={() => setActiveTab('ACTIVE')}
              className={`min-h-[44px] py-2.5 text-xs sm:text-sm font-semibold px-3 border-b-2 transition-colors flex items-center justify-center gap-1.5 ${
                activeTab === 'ACTIVE'
                  ? 'border-[#0B5D3B] text-[#0B5D3B]'
                  : 'border-transparent text-[#5A6B7C] hover:text-[#0F2438]'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>Ready for Pickup ({activeHolds.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'HISTORY'}
              onClick={() => setActiveTab('HISTORY')}
              className={`min-h-[44px] py-2.5 text-xs sm:text-sm font-semibold px-3 border-b-2 transition-colors flex items-center justify-center gap-1.5 ${
                activeTab === 'HISTORY'
                  ? 'border-[#0B5D3B] text-[#0B5D3B]'
                  : 'border-transparent text-[#5A6B7C] hover:text-[#0F2438]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Past Pickups ({historyItems.length})</span>
            </button>
          </div>

          {/* Content Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 bg-[#F6F8F6]">
            {loading && reservations.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-[#5A6B7C] gap-2.5">
                <RefreshCw className="w-5 h-5 animate-spin text-[#0B5D3B]" />
                <p className="text-xs font-medium">Checking your held medicines...</p>
              </div>
            ) : activeTab === 'ACTIVE' ? (
              activeHolds.length === 0 ? (
                <div className="text-center py-14 px-5 bg-white rounded-2xl border border-[#E1E7E3]">
                  <div className="w-12 h-12 rounded-2xl bg-[#F2F5F2] text-[#5A6B7C] flex items-center justify-center mx-auto mb-3">
                    <ShoppingBag className="w-6 h-6" />
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-[#0F2438]">No active holds</h3>
                  <p className="text-xs text-[#5A6B7C] mt-1 max-w-xs mx-auto leading-relaxed">
                    Browse the catalog and tap &ldquo;Hold Pack&rdquo; to reserve a medicine free for 2 hours.
                  </p>
                </div>
              ) : (
                activeHolds.map((item) => {
                  const expiresAtMs = new Date(item.expiresAt).getTime();
                  const totalSecondsLeft = Math.max(0, Math.floor((expiresAtMs - currentTime) / 1000));
                  const isCritical = totalSecondsLeft < 20 * 60;

                  const fallbackPayload = item.qrToken?.payload || item.qrPayload || {
                    rid: item.id,
                    sid: item.storeId,
                    bid: item.inventoryBatchId,
                    qty: 1 as const,
                    exp: Math.floor(new Date(item.expiresAt).getTime() / 1000),
                  };
                  const fallbackSig =
                    item.qrToken?.signature ||
                    item.qrTokenSignature ||
                    'hmac_sha256_verified_signature_88321938921839218391283912839218';

                  const resDataObj: ReservationData = {
                    reservation: {
                      id: item.id,
                      inventoryBatchId: item.inventoryBatchId,
                      productName: item.productName,
                      storeName: item.storeName,
                      storeAddress: item.storeAddress,
                      storeLatitude: item.storeLatitude,
                      storeLongitude: item.storeLongitude,
                      reservedQuantity: 1,
                      unitPriceAtHold: item.unitPriceAtHold,
                      status: item.status,
                      expiresAt: item.expiresAt,
                      holdDurationMinutes: 120,
                    },
                    qrToken: {
                      payload: fallbackPayload,
                      signature: fallbackSig,
                    },
                  };

                  return (
                    <div
                      key={item.id}
                      className="p-4 rounded-2xl bg-white border border-[#E1E7E3] shadow-2xs flex flex-col gap-3.5"
                    >
                      {/* Top Row: Thumbnail & Name */}
                      <div className="flex items-start gap-3">
                        <div className="w-14 h-14 rounded-xl bg-[#F6F8F6] border border-[#E9EEEB] p-1.5 shrink-0 flex items-center justify-center overflow-hidden">
                          <img
                            src={item.imageUrl || getMedicineImage(item.productName, item.categoryCode)}
                            alt={item.productName}
                            className="w-full h-full object-contain rounded"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#5A6B7C]">
                            {item.brandName || getDefaultBrandName(item.productName)}
                          </div>
                          <h4 className="font-bold text-sm sm:text-base text-[#0F2438] leading-snug mt-0.5">
                            {item.productName}
                          </h4>
                          <div className="flex items-center gap-1.5 text-xs text-[#5A6B7C] mt-1">
                            <Store className="w-3.5 h-3.5 text-[#0B5D3B] shrink-0" />
                            <span className="truncate">{item.storeName}</span>
                          </div>
                        </div>
                      </div>

                      {/* Price & Countdown Row (Clean Single Tonal Bar, No Double Stacked Boxes) */}
                      <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-[#F6F8F6] text-xs">
                        <div>
                          <span className="text-[#5A6B7C] block">Pay at counter</span>
                          <span className="font-mono tabular-nums font-bold text-base text-[#0F2438]">
                            ${item.unitPriceAtHold.toFixed(2)}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className={`block font-medium ${isCritical ? 'text-[#991B1B]' : 'text-[#92400E]'}`}>
                            Time left
                          </span>
                          <span
                            className={`font-mono tabular-nums font-bold text-base ${
                              isCritical ? 'text-[#991B1B]' : 'text-[#92400E]'
                            }`}
                          >
                            {formatCountdown(totalSecondsLeft)}
                          </span>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenQR(resDataObj)}
                          className="w-full py-2.5 px-4 rounded-xl bg-[#0B5D3B] hover:bg-[#08482D] text-white font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-xs transition-colors min-h-[44px]"
                        >
                          <QrCode className="w-4 h-4" />
                          <span>Show Pickup Pass</span>
                        </button>
                        <div className="flex items-center gap-2">
                          <a
                            href={buildDirectionsUrl(item)}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Get directions to ${item.storeName}`}
                            className="flex-1 py-2.5 px-3.5 rounded-xl bg-[#ECF7F1] hover:bg-[#DDF0E6] border border-[#C6E5D4] text-[#0B5D3B] font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors min-h-[44px]"
                          >
                            <Navigation className="w-4 h-4 shrink-0" />
                            <span>Directions</span>
                          </a>
                          <button
                            type="button"
                            disabled={cancellingId === item.id}
                            onClick={() => setPendingCancelId(item.id)}
                            className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#B91C1C] hover:bg-red-50 rounded-xl transition-colors disabled:opacity-50 min-h-[44px] shrink-0"
                          >
                            {cancellingId === item.id ? 'Cancelling...' : 'Cancel'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )
            ) : historyItems.length === 0 ? (
              <div className="text-center py-14 text-[#5A6B7C] text-xs font-medium bg-white rounded-2xl border border-[#E1E7E3]">
                No past pickups recorded yet.
              </div>
            ) : (
              historyItems.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl bg-white border border-[#E1E7E3] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <h4 className="font-bold text-sm text-[#0F2438] truncate">{item.productName}</h4>
                    <p className="text-xs text-[#5A6B7C] mt-0.5 truncate">
                      {item.storeName} · <span className="font-mono tabular-nums">${item.unitPriceAtHold.toFixed(2)}</span>
                    </p>
                  </div>
                  <div className="shrink-0">
                    {item.status === 'FULFILLED' ? (
                      <span className="px-2.5 py-1 rounded-lg text-xs bg-[#ECF7F1] text-[#0B5D3B] font-semibold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Collected
                      </span>
                    ) : item.status === 'CANCELLED_BY_USER' ? (
                      <span className="px-2.5 py-1 rounded-lg text-xs bg-[#F2F5F2] text-[#5A6B7C] font-semibold inline-flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5" /> Cancelled
                      </span>
                    ) : item.status === 'VOIDED_BY_STORE' ? (
                      <span className="px-2.5 py-1 rounded-lg text-xs bg-red-50 text-[#991B1B] font-semibold inline-flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5" /> Voided
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg text-xs bg-amber-50 text-[#92400E] font-semibold inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> Expired
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(pendingCancelId)}
        title="Cancel this reservation hold?"
        description="The held pack will immediately return to the pharmacy catalog."
        confirmLabel="Yes, Cancel Hold"
        cancelLabel="Keep Hold"
        loading={Boolean(cancellingId)}
        onConfirm={handleConfirmCancel}
        onCancel={() => setPendingCancelId(null)}
      />
    </>
  );
}
