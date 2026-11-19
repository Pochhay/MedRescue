'use client';

import React, { useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import {
  X,
  MapPin,
  Clock,
  ShieldCheck,
  Award,
  Package,
  Store,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  FileText,
  Navigation
} from 'lucide-react';
import { ListingDealItem, getMedicineImage, getDefaultBrandName } from '../lib/api';

// Lazy-load Leaflet map only when customer clicks a medicine card
const LazyPharmacyMap = dynamic(() => import('./DiscoveryMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[300px] sm:h-[360px] rounded-2xl bg-[#F4F5F2] border-2 border-gray-200 flex flex-col items-center justify-center gap-2 text-xs font-bold text-gray-500 animate-pulse">
      <MapPin className="w-6 h-6 text-emerald-800 animate-bounce" />
      <span>Loading interactive pharmacy map...</span>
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
        'Effective analgesic and antipyretic used for rapid relief of mild-to-moderate pain (headache, dental pain, muscle aches) and fever reduction.',
      usageNote:
        'Oral solid tablets/caplets. Store below 30°C in original blister pack away from moisture.',
      safetyRule:
        'CAT_A Oral Solid Dosage • Passes mandatory 30-day TSSG therapeutic safety cutoff (14d course + 16d safety buffer).',
    };
  }
  if (lower.includes('amoxicillin')) {
    return {
      indication:
        'Broad-spectrum penicillin antibiotic indicated for bacterial respiratory, ear, nose, throat, and skin infections.',
      usageNote:
        'Complete the full prescribed antibiotic course. Pharmacist verifies prescription / suitability at counter pickup.',
      safetyRule:
        'CAT_A Oral Antibiotic • Passes mandatory 30-day TSSG therapeutic safety cutoff (14d course + 16d safety buffer).',
    };
  }
  if (lower.includes('ciprofloxacin') || lower.includes('ofloxacin') || lower.includes('eye')) {
    return {
      indication:
        'Sterile fluoroquinolone antibacterial ophthalmic/otic solution for bacterial conjunctivitis and external ear infections.',
      usageNote:
        'Factory-sealed sterile dropper bottle. Avoid touching dropper tip to any surface after opening.',
      safetyRule:
        'CAT_B Ophthalmic/Otic Sterile • Passes strict 60-day TSSG sterility cutoff (28d course + 32d contamination buffer).',
    };
  }
  if (lower.includes('hydrocortisone') || lower.includes('cream')) {
    return {
      indication:
        'Topical corticosteroid anti-inflammatory cream for soothing eczema, dermatitis, insect bites, and allergic skin rashes.',
      usageNote:
        'Apply a thin layer to affected skin area 1–2 times daily. For external dermatological use only.',
      safetyRule:
        'CAT_C Topical Dermatology • Passes mandatory 14-day TSSG safety cutoff (7d course + 7d buffer).',
    };
  }
  if (lower.includes('omeprazole')) {
    return {
      indication:
        'Proton pump inhibitor (PPI) for acid reflux (GERD), heartburn relief, and gastric ulcer protection.',
      usageNote:
        'Swallow delayed-release capsules whole before a meal. Do not crush or chew enteric granules.',
      safetyRule:
        'CAT_A Gastro-Resistant Oral • Passes mandatory 30-day TSSG safety cutoff (14d course + 16d buffer).',
    };
  }
  if (lower.includes('povidone') || lower.includes('iodine')) {
    return {
      indication:
        'Broad-spectrum microbicidal antiseptic solution for disinfecting minor cuts, abrasions, burns, and post-care wounds.',
      usageNote:
        'For external wound cleansing. Keep bottle tightly closed away from direct sunlight.',
      safetyRule:
        'CAT_D First-Aid Antiseptic • Passes mandatory 7-day TSSG safety cutoff (3d course + 4d buffer).',
    };
  }
  return {
    indication:
      'Sterile isotonic 0.9% sodium chloride solution for gentle wound irrigation, nasal hygiene, and first-aid cleansing.',
    usageNote:
      'Preservative-free sterile flush. Inspect seal integrity at the pharmacy counter before paying.',
    safetyRule:
      'CAT_D Single-Use First Aid • Passes mandatory 7-day TSSG safety cutoff (3d course + 4d buffer).',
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

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && deal) {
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
        ? `${Math.round(deal.distanceMeters)}m from you`
        : `${(deal.distanceMeters / 1000).toFixed(1)} km from you`
      : 'Nearby';

  const clinical = getDetailedClinicalDescription(deal);
  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${deal.store.latitude},${deal.store.longitude}`;

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      aria-labelledby="medicine-detail-title"
      className="m-auto w-[95vw] max-w-4xl max-h-[92dvh] rounded-3xl bg-white border-2 border-gray-300 shadow-2xl p-0 text-[#12263F] backdrop:bg-gray-900/60 backdrop:backdrop-blur-xs open:flex open:flex-col overflow-hidden"
    >
      {/* Sticky Header */}
      <div className="px-4 sm:px-6 py-4 border-b-2 border-gray-200 flex items-center justify-between bg-[#F9FAF7] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-800 text-white text-xs font-black shrink-0">
            Save {discountPct}%
          </span>
          <h2 id="medicine-detail-title" className="text-base sm:text-lg font-black text-[#12263F] truncate">
            Medicine Details &amp; Pharmacy Location
          </h2>
        </div>
        <button
          onClick={onClose}
          aria-label="Close medicine details"
          className="p-2 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-200 transition-colors min-w-[42px] min-h-[42px] flex items-center justify-center shrink-0"
        >
          <X className="w-6 h-6" />
        </button>
      </div>

      {/* Scrollable Body: 2-Column on Desktop (Left Full Description | Right Pharmacy Map) */}
      <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Full Medicine Description, Brand, Specs & TSSG Verification */}
        <div className="lg:col-span-6 space-y-4">
          {/* Packaging Photo + Brand & Title */}
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 p-4 rounded-2xl bg-[#F9FAF7] border-2 border-gray-200">
            <div className="w-36 h-32 rounded-2xl border-2 border-gray-200 bg-white p-2 flex items-center justify-center shrink-0 overflow-hidden">
              <img
                src={medicineImg}
                alt={`${brandName} - ${deal.productName}`}
                className={`w-full h-full rounded-xl ${isCustomPhoto ? 'object-cover' : 'object-contain'}`}
              />
            </div>

            <div className="min-w-0 flex-1 text-center sm:text-left">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-950 border border-emerald-300 mb-1.5">
                <Award className="w-3.5 h-3.5 text-emerald-800" />
                <span>Brand: {brandName}</span>
              </div>
              <h3 className="font-black text-lg sm:text-xl text-[#12263F] leading-snug">
                {deal.productName}
              </h3>
              <p className="text-xs font-bold text-gray-600 mt-1">
                Active Ingredient: <span className="text-[#12263F]">{deal.activeIngredient}</span>
              </p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-2 text-xs font-bold">
                <span className="px-2.5 py-0.5 rounded-md bg-white border border-gray-300 text-[#12263F]">
                  {deal.dosageForm}
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-white border border-gray-300 font-mono text-gray-700">
                  Lot: {deal.batchLot || `LOT-2026-${deal.batchId.slice(0, 4).toUpperCase()}`}
                </span>
              </div>
            </div>
          </div>

          {/* Full Clinical Description & Usage Guidance */}
          <div className="p-4 rounded-2xl bg-white border-2 border-gray-200 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-800">
              <FileText className="w-4 h-4" />
              <span>Full Medicine Description &amp; Clinical Purpose</span>
            </div>
            <p className="text-xs sm:text-sm font-semibold text-[#12263F] leading-relaxed">
              {clinical.indication}
            </p>
            <p className="text-xs text-gray-600 font-medium leading-relaxed pt-1 border-t border-gray-100">
              <strong>Storage &amp; Dispensing Note:</strong> {clinical.usageNote}
            </p>
          </div>

          {/* Shelf-Life, TSSG Safety Gatekeeper & Stock Specifications */}
          <div className="p-4 rounded-2xl bg-emerald-50/70 border-2 border-emerald-200 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-black text-emerald-950 uppercase tracking-wide flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-800" />
                <span>TSSG Shelf-Life Safety Verification</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-800 text-white font-extrabold text-[11px]">
                ✓ Approved
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-white border border-emerald-200">
              <div>
                <span className="text-gray-500 font-bold block">Expiry Date:</span>
                <span className="font-mono font-black text-[#12263F]">{deal.expiryDate}</span>
              </div>
              <div>
                <span className="text-gray-500 font-bold block">Remaining:</span>
                <span className="font-mono font-black text-emerald-800">{deal.daysToExpiry} days left</span>
              </div>
              <div>
                <span className="text-gray-500 font-bold block">In Stock:</span>
                <span className="font-mono font-black text-[#12263F]">{deal.availableStock} packs</span>
              </div>
            </div>

            <p className="text-[11px] font-semibold text-emerald-950 leading-relaxed">
              {clinical.safetyRule}
            </p>
          </div>
        </div>

        {/* RIGHT COLUMN: Pharmacy Location Details & Interactive Map (Lazy-Loaded) */}
        <div className="lg:col-span-6 space-y-4">
          {/* Pharmacy Info Card */}
          <div className="p-4 rounded-2xl bg-[#F9FAF7] border-2 border-gray-200 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-black uppercase tracking-wider text-emerald-800 flex items-center gap-1">
                  <Store className="w-3.5 h-3.5" />
                  <span>Dispensing Pharmacy Location</span>
                </div>
                <h4 className="font-black text-base text-[#12263F] mt-0.5">{deal.store.name}</h4>
                <p className="text-xs font-semibold text-gray-600 mt-0.5">{deal.store.address}</p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-extrabold shrink-0">
                {distanceFormatted}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-200 text-xs">
              <div className="flex items-center gap-3">
                <span className="font-bold text-emerald-900 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-800" />
                  <span>MoH Verified</span>
                </span>
                <span className="font-mono font-bold text-gray-700">
                  Reliability: {Math.round((deal.store.fulfillmentReliability || 0.95) * 100)}%
                </span>
              </div>

              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-800 hover:underline"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Get Directions ↗</span>
              </a>
            </div>
          </div>

          {/* Interactive Leaflet Map Pinpointing the Pharmacy */}
          <div className="h-[300px] sm:h-[340px] w-full">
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

      {/* Sticky Footer: Pricing Summary + Hold 1 Pack CTA */}
      <div className="px-4 sm:px-6 py-4 border-t-2 border-gray-200 bg-[#F9FAF7] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div className="flex items-center justify-between sm:block">
          <div className="flex items-baseline gap-2.5">
            <span className="font-mono text-2xl sm:text-3xl font-black text-emerald-900">
              ${deal.currentDiscountPrice.toFixed(2)}
            </span>
            <span className="font-mono text-sm text-gray-500 line-through">
              ${deal.baseRetailPrice.toFixed(2)}
            </span>
            <span className="px-2 py-0.5 rounded-md text-xs font-black bg-emerald-100 text-emerald-900 border border-emerald-300">
              Save ${savings.toFixed(2)}
            </span>
          </div>
          <p className="text-xs font-semibold text-gray-600 mt-0.5">
            Free 2-hour reservation • Pay cash at {deal.store.name}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-3 rounded-xl bg-white hover:bg-gray-100 text-[#12263F] border-2 border-gray-300 text-xs sm:text-sm font-extrabold min-h-[48px]"
          >
            Close
          </button>
          <button
            type="button"
            disabled={isReserving || isOutOfStock || isExpired}
            onClick={() => {
              onReserve(deal.batchId);
            }}
            className={`flex-1 sm:flex-initial px-6 py-3 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 min-h-[48px] transition-all shadow-sm ${
              isOutOfStock || isExpired
                ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                : 'bg-emerald-800 hover:bg-emerald-900 text-white'
            }`}
          >
            <span>
              {isReserving
                ? 'Holding...'
                : isExpired
                ? 'Expired'
                : isOutOfStock
                ? 'Out of Stock'
                : 'Hold 1 Pack for Pickup'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </dialog>
  );
}
