'use client';

import React from 'react';
import { 
  Clock, 
  MapPin, 
  ShieldCheck, 
  Percent, 
  ArrowRight,
  ThermometerSnowflake,
  Pill,
  Eye,
  Droplets,
  Bandage,
  Package
} from 'lucide-react';
import { ListingDealItem } from '../lib/api';

interface DealCardProps {
  item: ListingDealItem;
  onReserve: (batchId: string) => void;
  isReserving?: boolean;
  isSelected?: boolean;
  onSelect?: () => void;
}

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

  // Expiry urgency status
  const isCritical = item.daysToExpiry <= 14;
  const isUrgent = item.daysToExpiry <= 30;

  // Temperature storage condition based on category
  const storageCondition = item.categoryCode === 'CAT_B' ? '2°C - 8°C Monitored' : 'Ambient (15°C - 25°C)';

  // Calculate shelf-life percent remaining (relative to 90d window)
  const shelfLifePercent = Math.min(100, Math.max(10, Math.round((item.daysToExpiry / 90) * 100)));

  // Category Icon & Label without any emoji
  const renderCategoryInfo = () => {
    switch (item.categoryCode) {
      case 'CAT_A':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700 border border-gray-200">
            <Pill className="w-3.5 h-3.5 text-gray-500" />
            <span>Oral OTC</span>
          </span>
        );
      case 'CAT_B':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700 border border-gray-200">
            <Eye className="w-3.5 h-3.5 text-gray-500" />
            <span>Ophthalmic / Otic</span>
          </span>
        );
      case 'CAT_C':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700 border border-gray-200">
            <Droplets className="w-3.5 h-3.5 text-gray-500" />
            <span>Topical & Derm</span>
          </span>
        );
      case 'CAT_D':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700 border border-gray-200">
            <Bandage className="w-3.5 h-3.5 text-gray-500" />
            <span>Single-Dose / First Aid</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700 border border-gray-200">
            <Package className="w-3.5 h-3.5 text-gray-500" />
            <span>{item.categoryCode}</span>
          </span>
        );
    }
  };

  return (
    <article
      onClick={onSelect}
      className={`group relative rounded-xl p-4 sm:p-5 transition-all duration-200 border cursor-pointer bg-white ${
        isSelected
          ? 'border-sky-500 shadow-md ring-2 ring-sky-100'
          : 'border-gray-200 hover:border-gray-300 hover:shadow-md'
      }`}
    >
      {/* Top Header Row: Category Badge & Expiry Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {renderCategoryInfo()}

          {/* Temperature integrity badge */}
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-50 text-gray-600 border border-gray-200">
            <ThermometerSnowflake className="w-2.5 h-2.5 text-sky-600" />
            <span>{storageCondition}</span>
          </span>
        </div>

        {/* Urgency Badge */}
        <div
          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-tight border ${
            isCritical
              ? 'bg-red-50 text-red-700 border-red-200'
              : isUrgent
              ? 'bg-amber-50 text-amber-800 border-amber-200'
              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
          }`}
        >
          <Clock className="w-3 h-3 shrink-0" />
          <span className="tabular-nums font-mono">{item.daysToExpiry}d left</span>
          <span className="text-[10px] text-gray-500 font-normal">({item.expiryDate})</span>
        </div>
      </div>

      {/* Product Title & Active Formulation */}
      <div className="mb-2.5">
        <h3 className="font-bold text-base sm:text-lg text-gray-900 group-hover:text-sky-600 transition-colors leading-snug">
          {item.productName}
        </h3>
        <p className="text-xs text-gray-500 mt-0.5">
          {item.activeIngredient} • <span className="text-gray-400">{item.dosageForm}</span>
        </p>
      </div>

      {/* Expiry Progress Track */}
      <div className="w-full h-1.5 rounded-full bg-gray-100 overflow-hidden mb-3 border border-gray-100">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            isCritical
              ? 'bg-red-500'
              : isUrgent
              ? 'bg-amber-500'
              : 'bg-emerald-500'
          }`}
          style={{ width: `${shelfLifePercent}%` }}
        />
      </div>

      {/* Pharmacy Store & Proximity Bar */}
      <div className="flex items-center justify-between text-xs text-gray-600 py-2 px-3 rounded-lg bg-gray-50 border border-gray-100 mb-3.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0" />
          <span className="font-semibold text-gray-800 truncate">{item.store.name}</span>
          <span className="text-gray-300">•</span>
          <span className="text-sky-600 font-mono font-bold shrink-0 tabular-nums">
            {distanceFormatted}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0 ml-2" title="Store Fulfillment Reliability">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span className="font-mono text-[11px] text-gray-700 font-semibold tabular-nums">
            {Math.round(item.store.fulfillmentReliability * 100)}%
          </span>
        </div>
      </div>

      {/* Pricing & Stock Action Row */}
      <div className="flex items-end justify-between gap-3 pt-1">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-2xl font-black text-gray-900 tracking-tight font-mono tabular-nums">
              ${item.currentDiscountPrice.toFixed(2)}
            </span>
            <span className="text-xs line-through text-gray-400 font-mono tabular-nums">
              ${item.baseRetailPrice.toFixed(2)}
            </span>
            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
              <Percent className="w-2.5 h-2.5" />
              {Math.round(item.discountRate * 100)}% OFF
            </span>
          </div>
          <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-1.5">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                item.availableStock <= 2 ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'
              }`}
            />
            <span className="tabular-nums">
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
          className={`flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold transition-all shadow-xs min-h-[44px] active:scale-95 ${
            item.availableStock === 0
              ? 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200'
              : 'bg-sky-600 hover:bg-sky-700 text-white focus:ring-2 focus:ring-sky-500 focus:ring-offset-2'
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
    </article>
  );
}
