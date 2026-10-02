'use client';

import React from 'react';
import { 
  Clock, 
  MapPin, 
  ShieldCheck, 
  Percent, 
  Sparkles, 
  AlertTriangle,
  Flame,
  ArrowRight
} from 'lucide-react';
import { ListingDealItem } from '../lib/api';

interface DealCardProps {
  item: ListingDealItem;
  onReserve: (batchId: string) => void;
  isReserving?: boolean;
  isSelected?: boolean;
  onSelect?: () => void;
}

const CATEGORY_NAMES: Record<string, { label: string; icon: string }> = {
  CAT_A: { label: 'Oral OTC', icon: '💊' },
  CAT_B: { label: 'Ophthalmic / Otic', icon: '👁️' },
  CAT_C: { label: 'Topical & Derm', icon: '🧴' },
  CAT_D: { label: 'Single-Dose / First Aid', icon: '🩹' },
};

export default function DealCard({
  item,
  onReserve,
  isReserving = false,
  isSelected = false,
  onSelect,
}: DealCardProps) {
  const distanceFormatted =
    item.distanceMeters < 1000
      ? `${Math.round(item.distanceMeters)} m`
      : `${(item.distanceMeters / 1000).toFixed(1)} km`;

  const category = CATEGORY_NAMES[item.categoryCode] || { label: item.categoryCode, icon: '📦' };

  // Expiry urgency status
  const isCritical = item.daysToExpiry <= 14;
  const isUrgent = item.daysToExpiry <= 30;

  return (
    <div
      onClick={onSelect}
      className={`group relative rounded-2xl p-4 sm:p-5 transition-all duration-300 border cursor-pointer ${
        isSelected
          ? 'bg-slate-900/90 border-cyan-500/80 shadow-xl shadow-cyan-500/10 ring-1 ring-cyan-500/50'
          : 'bg-slate-900/50 hover:bg-slate-900/80 border-slate-800/80 hover:border-slate-700 shadow-md'
      }`}
    >
      {/* Top Bar: Category Pill & Expiry Urgency Badge */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-800 text-slate-300 border border-slate-700/60">
          <span>{category.icon}</span>
          <span>{category.label}</span>
        </span>

        {/* Urgency Badge */}
        <div
          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-tight ${
            isCritical
              ? 'bg-rose-950/80 text-rose-400 border border-rose-800/80 animate-pulse'
              : isUrgent
              ? 'bg-amber-950/80 text-amber-400 border border-amber-800/80'
              : 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/80'
          }`}
        >
          {isCritical ? (
            <Flame className="w-3 h-3 text-rose-400" />
          ) : (
            <Clock className="w-3 h-3 text-amber-400" />
          )}
          <span>{item.daysToExpiry}d left</span>
          <span className="text-[10px] text-slate-400 font-normal">({item.expiryDate})</span>
        </div>
      </div>

      {/* Product Title & Active Formulation */}
      <div className="mb-3">
        <h3 className="font-bold text-base text-slate-100 group-hover:text-cyan-300 transition-colors leading-snug">
          {item.productName}
        </h3>
        <p className="text-xs text-slate-400 mt-0.5">
          {item.activeIngredient} • <span className="text-slate-500">{item.dosageForm}</span>
        </p>
      </div>

      {/* Pharmacy Store & Proximity Info */}
      <div className="flex items-center justify-between text-xs text-slate-300 py-2.5 px-3 rounded-xl bg-slate-950/60 border border-slate-800/80 mb-3.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span className="font-semibold text-slate-200 truncate">{item.store.name}</span>
          <span className="text-slate-500">•</span>
          <span className="text-cyan-400 font-mono font-bold shrink-0">{distanceFormatted}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0 ml-2" title="Store Fulfillment Reliability">
          <ShieldCheck className="w-3 h-3 text-emerald-400" />
          <span className="font-mono text-[11px] text-emerald-400 font-semibold">
            {Math.round(item.store.fulfillmentReliability * 100)}%
          </span>
        </div>
      </div>

      {/* Pricing & Stock Grid */}
      <div className="flex items-end justify-between gap-3 pt-1">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-2xl font-extrabold text-cyan-400 tracking-tight font-mono">
              ${item.currentDiscountPrice.toFixed(2)}
            </span>
            <span className="text-xs line-through text-slate-500 font-mono">
              ${item.baseRetailPrice.toFixed(2)}
            </span>
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-cyan-950 text-cyan-400 border border-cyan-800/80">
              <Percent className="w-2.5 h-2.5" />
              {Math.round(item.discountRate * 100)}% OFF
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                item.availableStock <= 2 ? 'bg-amber-400 animate-ping' : 'bg-emerald-400'
              }`}
            />
            <span>
              {item.availableStock} {item.availableStock === 1 ? 'unit remaining' : 'units available'}
            </span>
          </div>
        </div>

        {/* Action Button */}
        <button
          disabled={isReserving || item.availableStock === 0}
          onClick={(e) => {
            e.stopPropagation();
            onReserve(item.batchId);
          }}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 ${
            item.availableStock === 0
              ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
              : 'bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-400 hover:to-teal-400 text-slate-950 shadow-cyan-500/20 hover:shadow-cyan-500/30'
          }`}
        >
          {isReserving ? (
            <span>Holding...</span>
          ) : (
            <>
              <span>Hold 120m</span>
              <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
