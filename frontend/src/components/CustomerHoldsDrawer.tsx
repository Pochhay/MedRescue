'use client';

import React, { useState, useEffect } from 'react';
import { 
  X, 
  Clock, 
  QrCode, 
  MapPin, 
  Store, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  RotateCcw, 
  ShoppingBag,
  ExternalLink,
  ShieldCheck,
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
        className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity" 
        onClick={onClose} 
      />

      {/* Drawer Container */}
      <div className="relative w-full max-w-md bg-slate-950 border-l border-slate-800/80 shadow-2xl flex flex-col h-full z-10 animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="p-5 border-b border-slate-800/80 flex items-center justify-between bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                My BOPIS Reservations
                {activeHolds.length > 0 && (
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                    {activeHolds.length} Active
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-400">120-minute physical counter holds</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-slate-800/80 px-5 pt-3 bg-slate-900/30">
          <button
            onClick={() => setActiveTab('ACTIVE')}
            className={`pb-3 text-xs font-semibold px-3 border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'ACTIVE'
                ? 'border-cyan-400 text-cyan-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Active Holds ({activeHolds.length})
          </button>
          <button
            onClick={() => setActiveTab('HISTORY')}
            className={`pb-3 text-xs font-semibold px-3 border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'HISTORY'
                ? 'border-cyan-400 text-cyan-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            History ({historyItems.length})
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading && reservations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400 gap-3">
              <RefreshCw className="w-6 h-6 animate-spin text-cyan-400" />
              <p className="text-xs font-medium">Fetching held items...</p>
            </div>
          ) : activeTab === 'ACTIVE' ? (
            activeHolds.length === 0 ? (
              <div className="text-center py-16 px-4 bg-slate-900/40 rounded-2xl border border-slate-800/60">
                <Clock className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <h3 className="text-sm font-semibold text-slate-300">No Active Holds</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                  Browse clearance deals and click "Reserve Deal" to lock in near-expiry prices for 120 minutes.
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
                    className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-slate-700 transition-all shadow-lg flex flex-col gap-3"
                  >
                    {/* Top Row: Product & Price */}
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="font-semibold text-sm text-slate-100 leading-snug">
                          {item.productName}
                        </h4>
                        <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-1">
                          <Store className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                          <span className="font-medium text-slate-300">{item.storeName}</span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-base font-extrabold text-cyan-300 font-mono">
                          ${item.unitPriceAtHold.toFixed(2)}
                        </span>
                        <div className="text-[10px] text-slate-400">Qty: 1</div>
                      </div>
                    </div>

                    {/* Address */}
                    <div className="flex items-center gap-1 text-[11px] text-slate-400 bg-slate-950/60 px-2.5 py-1.5 rounded-lg border border-slate-800/60">
                      <MapPin className="w-3 h-3 text-slate-500 shrink-0" />
                      <span className="truncate">{item.storeAddress}</span>
                    </div>

                    {/* Countdown Banner */}
                    <div className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs ${
                      isCritical 
                        ? 'bg-rose-950/40 border-rose-800/60 text-rose-300 animate-pulse'
                        : 'bg-cyan-950/30 border-cyan-800/40 text-cyan-300'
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
                        className="flex-1 py-2 px-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-cyan-500/20 transition-colors"
                      >
                        <QrCode className="w-4 h-4" />
                        Show QR Pass
                      </button>
                      <button
                        disabled={cancellingId === item.id}
                        onClick={() => handleCancel(item.id)}
                        className="py-2 px-3 rounded-lg bg-slate-800/80 hover:bg-rose-950/60 hover:text-rose-400 text-slate-400 font-medium text-xs border border-slate-700 hover:border-rose-800/60 transition-colors disabled:opacity-50"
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
              <div className="text-center py-16 text-slate-500 text-xs">
                No past reservations recorded yet.
              </div>
            ) : (
              historyItems.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl bg-slate-900/40 border border-slate-800/60 flex items-center justify-between gap-3 text-xs opacity-75"
                >
                  <div>
                    <h5 className="font-semibold text-slate-300">{item.productName}</h5>
                    <p className="text-[11px] text-slate-500">{item.storeName} • ${item.unitPriceAtHold.toFixed(2)}</p>
                  </div>
                  <div>
                    {item.status === 'FULFILLED' ? (
                      <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-950/80 text-emerald-400 border border-emerald-800/60 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Collected
                      </span>
                    ) : item.status === 'CANCELLED_BY_USER' ? (
                      <span className="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-400 border border-slate-700 flex items-center gap-1">
                        <XCircle className="w-3 h-3" /> Cancelled
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] bg-amber-950/60 text-amber-400 border border-amber-800/60 flex items-center gap-1">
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
