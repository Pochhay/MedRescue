'use client';

import React from 'react';
import {
  Clock,
  MapPin,
  ArrowRight,
  Loader2,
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
        ? `${Math.round(item.distanceMeters)} m`
        : `${(item.distanceMeters / 1000).toFixed(1)} km`
      : 'Nearby';

  const brandName = item.brandName || getDefaultBrandName(item.productName);
  const savings = Math.max(0, item.baseRetailPrice - item.currentDiscountPrice);
  const discountPct = Math.round((item.discountRate || savings / item.baseRetailPrice) * 100);
  const isExpired = item.daysToExpiry <= 0;
  const isOutOfStock = item.availableStock === 0;
  const medicineImg = item.imageUrl || getMedicineImage(item.productName, item.categoryCode);
  const isCustomPhoto = Boolean(item.imageUrl && !item.imageUrl.startsWith('/images/medicines/'));

  const expiryTone =
    isExpired || item.daysToExpiry <= 14
      ? 'bg-red-50 text-[#991B1B] border-red-200'
      : item.daysToExpiry <= 30
      ? 'bg-amber-50 text-[#92400E] border-amber-200'
      : 'bg-[#F2F5F2] text-[#3B4D61] border-[#E1E7E3]';

  return (
    <article
      className={`med-card p-4 sm:p-5 flex flex-col justify-between gap-4 ${
        isSelected ? 'ring-2 ring-[#0B5D3B]/30 border-[#0B5D3B]' : ''
      }`}
    >
      {/* Top Meta Row: Distance + Pharmacy + Expiry */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#3B4D61] min-w-0">
            <MapPin className="w-3.5 h-3.5 text-[#0B5D3B] shrink-0" />
            <span className="font-mono tabular-nums text-[#0B5D3B] shrink-0">{distanceFormatted}</span>
            <span className="text-[#CBD5CE]" aria-hidden="true">·</span>
            <span className="truncate">{item.store.name}</span>
          </div>

          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border shrink-0 font-mono tabular-nums ${expiryTone}`}
          >
            <Clock className="w-3 h-3 shrink-0" />
            <span>{isExpired ? 'Expired' : `${item.daysToExpiry}d left`}</span>
          </span>
        </div>

        {/* Media + Title & Brand (Stretched accessible card trigger — zero nested buttons) */}
        <div className="flex items-start gap-3.5">
          <div className="w-20 h-20 rounded-xl bg-[#F6F8F6] border border-[#E9EEEB] shrink-0 flex items-center justify-center p-2 overflow-hidden">
            <img
              src={medicineImg}
              alt=""
              loading="lazy"
              decoding="async"
              className={`w-full h-full rounded-lg ${isCustomPhoto ? 'object-cover' : 'object-contain'}`}
            />
          </div>

          <div className="flex-1 min-w-0">
            <div className="text-[11px] font-semibold tracking-wide uppercase text-[#5A6B7C] truncate">
              {brandName}
            </div>

            <h3 className="mt-0.5 text-[15px] sm:text-base font-bold text-[#0F2438] leading-snug line-clamp-2">
              <button
                type="button"
                onClick={onSelect}
                className="card-trigger text-left hover:text-[#0B5D3B] transition-colors"
                aria-label={`Inspect details and pharmacy map for ${item.productName}`}
              >
                {item.productName}
              </button>
            </h3>

            <div className="mt-1.5 flex items-center gap-2 text-xs text-[#5A6B7C] font-medium">
              <span>{item.dosageForm}</span>
              <span className="text-[#CBD5CE]" aria-hidden="true">·</span>
              <span className={item.availableStock <= 3 ? 'text-[#92400E] font-semibold' : 'text-[#0B5D3B] font-semibold'}>
                {item.availableStock} left
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer: Pricing + Independent Hold Action */}
      <footer className="flex items-center justify-between gap-3 pt-3.5 border-t border-[#EDF1EE]">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="text-xl sm:text-2xl font-extrabold text-[#0F2438] tracking-tight font-mono tabular-nums">
              ${item.currentDiscountPrice.toFixed(2)}
            </span>
            <span className="text-xs line-through text-[#5A6B7C] font-mono tabular-nums">
              ${item.baseRetailPrice.toFixed(2)}
            </span>
          </div>
          <span className="inline-block mt-0.5 text-xs font-semibold text-[#0B5D3B]">
            Save {discountPct}% · Pay at counter
          </span>
        </div>

        <button
          type="button"
          disabled={isReserving || isOutOfStock || isExpired}
          aria-label={`Hold 1 pack of ${item.productName} for pickup`}
          onClick={() => onReserve(item.batchId)}
          className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all min-h-[44px] shrink-0 active:scale-[0.98] ${
            isOutOfStock || isExpired
              ? 'bg-[#EEF2EE] text-[#5A6B7C] cursor-not-allowed'
              : 'bg-[#0B5D3B] hover:bg-[#08482D] text-white shadow-xs'
          }`}
        >
          {isReserving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Holding...</span>
            </>
          ) : isExpired ? (
            <span>Expired</span>
          ) : isOutOfStock ? (
            <span>Out of Stock</span>
          ) : (
            <>
              <span>Hold Pack</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </footer>
    </article>
  );
}
