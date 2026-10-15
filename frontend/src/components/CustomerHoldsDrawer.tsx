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
import { api, CustomerReservationItem, ReservationData } from '../lib/api';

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
        className="fixed inset-0 bg-gray-900/40 backdrop-blur-xs transition-opacity" 
        onClick={onClose} 
      />

      {/* Drawer Container */}
      <div className="relative w-full max-w-md bg-white border-l border-gray-200 shadow-2xl flex flex-col h-full z-10 animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="p-5 border-b border-gray-200 flex items-center justify-between bg-gray-50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-sky-100 flex items-center justify-center text-sky-700">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <span>My Reservations</span>
                {activeHolds.length > 0 && (
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 font-semibold">
                    {activeHolds.length} Active
                  </span>
                )}
              </h2>
              <p className="text-xs text-gray-500">120-minute physical pharmacy holds</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-gray-200 px-5 pt-3 bg-white">
          <button
            onClick={() => setActiveTab('ACTIVE')}
            className={`pb-3 text-xs font-semibold px-3 border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'ACTIVE'
                ? 'border-sky-600 text-sky-700'
                : 'border-transparent text-gray-500 hover:text-gray-900'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Active Holds ({activeHolds.length})
          </button>
          <button
            onClick={() => setActiveTab('HISTORY')}
            className={`pb-3 text-xs font-semibold px-3 border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'HISTORY'
                ? 'border-sky-600 text-sky-700'
                : 'border-transparent text-gray-500 hover:text-gray-900'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            History ({historyItems.length})
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading && reservations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-gray-400 gap-3">
              <RefreshCw className="w-6 h-6 animate-spin text-sky-600" />
              <p className="text-xs font-medium">Fetching held items...</p>
            </div>
          ) : activeTab === 'ACTIVE' ? (
            activeHolds.length === 0 ? (
              <div className="text-center py-16 px-4 bg-gray-50 rounded-xl border border-gray-200">
                <Clock className="w-10 h-10 text-gray-400 mx-auto mb-3" />
                <h3 className="text-sm font-semibold text-gray-800">No Active Holds</h3>
                <p className="text-xs text-gray-500 mt-1 max-w-xs mx-auto">
                  Browse clearance deals and click "Hold 120m" to lock in near-expiry prices.
                </p>
              </div>
            ) : (
              activeHolds.map((item) => {
                const expiresAtMs = new Date(item.expiresAt).getTime();
                const totalSecondsLeft = Math.max(0, Math.floor((expiresAtMs - currentTime) / 1000));
                const mins = Math.floor(totalSecondsLeft / 60);
                const secs = totalSecondsLeft % 60;
                const isCritical = mins < 20;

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
                    payload: item.qrPayload,
                    signature: item.qrTokenSignature,
                  },
                };

                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl bg-white border border-gray-200 hover:border-gray-300 transition-all shadow-xs flex flex-col gap-3"
                  >
                    {/* Top Row: Product & Price */}
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="font-semibold text-sm text-gray-900 leading-snug">
                          {item.productName}
                        </h4>
                        <div className="flex items-center gap-1.5 text-xs text-gray-500 mt-1">
                          <Store className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                          <span className="font-medium text-gray-700">{item.storeName}</span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-base font-extrabold text-gray-900 font-mono">
                          ${item.unitPriceAtHold.toFixed(2)}
                        </span>
                        <div className="text-[10px] text-gray-500">Qty: 1</div>
                      </div>
                    </div>

                    {/* Address */}
                    <div className="flex items-center gap-1 text-[11px] text-gray-600 bg-gray-50 px-2.5 py-1.5 rounded-lg border border-gray-100">
                      <MapPin className="w-3 h-3 text-gray-400 shrink-0" />
                      <span className="truncate">{item.storeAddress}</span>
                    </div>

                    {/* Countdown Banner */}
                    <div className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs ${
                      isCritical 
                        ? 'bg-red-50 border-red-200 text-red-700'
                        : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}>
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        <span className="font-medium">Hold Expires In:</span>
                      </div>
                      <div className="font-mono font-bold tracking-wider">
                        {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => {
                          onOpenQR(resDataObj);
                        }}
                        className="flex-1 py-2 px-3 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-colors min-h-[44px]"
                      >
                        <QrCode className="w-4 h-4" />
                        Show QR Pass
                      </button>
                      <button
                        disabled={cancellingId === item.id}
                        onClick={() => handleCancel(item.id)}
                        className="py-2 px-3 rounded-lg bg-white hover:bg-red-50 hover:text-red-700 text-gray-600 font-medium text-xs border border-gray-200 hover:border-red-200 transition-colors disabled:opacity-50 min-h-[44px]"
                      >
                        {cancellingId === item.id ? 'Cancelling...' : 'Cancel'}
                      </button>
                    </div>
                  </div>
                );
              })
            )
          ) : (
            historyItems.length === 0 ? (
              <div className="text-center py-16 text-gray-400 text-xs">
                No past reservations recorded yet.
              </div>
            ) : (
              historyItems.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <h5 className="font-semibold text-gray-800">{item.productName}</h5>
                    <p className="text-[11px] text-gray-500">{item.storeName} • ${item.unitPriceAtHold.toFixed(2)}</p>
                  </div>
                  <div>
                    {item.status === 'FULFILLED' ? (
                      <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1 font-medium">
                        <CheckCircle2 className="w-3 h-3" /> Collected
                      </span>
                    ) : item.status === 'CANCELLED_BY_USER' ? (
                      <span className="px-2 py-0.5 rounded text-[10px] bg-gray-100 text-gray-600 border border-gray-200 flex items-center gap-1 font-medium">
                        <XCircle className="w-3 h-3" /> Cancelled
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-1 font-medium">
                        <Clock className="w-3 h-3" /> Expired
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
