'use client';

import React from 'react';
import { 
  Clock, 
  MapPin, 
  ArrowRight,
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';
import { ListingDealItem } from '../lib/api';

interface DealCardProps {
  item: ListingDealItem;
  onReserve: (batchId: string) => void;
  isReserving?: boolean;
  isSelected?: boolean;
  onSelect?: () => void;
}

// Simple plain-English purpose for non-tech / non-medical users
function getMedicinePurpose(name: string, ingredient: string, category: string): string {
  const lower = (name + ' ' + ingredient).toLowerCase();
  if (lower.includes('paracetamol') || lower.includes('acetaminophen')) {
    return 'For fever, headache & body aches';
  }
  if (lower.includes('amoxicillin')) {
    return 'Prescription antibiotic capsules';
  }
  if (lower.includes('ciprofloxacin') || lower.includes('eye drop')) {
    return 'Antibacterial drops for eye irritation';
  }
  if (lower.includes('hydrocortisone') || lower.includes('cream')) {
    return 'Soothing cream for rashes & skin irritation';
  }
  if (lower.includes('saline') || lower.includes('chloride')) {
    return 'Sterile saline flush for cleaning wounds';
  }
  if (category === 'CAT_A') return 'Oral medicine';
  if (category === 'CAT_B') return 'Eye & ear care';
  if (category === 'CAT_C') return 'Skin care cream';
  return 'First aid medicine';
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
      ? `${Math.round(item.distanceMeters)}m away`
      : `${(item.distanceMeters / 1000).toFixed(1)} km away`;

  const purpose = getMedicinePurpose(item.productName, item.activeIngredient, item.categoryCode);
  const savings = Math.max(0, item.baseRetailPrice - item.currentDiscountPrice);

  return (
    <article
      onClick={onSelect}
      className={`clarity-card p-5 sm:p-6 transition-all duration-200 cursor-pointer ${
        isSelected
          ? 'border-2 border-emerald-800 shadow-lg ring-2 ring-emerald-100 bg-white'
          : 'hover:border-emerald-700 bg-white'
      }`}
    >
      {/* Top Header: Simple Status Badges */}
      <div className="flex items-center justify-between gap-2 mb-3">
        {/* Simple Expiry Badge */}
        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
          item.daysToExpiry <= 14 
            ? 'bg-red-100 text-red-900 border border-red-300' 
            : item.daysToExpiry <= 30
            ? 'bg-amber-100 text-amber-900 border border-amber-300'
            : 'bg-emerald-50 text-emerald-900 border border-emerald-200'
        }`}>
          <Clock className="w-3.5 h-3.5" />
          <span>Expires in {item.daysToExpiry} days</span>
        </span>

        {/* Verified Pharmacy Badge */}
        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800">
          <ShieldCheck className="w-4 h-4 text-emerald-700" />
          <span>Verified Pharmacy</span>
        </span>
      </div>

      {/* Main Medicine Name */}
      <div className="mb-2">
        <h3 className="font-extrabold text-lg sm:text-xl text-[#12263F] leading-snug">
          {item.productName}
        </h3>
        {/* Plain English Purpose Subtitle */}
        <p className="text-sm font-semibold text-emerald-900 mt-1 flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{purpose}</span>
        </p>
      </div>

      {/* Pharmacy Location in Plain English */}
      <div className="flex items-center gap-1.5 text-sm text-gray-700 my-3 py-2 px-3 bg-[#F4F5F2] rounded-xl font-medium">
        <MapPin className="w-4 h-4 text-emerald-800 shrink-0" />
        <span className="font-bold text-[#12263F] truncate">{item.store.name}</span>
        <span className="text-gray-400">•</span>
        <span className="font-bold text-emerald-800 shrink-0">{distanceFormatted}</span>
      </div>

      {/* Pricing & Big Action Button */}
      <div className="flex items-end justify-between gap-3 pt-2 border-t border-gray-200">
        <div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-emerald-900 tracking-tight font-mono">
              ${item.currentDiscountPrice.toFixed(2)}
            </span>
            <span className="text-sm line-through text-gray-500 font-mono">
              ${item.baseRetailPrice.toFixed(2)}
            </span>
          </div>
          <div className="inline-block mt-1">
            <span className="px-2.5 py-0.5 rounded-md text-xs font-black bg-emerald-100 text-emerald-900 border border-emerald-300">
              Save ${savings.toFixed(2)}
            </span>
          </div>
        </div>

        {/* Oversized High-Contrast Tap Button (52px height) */}
        <button
          disabled={isReserving || item.availableStock === 0}
          onClick={(e) => {
            e.stopPropagation();
            onReserve(item.batchId);
          }}
          className={`flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl text-sm font-extrabold transition-all shadow-sm min-h-[52px] active:scale-95 ${
            item.availableStock === 0
              ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
              : 'bg-emerald-800 hover:bg-emerald-900 text-white shadow-emerald-900/10'
          }`}
        >
          {isReserving ? (
            <span>Holding...</span>
          ) : (
            <>
              <span>Hold for Pickup</span>
              <ArrowRight className="w-4 h-4 stroke-[3]" />
            </>
          )}
        </button>
      </div>
    </article>
  );
}
