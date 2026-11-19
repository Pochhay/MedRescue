'use client';

import React from 'react';
import {
  Clock,
  MapPin,
  ArrowRight,
  Award,
  Camera
} from 'lucide-react';
import { ListingDealItem, getMedicineImage, getDefaultBrandName } from '../lib/api';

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
    typeof item.distanceMeters === 'number' && !isNaN(item.distanceMeters)
      ? item.distanceMeters < 1000
        ? `${Math.round(item.distanceMeters)}m away`
        : `${(item.distanceMeters / 1000).toFixed(1)} km away`
      : 'Nearby';

  const brandName = item.brandName || getDefaultBrandName(item.productName);
  const savings = Math.max(0, item.baseRetailPrice - item.currentDiscountPrice);
  const discountPct = Math.round((item.discountRate || savings / item.baseRetailPrice) * 100);
  const isExpired = item.daysToExpiry <= 0;
  const isOutOfStock = item.availableStock === 0;
  const medicineImg = item.imageUrl || getMedicineImage(item.productName, item.categoryCode);
  const isCustomPhoto = Boolean(item.imageUrl && !item.imageUrl.startsWith('/images/medicines/'));

  return (
    <article
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect?.();
        }
      }}
      aria-label={`View details and pharmacy map for ${item.productName}`}
      className={`clarity-card p-4 sm:p-5 transition-all duration-200 cursor-pointer flex flex-col justify-between ${
        isSelected
          ? 'border-2 border-emerald-800 shadow-lg ring-2 ring-emerald-100 bg-white'
          : 'hover:border-emerald-700 hover:shadow-md bg-white'
      }`}
    >
      <div>
        {/* Top Row: Distance Badge (Nearest First) + Expiry Pill */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-50 text-emerald-950 border border-emerald-300">
            <MapPin className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
            <span>{distanceFormatted}</span>
          </span>

          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
              isExpired || item.daysToExpiry <= 14
                ? 'bg-red-100 text-red-900 border border-red-300'
                : item.daysToExpiry <= 30
                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                : 'bg-[#F4F5F2] text-gray-700 border border-gray-300'
            }`}
          >
            <Clock className="w-3 h-3" />
            <span>{isExpired ? 'Expired' : `${item.daysToExpiry}d left`}</span>
          </span>
        </div>

        {/* Compact Packaging Photo + Essential Medicine Title & Brand */}
        <div className="flex items-center gap-3.5 mb-3">
          <div className="w-24 h-24 rounded-2xl border-2 border-gray-200 bg-[#F9FAF7] shrink-0 flex flex-col items-center justify-between p-1.5 overflow-hidden">
            <img
              src={medicineImg}
              alt={`${brandName} - ${item.productName}`}
              loading="lazy"
              decoding="async"
              className={`w-full h-14 rounded-lg ${isCustomPhoto ? 'object-cover' : 'object-contain'}`}
            />
            <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-900 bg-emerald-100/80 px-1.5 py-0.5 rounded-md w-full justify-center truncate">
              <Camera className="w-2.5 h-2.5 shrink-0 text-emerald-800" />
              <span>{isCustomPhoto ? 'Store Photo' : 'Verified Box'}</span>
            </span>
          </div>

          <div className="flex-1 min-w-0">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-[#F4F5F2] text-[#12263F] border border-gray-300 mb-1">
              <Award className="w-3 h-3 text-emerald-800 shrink-0" />
              <span className="truncate">{brandName}</span>
            </span>

            <h3 className="font-extrabold text-base text-[#12263F] leading-snug line-clamp-2">
              {item.productName}
            </h3>

            <div className="text-xs font-bold text-gray-600 mt-1 truncate">
              {item.store.name} • <span className="text-emerald-800">{item.availableStock} left</span>
            </div>

            <div className="text-[11px] font-extrabold text-emerald-800 mt-1 flex items-center gap-1">
              <span>Tap card for full description &amp; map →</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Price + Hold CTA */}
      <div className="flex items-center justify-between gap-3 pt-3 border-t border-gray-200">
        <div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-900 tracking-tight font-mono">
              ${item.currentDiscountPrice.toFixed(2)}
            </span>
            <span className="text-xs line-through text-gray-500 font-mono">
              ${item.baseRetailPrice.toFixed(2)}
            </span>
          </div>
          <span className="inline-block mt-0.5 px-2 py-0.5 rounded text-[11px] font-black bg-emerald-100 text-emerald-900 border border-emerald-300">
            Save {discountPct}%
          </span>
        </div>

        <button
          type="button"
          disabled={isReserving || isOutOfStock || isExpired}
          aria-label={`Hold ${item.productName} for pickup`}
          onClick={(e) => {
            e.stopPropagation();
            onReserve(item.batchId);
          }}
          className={`flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl text-xs sm:text-sm font-extrabold transition-all shadow-xs min-h-[46px] active:scale-95 ${
            isOutOfStock || isExpired
              ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
              : 'bg-emerald-800 hover:bg-emerald-900 text-white'
          }`}
        >
          {isReserving ? (
            <span>Holding...</span>
          ) : isExpired ? (
            <span>Expired</span>
          ) : isOutOfStock ? (
            <span>Out of Stock</span>
          ) : (
            <>
              <span>Hold Pack</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </>
          )}
        </button>
      </div>
    </article>
  );
}
