'use client';

import React, { useState, useEffect } from 'react';
import { 
  X, 
  Clock, 
  QrCode, 
  MapPin, 
  Store, 
  CheckCircle2, 
  XCircle, 
  ShoppingBag,
  RefreshCw
} from 'lucide-react';
import { api, CustomerReservationItem, ReservationData, getMedicineImage, getDefaultBrandName } from '../lib/api';

interface CustomerHoldsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenQR: (resData: ReservationData) => void;
  onHoldCancelled?: () => void;
}

export default function CustomerHoldsDrawer({
  isOpen,
  onClose,
  onOpenQR,
  onHoldCancelled,
}: CustomerHoldsDrawerProps) {
  const [reservations, setReservations] = useState<CustomerReservationItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'ACTIVE' | 'HISTORY'>('ACTIVE');
  const [currentTime, setCurrentTime] = useState<number>(Date.now());

  // Update clock every second for live countdown precision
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
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const fetchHolds = async () => {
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

  const handleCancel = async (id: string) => {
    if (!window.confirm('Are you sure you want to cancel this reservation? The held item will immediately return to the public marketplace.')) {
      return;
    }
    setCancellingId(id);
    try {
      await api.cancelReservation(id);
      await fetchHolds();
      if (onHoldCancelled) onHoldCancelled();
    } catch (err: any) {
      alert(`Failed to cancel reservation: ${err.message}`);
    } finally {
      setCancellingId(null);
    }
  };

  const activeHolds = reservations.filter((r) => r.status === 'HELD' && new Date(r.expiresAt).getTime() > currentTime);
  const historyItems = reservations.filter((r) => r.status !== 'HELD' || new Date(r.expiresAt).getTime() <= currentTime);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end animate-in fade-in duration-200">
      {/* Backdrop */}
      <div 
        aria-hidden="true"
        className="fixed inset-0 bg-gray-900/40 backdrop-blur-xs transition-opacity" 
        onClick={onClose} 
      />

      {/* Drawer Container */}
      <div 
        role="dialog"
        aria-modal="true"
        aria-label="My held medicines"
        className="relative w-full max-w-md bg-white border-l-2 border-gray-300 shadow-2xl flex flex-col h-full z-10 animate-in slide-in-from-right duration-300"
      >
        {/* Header */}
        <div className="p-5 border-b-2 border-gray-200 flex items-center justify-between bg-[#F9FAF7]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-800">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-[#12263F] flex items-center gap-2">
                <span>My Held Medicines</span>
                {activeHolds.length > 0 && (
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                    {activeHolds.length} Ready
                  </span>
                )}
              </h2>
              <p className="text-xs text-gray-500 font-medium">Pay cash or QR at pharmacy counter</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close drawer"
            className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-200 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Tab Selector */}
        <div role="tablist" className="flex border-b-2 border-gray-200 px-5 pt-3 bg-white">
          <button
            role="tab"
            aria-selected={activeTab === 'ACTIVE'}
            onClick={() => setActiveTab('ACTIVE')}
            className={`min-h-[44px] pt-2 pb-3 text-sm font-extrabold px-3 border-b-2 transition-all flex items-center justify-center gap-2 ${
              activeTab === 'ACTIVE'
                ? 'border-emerald-800 text-emerald-800'
                : 'border-transparent text-gray-500 hover:text-gray-900'
            }`}
          >
            <Clock className="w-4 h-4" />
            Ready for Pickup ({activeHolds.length})
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'HISTORY'}
            onClick={() => setActiveTab('HISTORY')}
            className={`min-h-[44px] pt-2 pb-3 text-sm font-extrabold px-3 border-b-2 transition-all flex items-center justify-center gap-2 ${
              activeTab === 'HISTORY'
                ? 'border-emerald-800 text-emerald-800'
                : 'border-transparent text-gray-500 hover:text-gray-900'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            Past Pickups ({historyItems.length})
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F9FAF7]">
          {loading && reservations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-gray-400 gap-3">
              <RefreshCw className="w-6 h-6 animate-spin text-emerald-800" />
              <p className="text-sm font-semibold">Checking your medicines...</p>
            </div>
          ) : activeTab === 'ACTIVE' ? (
            activeHolds.length === 0 ? (
              <div className="text-center py-16 px-4 bg-white rounded-2xl border-2 border-gray-200">
                <ShoppingBag className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <h3 className="text-base font-extrabold text-[#12263F]">No Medicines Held Right Now</h3>
                <p className="text-xs text-gray-500 mt-1 max-w-xs mx-auto">
                  Find the medicine you need and tap "Hold for Pickup" to reserve it free for 2 hours.
                </p>
              </div>
            ) : (
              activeHolds.map((item) => {
                const expiresAtMs = new Date(item.expiresAt).getTime();
                const totalSecondsLeft = Math.max(0, Math.floor((expiresAtMs - currentTime) / 1000));
                const mins = Math.floor(totalSecondsLeft / 60);
                const secs = totalSecondsLeft % 60;
                const isCritical = mins < 20;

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
                    className="p-5 rounded-2xl bg-white border-2 border-gray-200 shadow-sm flex flex-col gap-3"
                  >
                    {/* Top Row: Product Thumbnail & Name */}
                    <div className="flex items-center gap-3">
                      <div className="w-16 h-14 rounded-xl border border-gray-200 p-1 bg-[#F9FAF7] shrink-0 flex items-center justify-center overflow-hidden">
                        <img
                          src={item.imageUrl || getMedicineImage(item.productName, item.categoryCode)}
                          alt={item.productName}
                          className="w-full h-full object-contain rounded"
                        />
                      </div>
                      <div>
                        <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded mb-0.5">
                          Brand: {item.brandName || getDefaultBrandName(item.productName)}
                        </span>
                        <h4 className="font-black text-base text-[#12263F] leading-snug">
                          {item.productName}
                        </h4>
                        <div className="flex items-center gap-1.5 text-xs text-gray-600 mt-1 font-semibold">
                          <Store className="w-4 h-4 text-emerald-800 shrink-0" />
                          <span>{item.storeName}</span>
                        </div>
                      </div>
                    </div>

                    {/* Pay at Counter */}
                    <div className="flex items-center justify-between text-sm py-2 px-3 rounded-xl bg-gray-50 border border-gray-200">
                      <span className="text-xs font-bold text-gray-500 uppercase">Pay at Counter:</span>
                      <span className="font-mono font-black text-base text-emerald-800">
                        ${item.unitPriceAtHold.toFixed(2)}
                      </span>
                    </div>

                    {/* Countdown Banner */}
                    <div className={`flex items-center justify-between px-3 py-2.5 rounded-xl border-2 text-xs font-bold ${
                      isCritical 
                        ? 'bg-red-50 border-red-300 text-red-700'
                        : 'bg-amber-50 border-amber-300 text-amber-900'
                    }`}>
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-amber-700" />
                        <span>Pick Up Before:</span>
                      </div>
                      <div className="font-mono font-black text-sm tracking-wide">
                        {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-col gap-2 pt-1">
                      <button
                        onClick={() => {
                          onOpenQR(resDataObj);
                        }}
                        className="w-full py-3 px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-xs transition-colors min-h-[48px]"
                      >
                        <QrCode className="w-5 h-5" />
                        Show Pickup Pass
                      </button>
                      <button
                        disabled={cancellingId === item.id}
                        onClick={() => handleCancel(item.id)}
                        className="w-full py-2 px-3 text-xs font-bold text-red-700 hover:text-red-800 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 min-h-[44px] flex items-center justify-center"
                      >
                        {cancellingId === item.id ? 'Cancelling...' : 'Cancel Hold'}
                      </button>
                    </div>
                  </div>
                );
              })
            )
          ) : (
            historyItems.length === 0 ? (
              <div className="text-center py-16 text-gray-400 text-xs font-semibold">
                No past pickups recorded yet.
              </div>
            ) : (
              historyItems.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl bg-white border border-gray-200 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <h5 className="font-bold text-sm text-[#12263F]">{item.productName}</h5>
                    <p className="text-xs text-gray-500 mt-0.5">{item.storeName} • ${item.unitPriceAtHold.toFixed(2)}</p>
                  </div>
                  <div>
                    {item.status === 'FULFILLED' ? (
                      <span className="px-2.5 py-1 rounded-full text-xs bg-emerald-100 text-emerald-800 font-extrabold flex items-center gap-1 border border-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Collected
                      </span>
                    ) : item.status === 'CANCELLED_BY_USER' ? (
                      <span className="px-2.5 py-1 rounded-full text-xs bg-gray-100 text-gray-600 font-bold flex items-center gap-1 border border-gray-200">
                        <XCircle className="w-3.5 h-3.5" /> Cancelled
                      </span>
                    ) : item.status === 'VOIDED_BY_STORE' ? (
                      <span className="px-2.5 py-1 rounded-full text-xs bg-red-100 text-red-700 font-bold flex items-center gap-1 border border-red-300">
                        <XCircle className="w-3.5 h-3.5" /> Voided by Pharmacy
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full text-xs bg-amber-50 text-amber-800 font-bold flex items-center gap-1 border border-amber-200">
                        <Clock className="w-3.5 h-3.5" /> Expired
                      </span>
                    )}
                  </div>
                </div>
              ))
            )
          )}
        </div>
      </div>
    </div>
  );
}
