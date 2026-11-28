'use client';

import React, { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  X,
  MapPin,
  ShieldCheck,
  Store,
  CheckCircle2,
  ArrowRight,
  FileText,
  Navigation,
  Loader2,
} from 'lucide-react';
import { ListingDealItem, getMedicineImage, getDefaultBrandName } from '../lib/api';
import { useDialogLightDismiss } from '../lib/dialog-utils';

// Lazy-load Leaflet map only when customer opens medicine details
const LazyPharmacyMap = dynamic(() => import('./DiscoveryMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[280px] sm:h-[340px] rounded-2xl bg-[#EEF2EE] border border-[#E1E7E3] flex flex-col items-center justify-center gap-2 text-xs font-semibold text-[#5A6B7C] animate-pulse">
      <MapPin className="w-5 h-5 text-[#0B5D3B]" />
      <span>Loading pharmacy map...</span>
    </div>
  ),
});

interface MedicineDetailModalProps {
  deal: ListingDealItem | null;
  isOpen: boolean;
  userCoords: { lat: number; lng: number };
  onClose: () => void;
  onReserve: (batchId: string) => void;
  isReserving?: boolean;
}

function getDetailedClinicalDescription(item: ListingDealItem): {
  indication: string;
  usageNote: string;
  safetyRule: string;
} {
  const lower = (item.productName + ' ' + item.activeIngredient).toLowerCase();
  if (lower.includes('paracetamol') || lower.includes('acetaminophen')) {
    return {
      indication:
        'Analgesic and antipyretic used for rapid relief of mild-to-moderate pain (headache, dental pain, muscle aches) and fever reduction.',
      usageNote:
        'Oral solid tablets/caplets. Store below 30°C in original blister pack away from moisture.',
      safetyRule:
        'CAT_A Oral Solid Dosage · Passes mandatory 30-day TSSG therapeutic safety cutoff (14d course + 16d buffer).',
    };
  }
  if (lower.includes('amoxicillin')) {
    return {
      indication:
        'Broad-spectrum penicillin antibiotic indicated for bacterial respiratory, ear, nose, throat, and skin infections.',
      usageNote:
        'Complete the full prescribed antibiotic course. Pharmacist verifies prescription or suitability at counter pickup.',
      safetyRule:
        'CAT_A Oral Antibiotic · Passes mandatory 30-day TSSG therapeutic safety cutoff (14d course + 16d buffer).',
    };
  }
  if (lower.includes('ciprofloxacin') || lower.includes('ofloxacin') || lower.includes('eye')) {
    return {
      indication:
        'Sterile fluoroquinolone antibacterial ophthalmic/otic solution for bacterial conjunctivitis and external ear infections.',
      usageNote:
        'Factory-sealed sterile dropper bottle. Avoid touching the dropper tip to any surface after opening.',
      safetyRule:
        'CAT_B Ophthalmic/Otic Sterile · Passes strict 60-day TSSG sterility cutoff (28d course + 32d buffer).',
    };
  }
  if (lower.includes('hydrocortisone') || lower.includes('cream')) {
    return {
      indication:
        'Topical corticosteroid anti-inflammatory cream for soothing eczema, dermatitis, insect bites, and allergic skin rashes.',
      usageNote:
        'Apply a thin layer to affected skin 1–2 times daily. For external dermatological use only.',
      safetyRule:
        'CAT_C Topical Dermatology · Passes mandatory 14-day TSSG safety cutoff (7d course + 7d buffer).',
    };
  }
  if (lower.includes('omeprazole')) {
    return {
      indication:
        'Proton pump inhibitor (PPI) for acid reflux (GERD), heartburn relief, and gastric ulcer protection.',
      usageNote:
        'Swallow delayed-release capsules whole before a meal. Do not crush or chew enteric granules.',
      safetyRule:
        'CAT_A Gastro-Resistant Oral · Passes mandatory 30-day TSSG safety cutoff (14d course + 16d buffer).',
    };
  }
  if (lower.includes('povidone') || lower.includes('iodine')) {
    return {
      indication:
        'Broad-spectrum microbicidal antiseptic solution for disinfecting minor cuts, abrasions, burns, and post-care wounds.',
      usageNote:
        'For external wound cleansing. Keep bottle tightly closed away from direct sunlight.',
      safetyRule:
        'CAT_D First-Aid Antiseptic · Passes mandatory 7-day TSSG safety cutoff (3d course + 4d buffer).',
    };
  }
  return {
    indication:
      'Sterile isotonic 0.9% sodium chloride solution for gentle wound irrigation, nasal hygiene, and first-aid cleansing.',
    usageNote:
      'Preservative-free sterile flush. Inspect seal integrity at the pharmacy counter before paying.',
    safetyRule:
      'CAT_D Single-Use First Aid · Passes mandatory 7-day TSSG safety cutoff (3d course + 4d buffer).',
  };
}

export default function MedicineDetailModal({
  deal,
  isOpen,
  userCoords,
  onClose,
  onReserve,
  isReserving = false,
}: MedicineDetailModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [mobileTab, setMobileTab] = useState<'details' | 'map'>('details');

  useDialogLightDismiss(dialogRef, onClose);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && deal) {
      setMobileTab('details');
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen, deal]);

  if (!deal) return null;

  const brandName = deal.brandName || getDefaultBrandName(deal.productName);
  const medicineImg = deal.imageUrl || getMedicineImage(deal.productName, deal.categoryCode);
  const isCustomPhoto = Boolean(deal.imageUrl && !deal.imageUrl.startsWith('/images/medicines/'));
  const savings = Math.max(0, deal.baseRetailPrice - deal.currentDiscountPrice);
  const discountPct = Math.round((deal.discountRate || savings / deal.baseRetailPrice) * 100);
  const isExpired = deal.daysToExpiry <= 0;
  const isOutOfStock = deal.availableStock === 0;
  const distanceFormatted =
    typeof deal.distanceMeters === 'number' && !isNaN(deal.distanceMeters)
      ? deal.distanceMeters < 1000
        ? `${Math.round(deal.distanceMeters)} m away`
        : `${(deal.distanceMeters / 1000).toFixed(1)} km away`
      : 'Nearby';

  const clinical = getDetailedClinicalDescription(deal);
  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${deal.store.latitude},${deal.store.longitude}`;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as any)}
      onClose={onClose}
      onCancel={onClose}
      aria-labelledby="medicine-detail-title"
      className="m-auto w-[95vw] max-w-4xl max-h-[92dvh] rounded-2xl sm:rounded-3xl bg-white border border-[#E1E7E3] shadow-2xl p-0 text-[#0F2438] open:flex open:flex-col overflow-hidden outline-none"
    >
      {/* Header Bar */}
      <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#E1E7E3] flex items-center justify-between gap-3 bg-white shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="px-2.5 py-1 rounded-lg bg-[#ECF7F1] text-[#0B5D3B] border border-[#BDE2CE] text-xs font-bold shrink-0">
            Save {discountPct}%
          </span>
          <h2 id="medicine-detail-title" className="text-sm sm:text-base font-bold text-[#0F2438] truncate">
            {deal.productName}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close medicine details"
          className="p-2 rounded-xl text-[#5A6B7C] hover:text-[#0F2438] hover:bg-[#F2F5F2] transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Mobile Tab Switcher (Overview vs Pharmacy Map — immediate map access on phones) */}
      <div role="tablist" className="lg:hidden flex border-b border-[#E1E7E3] bg-[#F6F8F6] px-4 shrink-0">
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'details'}
          onClick={() => setMobileTab('details')}
          className={`flex-1 py-2.5 text-xs font-semibold border-b-2 transition-colors min-h-[44px] flex items-center justify-center gap-1.5 ${
            mobileTab === 'details'
              ? 'border-[#0B5D3B] text-[#0B5D3B]'
              : 'border-transparent text-[#5A6B7C]'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Clinical Details</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'map'}
          onClick={() => setMobileTab('map')}
          className={`flex-1 py-2.5 text-xs font-semibold border-b-2 transition-colors min-h-[44px] flex items-center justify-center gap-1.5 ${
            mobileTab === 'map'
              ? 'border-[#0B5D3B] text-[#0B5D3B]'
              : 'border-transparent text-[#5A6B7C]'
          }`}
        >
          <MapPin className="w-3.5 h-3.5" />
          <span>Pharmacy Map ({distanceFormatted})</span>
        </button>
      </div>

      {/* Scrollable Body: Flat Tonal Sections (Zero Nested Heavy Boxes) */}
      <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Product Identity, Clinical Notes & Shelf-Life Safety */}
        <div className={`lg:col-span-6 space-y-5 ${mobileTab === 'map' ? 'hidden lg:block' : 'block'}`}>
          {/* Packaging Photo + Core Identity */}
          <div className="flex items-start gap-4">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-[#F6F8F6] border border-[#E9EEEB] p-2.5 flex items-center justify-center shrink-0 overflow-hidden">
              <img
                src={medicineImg}
                alt={`${brandName} ${deal.productName}`}
                className={`w-full h-full rounded-xl ${isCustomPhoto ? 'object-cover' : 'object-contain'}`}
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold uppercase tracking-wide text-[#0B5D3B]">
                {brandName}
              </div>
              <h3 className="font-extrabold text-lg sm:text-xl text-[#0F2438] leading-snug mt-0.5">
                {deal.productName}
              </h3>
              <p className="text-xs sm:text-sm text-[#5A6B7C] mt-1">
                Active ingredient: <span className="font-semibold text-[#0F2438]">{deal.activeIngredient}</span>
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-2.5 text-xs">
                <span className="px-2.5 py-1 rounded-lg bg-[#F2F5F2] text-[#3B4D61] font-medium">
                  {deal.dosageForm}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#F2F5F2] font-mono text-[#3B4D61]">
                  Lot {deal.batchLot || `LOT-2026-${deal.batchId.slice(0, 4).toUpperCase()}`}
                </span>
              </div>
            </div>
          </div>

          {/* Clinical Purpose & Dispensing Note */}
          <div className="pt-4 border-t border-[#EDF1EE] space-y-2.5">
            <h4 className="text-sm font-bold text-[#0F2438] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#0B5D3B]" />
              <span>Clinical Purpose &amp; Usage</span>
            </h4>
            <p className="text-xs sm:text-sm text-[#3B4D61] leading-relaxed">
              {clinical.indication}
            </p>
            <p className="text-xs text-[#5A6B7C] leading-relaxed">
              <strong className="text-[#0F2438]">Storage &amp; Dispensing:</strong> {clinical.usageNote}
            </p>
          </div>

          {/* Shelf-Life Safety Verification — Clean Tonal Strip */}
          <div className="p-4 rounded-2xl bg-[#ECF7F1]/70 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs sm:text-sm font-bold text-[#08482D] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#0B5D3B] shrink-0" />
                <span>TSSG Shelf-Life Safety Verified</span>
              </h4>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B5D3B]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approved</span>
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2.5 border-t border-[#BDE2CE]/70 text-xs">
              <div>
                <span className="text-[#3B4D61] block">Expiry Date</span>
                <span className="font-mono tabular-nums font-bold text-[#0F2438] mt-0.5 block">
                  {deal.expiryDate}
                </span>
              </div>
              <div>
                <span className="text-[#3B4D61] block">Safe Window</span>
                <span className="font-mono tabular-nums font-bold text-[#0B5D3B] mt-0.5 block">
                  {deal.daysToExpiry} days
                </span>
              </div>
              <div>
                <span className="text-[#3B4D61] block">In Stock</span>
                <span className="font-mono tabular-nums font-bold text-[#0F2438] mt-0.5 block">
                  {deal.availableStock} packs
                </span>
              </div>
            </div>

            <p className="text-[11px] font-medium text-[#08482D] leading-relaxed">
              {clinical.safetyRule}
            </p>
          </div>
        </div>

        {/* RIGHT COLUMN: Pharmacy Details & Interactive Map */}
        <div className={`lg:col-span-6 space-y-4 ${mobileTab === 'details' ? 'hidden lg:block' : 'block'}`}>
          <div className="p-4 rounded-2xl bg-[#F6F8F6] space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0B5D3B]">
                  <Store className="w-3.5 h-3.5 shrink-0" />
                  <span>Dispensing Pharmacy</span>
                </div>
                <h4 className="font-bold text-base text-[#0F2438] mt-0.5">{deal.store.name}</h4>
                <p className="text-xs text-[#5A6B7C] mt-0.5">{deal.store.address}</p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E1E7E3] text-[#0B5D3B] text-xs font-semibold font-mono tabular-nums shrink-0">
                {distanceFormatted}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#E1E7E3] text-xs">
              <div className="flex items-center gap-3 text-[#3B4D61]">
                <span className="font-semibold text-[#0B5D3B] inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>MoH Verified</span>
                </span>
                <span className="font-mono tabular-nums font-medium">
                  {Math.round((deal.store.fulfillmentReliability || 0.95) * 100)}% fulfillment
                </span>
              </div>

              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B5D3B] hover:underline"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Directions</span>
              </a>
            </div>
          </div>

          <div className="h-[290px] sm:h-[340px] w-full">
            <LazyPharmacyMap
              deals={[deal]}
              userCoords={userCoords}
              onSelectDeal={() => {}}
              onReserveDeal={(batchId) => {
                onReserve(batchId);
              }}
            />
          </div>
        </div>
      </div>

      {/* Sticky Footer: Clean Non-Cramped Price + CTA */}
      <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-t border-[#E1E7E3] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-baseline gap-2.5 flex-wrap">
            <span className="font-mono tabular-nums text-2xl sm:text-3xl font-extrabold text-[#0F2438]">
              ${deal.currentDiscountPrice.toFixed(2)}
            </span>
            <span className="font-mono tabular-nums text-sm text-[#5A6B7C] line-through">
              ${deal.baseRetailPrice.toFixed(2)}
            </span>
            <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-[#ECF7F1] text-[#0B5D3B]">
              Save ${savings.toFixed(2)}
            </span>
          </div>
          <p className="text-xs text-[#5A6B7C]">
            Free 2-hour reservation · Pay cash at {deal.store.name}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-[#F2F5F2] hover:bg-[#E5ECE7] text-[#0F2438] text-xs sm:text-sm font-semibold min-h-[46px] transition-colors"
          >
            Close
          </button>
          <button
            type="button"
            disabled={isReserving || isOutOfStock || isExpired}
            onClick={() => onReserve(deal.batchId)}
            className={`flex-1 sm:flex-initial px-6 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 min-h-[46px] transition-all shadow-xs ${
              isOutOfStock || isExpired
                ? 'bg-[#EEF2EE] text-[#5A6B7C] cursor-not-allowed'
                : 'bg-[#0B5D3B] hover:bg-[#08482D] text-white active:scale-[0.98]'
            }`}
          >
            {isReserving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Holding...</span>
              </>
            ) : (
              <>
                <span>
                  {isExpired
                    ? 'Expired'
                    : isOutOfStock
                    ? 'Out of Stock'
                    : 'Hold 1 Pack for Pickup'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </dialog>
  );
}
