'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Navbar from '../../components/Navbar';
import CustomerHoldsDrawer from '../../components/CustomerHoldsDrawer';
import ReservationModal from '../../components/ReservationModal';
import ConfirmDialog from '../../components/ConfirmDialog';
import { useToast } from '../../components/ToastProvider';
import {
  PlusCircle,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  RefreshCw,
  Clock,
  QrCode,
  XCircle,
  FlaskConical,
  Info,
  Upload,
  Search,
  ChevronDown,
  Zap,
  Check,
  X,
  ArrowRight,
  Package,
} from 'lucide-react';
import {
  api,
  getStoredUser,
  getMedicineImage,
  getDefaultBrandName,
  CustomerReservationItem,
  ReservationData,
} from '../../lib/api';

type MerchantTab = 'ingest' | 'catalog' | 'holds';

const PRODUCTS_CATALOG = [
  {
    id: 'f1a2b3c4-0001-4000-8000-000000000001',
    name: 'Paracetamol 500mg (100 Tablets)',
    defaultBrand: 'GSK Panadol',
    activeIngredient: 'Paracetamol 500mg',
    dosageForm: 'Oral Tablet',
    categoryCode: 'CAT_A' as const,
    categoryName: 'CAT_A · Oral Analgesic (14d course + 16d buffer)',
    cutoffDays: 30,
    baseRetailPrice: 3.5,
  },
  {
    id: 'f1a2b3c4-0002-4000-8000-000000000002',
    name: 'Amoxicillin 500mg (20 Capsules)',
    defaultBrand: 'Sanofi Amoxil',
    activeIngredient: 'Amoxicillin Trihydrate',
    dosageForm: 'Oral Capsule',
    categoryCode: 'CAT_A' as const,
    categoryName: 'CAT_A · Oral Antibiotic (14d course + 16d buffer)',
    cutoffDays: 30,
    baseRetailPrice: 8.0,
  },
  {
    id: 'f1a2b3c4-0003-4000-8000-000000000003',
    name: 'Omeprazole 20mg Delayed-Release (28 Caps)',
    defaultBrand: 'AstraZeneca Losec',
    activeIngredient: 'Omeprazole Magnesium',
    dosageForm: 'Gastro Capsule',
    categoryCode: 'CAT_A' as const,
    categoryName: 'CAT_A · Gastro-Resistant (14d course + 16d buffer)',
    cutoffDays: 30,
    baseRetailPrice: 6.5,
  },
  {
    id: 'f1a2b3c4-0005-4000-8000-000000000005',
    name: 'Ciprofloxacin Sterile Eye Drops (5ml)',
    defaultBrand: 'Alcon Ciloxan',
    activeIngredient: 'Ciprofloxacin HCl 0.3%',
    dosageForm: 'Sterile Drops',
    categoryCode: 'CAT_B' as const,
    categoryName: 'CAT_B · Ophthalmic Sterile (28d course + 32d buffer)',
    cutoffDays: 60,
    baseRetailPrice: 6.5,
  },
  {
    id: 'f1a2b3c4-0007-4000-8000-000000000007',
    name: 'Hydrocortisone Soothing Skin Cream 1%',
    defaultBrand: 'Pfizer Cortaid',
    activeIngredient: 'Hydrocortisone Acetate',
    dosageForm: 'Topical Cream',
    categoryCode: 'CAT_C' as const,
    categoryName: 'CAT_C · Topical Dermatology (7d course + 7d buffer)',
    cutoffDays: 14,
    baseRetailPrice: 4.2,
  },
  {
    id: 'f1a2b3c4-0009-4000-8000-000000000009',
    name: 'Povidone Iodine Antiseptic Solution 10% (30ml)',
    defaultBrand: 'Mundipharma Betadine',
    activeIngredient: 'Povidone-Iodine 10%',
    dosageForm: 'Antiseptic Liquid',
    categoryCode: 'CAT_D' as const,
    categoryName: 'CAT_D · First-Aid Single Use (3d course + 4d buffer)',
    cutoffDays: 7,
    baseRetailPrice: 2.5,
  },
];

function getDateOffsetString(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  return d.toISOString().split('T')[0];
}

export default function MerchantDashboardPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [roleChecked, setRoleChecked] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<MerchantTab>('ingest');
  const tabRefs = useRef<Record<MerchantTab, HTMLButtonElement | null>>({
    ingest: null,
    catalog: null,
    holds: null,
  });

  // Enforce strict role separation: only STORE_STAFF / PHARMACY_STAFF may access Store Portal
  useEffect(() => {
    const checkRole = () => {
      const u = getStoredUser();
      if (!u) {
        router.replace('/login');
        return;
      }
      if (u.role === 'ADMIN') {
        router.replace('/regulator');
        return;
      }
      if (u.role !== 'STORE_STAFF' && u.role !== 'PHARMACY_STAFF') {
        router.replace('/');
        return;
      }
      setRoleChecked(true);
    };
    checkRole();
    window.addEventListener('medrescue-auth-change', checkRole);
    return () => window.removeEventListener('medrescue-auth-change', checkRole);
  }, [router]);

  // Ingestion form state
  const [productsCatalog, setProductsCatalog] = useState(PRODUCTS_CATALOG);
  const [selectedProductId, setSelectedProductId] = useState<string>(PRODUCTS_CATALOG[0].id);
  const [brandName, setBrandName] = useState<string>(PRODUCTS_CATALOG[0].defaultBrand);
  const [customImageUrl, setCustomImageUrl] = useState<string>('');
  const [batchLot, setBatchLot] = useState<string>('LOT-2026-PP108');
  const [expiryDate, setExpiryDate] = useState<string>(() => getDateOffsetString(45));
  const [stockCount, setStockCount] = useState<number>(10);
  const [unitCost, setUnitCost] = useState<number>(1.2);

  // Submission & feedback
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [ingestSuccess, setIngestSuccess] = useState<any | null>(null);
  const [ingestError, setIngestError] = useState<string | null>(null);

  // Inventory batches, active holds, & catalog search
  const [batches, setBatches] = useState<any[]>([]);
  const [holds, setHolds] = useState<CustomerReservationItem[]>([]);
  const [loadingBatches, setLoadingBatches] = useState<boolean>(false);
  const [catalogSearch, setCatalogSearch] = useState<string>('');

  // Destructive confirmation dialog state
  const [confirmState, setConfirmState] = useState<{
    type: 'remove-batch' | 'void-hold';
    id: string;
    label: string;
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState<boolean>(false);

  // Holds drawer & modal for navbar consistency
  const [isHoldsDrawerOpen, setIsHoldsDrawerOpen] = useState(false);
  const [activeReservation, setActiveReservation] = useState<ReservationData | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const activeProduct = useMemo(
    () => productsCatalog.find((p) => p.id === selectedProductId) || productsCatalog[0],
    [productsCatalog, selectedProductId]
  );

  // Live TSSG & Dynamic Pricing calculations
  const preview = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const exp = new Date(expiryDate);
    exp.setHours(0, 0, 0, 0);

    const diffMs = exp.getTime() - today.getTime();
    const remainingDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    const cutoff = activeProduct.cutoffDays;
    const isApproved = remainingDays > cutoff;

    const dMin = 0.2;
    const dMax = 0.75;
    const windowDays = 90;
    const gamma = 1.8;

    let discountRate = dMin;
    if (remainingDays <= cutoff) {
      discountRate = dMax;
    } else if (remainingDays < windowDays) {
      const clampedDeltaT = Math.min(windowDays, Math.max(cutoff, remainingDays));
      const normalizedTime = (clampedDeltaT - cutoff) / (windowDays - cutoff);
      discountRate = dMin + (dMax - dMin) * Math.pow(1 - normalizedTime, gamma);
    }

    const calculatedPrice = Number((activeProduct.baseRetailPrice * (1 - discountRate)).toFixed(2));
    const estimatedMargin = Number((calculatedPrice - unitCost).toFixed(2));

    const effectiveTop = Math.max(windowDays, cutoff + 5);
    const sampleDays = Array.from({ length: 6 }, (_, i) =>
      Math.round(effectiveTop - ((effectiveTop - cutoff) * i) / 5)
    );
    const curvePoints = sampleDays.map((day) => {
      if (day <= cutoff) return { day, disc: 75 };
      const clamped = Math.min(windowDays, Math.max(cutoff, day));
      const norm = (clamped - cutoff) / Math.max(1, windowDays - cutoff);
      const rate = dMin + (dMax - dMin) * Math.pow(1 - norm, gamma);
      return { day, disc: Math.round(rate * 100) };
    });

    const clampedDays = Math.min(effectiveTop, Math.max(cutoff, remainingDays));
    let activeBucketIdx = curvePoints.length - 1;
    let bestDiff = Infinity;
    curvePoints.forEach((pt, idx) => {
      const diff = Math.abs(clampedDays - pt.day);
      if (diff < bestDiff) {
        bestDiff = diff;
        activeBucketIdx = idx;
      }
    });

    return {
      remainingDays,
      cutoff,
      isApproved,
      discountRate,
      calculatedPrice,
      estimatedMargin,
      curvePoints,
      activeBucketIdx,
    };
  }, [expiryDate, activeProduct, unitCost]);

  const loadStoreData = async () => {
    setLoadingBatches(true);
    try {
      const [batchRes, holdsList] = await Promise.all([
        api.getBatches(),
        api.getMyReservations(),
      ]);
      setBatches(batchRes.batches || []);
      setHolds(holdsList || []);
    } catch (err) {
      console.error('Failed to load store data:', err);
    } finally {
      setLoadingBatches(false);
    }
  };

  useEffect(() => {
    if (!roleChecked) return;
    loadStoreData();
    api
      .getInventoryProducts()
      .then((dbProducts) => {
        if (dbProducts.length > 0) {
          setProductsCatalog(dbProducts);
          setSelectedProductId(dbProducts[0].id);
          setBrandName(dbProducts[0].defaultBrand);
        }
      })
      .catch(() => {});
    window.addEventListener('medrescue-inventory-change', loadStoreData);
    window.addEventListener('medrescue-holds-change', loadStoreData);
    return () => {
      window.removeEventListener('medrescue-inventory-change', loadStoreData);
      window.removeEventListener('medrescue-holds-change', loadStoreData);
    };
  }, [roleChecked]);

  const selectTab = (tab: MerchantTab) => {
    setActiveTab(tab);
    const el = tabRefs.current[tab];
    el?.scrollIntoView({ block: 'nearest', inline: 'center' });
  };

  const handleTabKeyDown = (e: React.KeyboardEvent, current: MerchantTab) => {
    const order: MerchantTab[] = ['ingest', 'catalog', 'holds'];
    const idx = order.indexOf(current);
    let nextIdx = idx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % order.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + order.length) % order.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = order.length - 1;
    else return;

    e.preventDefault();
    const nextTab = order[nextIdx];
    selectTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  };

  const applyScenarioPreset = (daysOffset: number) => {
    setIngestSuccess(null);
    setIngestError(null);
    setExpiryDate(getDateOffsetString(daysOffset));
  };

  const handleFormPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type)) {
      const msg = 'Invalid image format. Please upload a PNG, JPEG, or WebP photo.';
      setIngestError(msg);
      showToast(msg, 'error');
      e.target.value = '';
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      const msg = 'Image file is too large (maximum 2MB allowed).';
      setIngestError(msg);
      showToast(msg, 'error');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomImageUrl(reader.result);
        setIngestError(null);
        showToast('Medicine box photo attached.', 'success');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setIngestSuccess(null);
    setIngestError(null);

    if (!preview.isApproved) {
      const msg = `TSSG Gatekeeper Blocked: Batch has ${preview.remainingDays}d remaining, violating the ${preview.cutoff}-day minimum safety threshold for ${activeProduct.categoryCode}.`;
      setIngestError(msg);
      showToast('Batch blocked by TSSG therapeutic safety cutoff.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.ingestBatch({
        productId: selectedProductId,
        productName: activeProduct.name,
        brandName: brandName.trim() || activeProduct.defaultBrand,
        imageUrl: customImageUrl.trim() || undefined,
        activeIngredient: activeProduct.activeIngredient,
        categoryCode: activeProduct.categoryCode,
        dosageForm: activeProduct.dosageForm,
        baseRetailPrice: activeProduct.baseRetailPrice,
        cutoffDays: activeProduct.cutoffDays,
        batchLot,
        expiryDate,
        stockCount,
        unitCost,
      });

      setIngestSuccess(res);
      await loadStoreData();
      setBatchLot(`LOT-2026-PP${Math.floor(Math.random() * 899 + 100)}`);
      setCustomImageUrl('');
      showToast(
        `Published ${res.productName || activeProduct.name} at $${res.currentDiscountPrice?.toFixed(2)}.`,
        'success'
      );
    } catch (err: any) {
      const msg = err.message || 'Batch ingestion failed';
      setIngestError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const executeConfirmedAction = async () => {
    if (!confirmState) return;
    setConfirmLoading(true);
    try {
      if (confirmState.type === 'remove-batch') {
        await api.removeBatch(confirmState.id);
        await loadStoreData();
        showToast(`Removed "${confirmState.label}" from clearance catalog.`, 'info');
      } else {
        await api.voidReservationByStore(confirmState.id);
        await loadStoreData();
        showToast(`Voided customer hold for "${confirmState.label}". Stock returned.`, 'info');
      }
      setConfirmState(null);
    } catch (err: any) {
      showToast(err.message || 'Action failed. Please try again.', 'error');
    } finally {
      setConfirmLoading(false);
    }
  };

  const activeHolds = useMemo(
    () => holds.filter((h) => h.status === 'HELD' && new Date(h.expiresAt).getTime() > Date.now()),
    [holds]
  );

  const filteredBatches = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return batches;
    return batches.filter((b) => {
      const name = (b.product?.name || b.productName || '').toLowerCase();
      const brand = (b.brandName || b.product?.brandName || '').toLowerCase();
      const lot = (b.batchLot || '').toLowerCase();
      return name.includes(q) || brand.includes(q) || lot.includes(q);
    });
  }, [batches, catalogSearch]);

  if (!roleChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F8F6] text-[#0F2438]">
        <div className="text-sm font-semibold text-[#5A6B7C]">Verifying pharmacy staff authorization...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8F6] text-[#0F2438]">
      <Navbar
        radius={5000}
        onRadiusChange={() => {}}
        userCoords={{ lat: 11.5683, lng: 104.9212 }}
        onOpenHolds={() => setIsHoldsDrawerOpen(true)}
        holdsCount={activeHolds.length}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Flat Editorial Page Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F2438]">
              Pharmacy Store Portal
            </h1>
            <p className="text-sm text-[#5A6B7C] mt-1">
              Central Community Pharmacy · MoH License{' '}
              <span className="font-mono text-[#3B4D61] font-medium">LIC-KH-PP-001</span> · #123 Monivong Blvd
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={loadStoreData}
              className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#EEF2EE] text-[#0F2438] border border-[#E1E7E3] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 min-h-[44px] transition-colors"
            >
              <RefreshCw className={`w-4 h-4 text-[#5A6B7C] ${loadingBatches ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <Link
              href="/counter"
              className="px-4 py-2.5 rounded-xl bg-[#0B5D3B] hover:bg-[#08482D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 min-h-[44px] transition-colors shadow-xs"
            >
              <QrCode className="w-4 h-4" />
              <span>Counter QR Scanner</span>
            </Link>
          </div>
        </header>

        {/* Compact Unified Operational KPI Strip */}
        <section
          aria-label="Store operational summary"
          className="bg-[#E1E7E3] border border-[#E1E7E3] rounded-2xl grid grid-cols-2 lg:grid-cols-4 gap-px shadow-2xs overflow-hidden"
        >
          <div className="bg-white p-4 sm:px-5">
            <div className="text-xs font-medium text-[#5A6B7C]">Chemical Waste Diverted</div>
            <div className="text-xl sm:text-2xl font-bold text-[#0F2438] font-mono tabular-nums mt-1">
              {(48.5 + batches.length * 0.4).toFixed(1)} kg
            </div>
            <div className="text-xs text-[#0B5D3B] font-medium mt-0.5">Prevented from incineration</div>
          </div>

          <div className="bg-white p-4 sm:px-5">
            <div className="text-xs font-medium text-[#5A6B7C]">Clearance Revenue</div>
            <div className="text-xl sm:text-2xl font-bold text-[#0B5D3B] font-mono tabular-nums mt-1">
              ${(1420.5 + batches.reduce((acc, b) => acc + (b.currentDiscountPrice || 0) * 2, 0)).toFixed(2)}
            </div>
            <div className="text-xs text-[#5A6B7C] mt-0.5">Recovered from near-expiry stock</div>
          </div>

          <div className="bg-white p-4 sm:px-5">
            <div className="text-xs font-medium text-[#5A6B7C]">Store Reliability</div>
            <div className="text-xl sm:text-2xl font-bold text-[#0F2438] font-mono tabular-nums mt-1">
              96.2%
            </div>
            <div className="text-xs text-[#5A6B7C] mt-0.5">Weighted 20% in deal ranking</div>
          </div>

          <button
            type="button"
            onClick={() => selectTab('holds')}
            className="bg-white p-4 sm:px-5 text-left hover:bg-[#F6F8F6] transition-colors focus-visible:outline-offset-[-3px]"
          >
            <div className="text-xs font-medium text-[#5A6B7C]">Physical Hold Basket</div>
            <div className="text-xl sm:text-2xl font-bold text-[#92400E] font-mono tabular-nums mt-1">
              {activeHolds.length} {activeHolds.length === 1 ? 'Unit' : 'Units'}
            </div>
            <div className="text-xs text-[#92400E] font-medium mt-0.5">
              120-min counter pickup queue
            </div>
          </button>
        </section>

        {/* Accessible Single-Row Workspace Tab Bar */}
        <div>
          <div
            role="tablist"
            aria-label="Store portal workspaces"
            className="portal-tablist mb-6"
          >
            <button
              ref={(el) => {
                tabRefs.current.ingest = el;
              }}
              id="tab-ingest"
              type="button"
              role="tab"
              aria-selected={activeTab === 'ingest'}
              tabIndex={activeTab === 'ingest' ? 0 : -1}
              onClick={() => selectTab('ingest')}
              onKeyDown={(e) => handleTabKeyDown(e, 'ingest')}
            >
              <PlusCircle className="w-4 h-4 shrink-0" />
              <span>Add New Batch</span>
            </button>

            <button
              ref={(el) => {
                tabRefs.current.catalog = el;
              }}
              id="tab-catalog"
              type="button"
              role="tab"
              aria-selected={activeTab === 'catalog'}
              tabIndex={activeTab === 'catalog' ? 0 : -1}
              onClick={() => selectTab('catalog')}
              onKeyDown={(e) => handleTabKeyDown(e, 'catalog')}
            >
              <Package className="w-4 h-4 shrink-0" />
              <span>Clearance Catalog</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-mono tabular-nums bg-[#EEF2EE] text-[#3B4D61]">
                {batches.length}
              </span>
            </button>

            <button
              ref={(el) => {
                tabRefs.current.holds = el;
              }}
              id="tab-holds"
              type="button"
              role="tab"
              aria-selected={activeTab === 'holds'}
              tabIndex={activeTab === 'holds' ? 0 : -1}
              onClick={() => selectTab('holds')}
              onKeyDown={(e) => handleTabKeyDown(e, 'holds')}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>Hold Basket</span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-mono tabular-nums ${
                  activeHolds.length > 0
                    ? 'bg-[#FFFBEB] text-[#92400E]'
                    : 'bg-[#EEF2EE] text-[#5A6B7C]'
                }`}
              >
                {activeHolds.length}
              </span>
            </button>
          </div>

          {/* PANEL 1: ADD NEW BATCH + LIVE TSSG GUARDRAIL PREVIEW */}
          {activeTab === 'ingest' && (
            <div
              role="tabpanel"
              aria-labelledby="tab-ingest"
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              {/* Left 7 cols: Batch Ingestion Form */}
              <div className="lg:col-span-7 clarity-card p-5 sm:p-6 space-y-5">
                <div className="pb-4 border-b border-[#E1E7E3]">
                  <h2 className="text-lg font-bold text-[#0F2438]">
                    Add Near-Expiry Medicine Batch
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5A6B7C] mt-0.5">
                    Automated TSSG shelf-life gatekeeper and dynamic markdown pricing. Photos can only be attached when creating a new batch.
                  </p>
                </div>

                {/* Collapsible Defense Scenario Presets */}
                <details className="med-disclosure rounded-xl bg-[#F6F8F6] px-4 py-3">
                  <summary className="flex items-center gap-2 text-xs font-semibold text-[#3B4D61] min-h-[32px]">
                    <ChevronDown className="w-4 h-4 text-[#0B5D3B] disclosure-chevron shrink-0" />
                    <FlaskConical className="w-3.5 h-3.5 text-[#0B5D3B] shrink-0" />
                    <span>Quick Test Scenarios (Simulate TSSG &amp; Decay Curve)</span>
                  </summary>
                  <div className="pt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => applyScenarioPreset(activeProduct.cutoffDays + 20)}
                      className="px-3 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-[#ECF7F1] text-[#065F46] border border-[#E1E7E3] inline-flex items-center gap-1.5 min-h-[40px] transition-colors"
                    >
                      <Check className="w-3.5 h-3.5 text-[#0B5D3B]" />
                      <span>Safe Batch (+{activeProduct.cutoffDays + 20}d)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => applyScenarioPreset(activeProduct.cutoffDays + 3)}
                      className="px-3 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-[#FFFBEB] text-[#92400E] border border-[#E1E7E3] inline-flex items-center gap-1.5 min-h-[40px] transition-colors"
                    >
                      <Zap className="w-3.5 h-3.5 text-[#92400E]" />
                      <span>Urgent Clearance (+{activeProduct.cutoffDays + 3}d)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => applyScenarioPreset(Math.max(5, activeProduct.cutoffDays - 10))}
                      className="px-3 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-[#FEF2F2] text-[#991B1B] border border-[#E1E7E3] inline-flex items-center gap-1.5 min-h-[40px] transition-colors"
                    >
                      <X className="w-3.5 h-3.5 text-[#991B1B]" />
                      <span>Unsafe Expiry (+{Math.max(5, activeProduct.cutoffDays - 10)}d)</span>
                    </button>
                  </div>
                </details>

                <form onSubmit={handleSubmitBatch} className="space-y-4">
                  {/* Registered Medicine Select */}
                  <div>
                    <label
                      htmlFor="product-select"
                      className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                    >
                      Registered Medicine
                    </label>
                    <select
                      id="product-select"
                      value={selectedProductId}
                      onChange={(e) => {
                        const newId = e.target.value;
                        setSelectedProductId(newId);
                        const found = productsCatalog.find((p) => p.id === newId);
                        if (found) setBrandName(found.defaultBrand);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-medium focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                    >
                      {productsCatalog.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — Retail: ${p.baseRetailPrice.toFixed(2)} (Min Cutoff: {p.cutoffDays}d)
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Brand & Packaging Photo Group (flat tonal surface, no nested bordered card) */}
                  <div className="p-4 rounded-xl bg-[#F6F8F6] space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="brand-name"
                          className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                        >
                          Brand / Manufacturer
                        </label>
                        <input
                          id="brand-name"
                          type="text"
                          required
                          placeholder="e.g. GSK Panadol, Sanofi Amoxil"
                          value={brandName}
                          onChange={(e) => setBrandName(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E1E7E3] text-sm text-[#0F2438] font-medium focus:border-[#0B5D3B] focus:outline-none min-h-[46px]"
                        />
                      </div>

                      <div>
                        <span className="block text-xs font-semibold text-[#3B4D61] mb-1.5">
                          Medicine Box Photo (Optional)
                        </span>
                        <div className="flex items-center gap-2">
                          <label className="flex-1 cursor-pointer px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#ECF7F1] text-[#0B5D3B] border border-[#CBD5CE] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors min-h-[46px]">
                            <Upload className="w-4 h-4" />
                            <span>{customImageUrl ? 'Replace Photo' : 'Upload Box Photo'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleFormPhotoUpload}
                              className="sr-only"
                            />
                          </label>
                          {customImageUrl && (
                            <button
                              type="button"
                              onClick={() => setCustomImageUrl('')}
                              className="px-3 py-2.5 rounded-xl bg-white border border-[#E1E7E3] text-xs font-semibold text-[#5A6B7C] hover:text-[#0F2438] min-h-[46px]"
                            >
                              Reset
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Customer Listing Preview */}
                    <div className="flex items-center gap-3 pt-2 border-t border-[#E1E7E3]">
                      <div className="w-16 h-14 rounded-lg bg-white p-1 flex items-center justify-center shrink-0 overflow-hidden">
                        <img
                          src={customImageUrl || getMedicineImage(activeProduct.name, activeProduct.categoryCode)}
                          alt={activeProduct.name}
                          className={`w-full h-full rounded ${customImageUrl ? 'object-cover' : 'object-contain'}`}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-sm text-[#0F2438] truncate">
                          {activeProduct.name}
                        </div>
                        <div className="text-xs text-[#0B5D3B] font-medium truncate">
                          {brandName || activeProduct.defaultBrand}
                        </div>
                        <div className="text-xs text-[#5A6B7C] flex items-center gap-1 mt-0.5">
                          {customImageUrl ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#0B5D3B] shrink-0" />
                              <span>Custom pharmacy photo attached</span>
                            </>
                          ) : (
                            <span>Using standard packaging illustration</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Lot & Expiry */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="batch-lot"
                        className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                      >
                        Batch / Lot Number
                      </label>
                      <input
                        id="batch-lot"
                        type="text"
                        required
                        value={batchLot}
                        onChange={(e) => setBatchLot(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-mono font-semibold focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="expiry-date"
                        className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                      >
                        Batch Expiration Date
                      </label>
                      <input
                        id="expiry-date"
                        type="date"
                        required
                        value={expiryDate}
                        onChange={(e) => setExpiryDate(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-mono font-semibold focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                      />
                    </div>
                  </div>

                  {/* Stock Units & Wholesale Cost */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="stock-count"
                        className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                      >
                        Physical Units Allocated
                      </label>
                      <input
                        id="stock-count"
                        type="number"
                        min="1"
                        max="1000"
                        required
                        value={stockCount}
                        onChange={(e) => setStockCount(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-mono font-semibold focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="unit-cost"
                        className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                      >
                        Wholesale Cost per Unit (USD)
                      </label>
                      <input
                        id="unit-cost"
                        type="number"
                        step="0.01"
                        min="0.10"
                        required
                        value={unitCost}
                        onChange={(e) => setUnitCost(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-mono font-semibold focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className={`w-full py-3 px-5 rounded-xl text-sm font-semibold transition-colors min-h-[48px] flex items-center justify-center gap-2 ${
                      !preview.isApproved
                        ? 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] hover:bg-red-100'
                        : 'bg-[#0B5D3B] hover:bg-[#08482D] text-white shadow-xs'
                    }`}
                  >
                    {submitting ? (
                      <span>Publishing Batch...</span>
                    ) : !preview.isApproved ? (
                      <>
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>Blocked by TSSG Gatekeeper (Requires &gt;{preview.cutoff}d)</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          Publish to Clearance Marketplace (${preview.calculatedPrice.toFixed(2)})
                        </span>
                      </>
                    )}
                  </button>
                </form>

                {ingestSuccess && (
                  <div className="p-4 rounded-xl bg-[#ECFDF5] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#065F46]">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-5 h-5 text-[#0B5D3B] shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-sm block">Batch Published Live</span>
                        <span className="mt-0.5 block">
                          {ingestSuccess.productName || activeProduct.name} listed at{' '}
                          <span className="font-mono font-bold">
                            ${ingestSuccess.currentDiscountPrice?.toFixed(2)}
                          </span>{' '}
                          ({Math.round(ingestSuccess.discountRate * 100)}% off).
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => selectTab('catalog')}
                        className="px-3 py-2 rounded-lg bg-white text-[#0B5D3B] border border-[#BDE2CE] font-semibold min-h-[38px]"
                      >
                        View Catalog
                      </button>
                      <Link
                        href="/"
                        className="px-3 py-2 rounded-lg bg-[#0B5D3B] hover:bg-[#08482D] text-white font-semibold inline-flex items-center gap-1 min-h-[38px]"
                      >
                        <span>Marketplace</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                )}

                {ingestError && (
                  <div
                    role="alert"
                    className="p-4 rounded-xl bg-[#FEF2F2] flex items-start gap-2.5 text-xs text-[#991B1B]"
                  >
                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-sm block">Regulatory Gatekeeper Blocked Listing</span>
                      <span className="mt-0.5 block leading-relaxed">{ingestError}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Right 5 cols: Algorithmic Guardrail Preview (flat internal dividers) */}
              <div className="lg:col-span-5 clarity-card p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between pb-4 border-b border-[#E1E7E3]">
                  <h2 className="font-bold text-base text-[#0F2438]">
                    Algorithmic Guardrail Preview
                  </h2>
                  <span className="text-xs font-mono font-medium px-2 py-0.5 rounded-md bg-[#EEF2EE] text-[#3B4D61]">
                    Live Calc
                  </span>
                </div>

                {/* TSSG Safety Gatekeeper */}
                <div
                  className={`p-4 rounded-xl space-y-3 ${
                    preview.isApproved ? 'bg-[#ECFDF5]' : 'bg-[#FEF2F2]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0F2438]">
                      TSSG Safety Gatekeeper
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                        preview.isApproved
                          ? 'bg-[#0B5D3B] text-white'
                          : 'bg-[#B91C1C] text-white'
                      }`}
                    >
                      {preview.isApproved ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Approved</span>
                        </>
                      ) : (
                        <>
                          <X className="w-3 h-3" />
                          <span>Blocked</span>
                        </>
                      )}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <span className="text-xs text-[#5A6B7C] block">Remaining Shelf-Life</span>
                      <span
                        className={`font-mono text-lg font-bold tabular-nums ${
                          preview.isApproved ? 'text-[#065F46]' : 'text-[#991B1B]'
                        }`}
                      >
                        {preview.remainingDays} days
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-[#5A6B7C] block">Min Safety Cutoff</span>
                      <span className="font-mono text-lg font-bold tabular-nums text-[#0F2438]">
                        {preview.cutoff} days
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-[#3B4D61] leading-relaxed">
                    {preview.isApproved
                      ? `Safe to dispense: shelf-life (${preview.remainingDays}d) exceeds course + safety buffer (${preview.cutoff}d).`
                      : `Safety violation: remaining days (${preview.remainingDays}d) must exceed the ${preview.cutoff}-day therapeutic cutoff.`}
                  </p>
                </div>

                {/* Non-Linear Decay Curve */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F2438]">
                      Dynamic Markdown Decay D(Δt)
                    </span>
                    <span className="text-xs font-mono text-[#0B5D3B] font-semibold tabular-nums">
                      γ = 1.8 · 20%–75%
                    </span>
                  </div>

                  <div className="grid grid-cols-6 gap-2 items-end h-24 pt-4 px-2 rounded-xl bg-[#F6F8F6] pb-2">
                    {preview.curvePoints.map((pt, idx) => {
                      const isCurrentBucket = idx === preview.activeBucketIdx;
                      return (
                        <div key={`${pt.day}-${idx}`} className="flex flex-col items-center gap-1">
                          <span className="text-[11px] font-mono font-semibold text-[#065F46] tabular-nums">
                            -{pt.disc}%
                          </span>
                          <div
                            style={{ height: `${Math.max(14, pt.disc * 0.58)}px` }}
                            className={`w-full rounded-t-md transition-all ${
                              isCurrentBucket ? 'bg-[#0B5D3B]' : 'bg-[#BDE2CE]'
                            }`}
                          />
                          <span className="text-[11px] font-mono text-[#5A6B7C] tabular-nums">
                            {pt.day}d
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <dl className="divide-y divide-[#E1E7E3] text-xs">
                    <div className="py-2 flex justify-between items-center">
                      <dt className="text-[#5A6B7C] font-medium">Original Retail Price</dt>
                      <dd className="font-mono text-[#5A6B7C] line-through tabular-nums">
                        ${activeProduct.baseRetailPrice.toFixed(2)}
                      </dd>
                    </div>
                    <div className="py-2 flex justify-between items-center">
                      <dt className="text-[#5A6B7C] font-medium">Calculated Markdown</dt>
                      <dd className="font-mono font-bold text-[#0B5D3B] bg-[#ECF7F1] px-2 py-0.5 rounded tabular-nums">
                        {Math.round(preview.discountRate * 100)}% OFF
                      </dd>
                    </div>
                    <div className="py-2.5 flex justify-between items-center">
                      <dt className="text-sm font-bold text-[#0F2438]">Clearance Listing Price</dt>
                      <dd className="font-mono text-2xl font-bold text-[#0B5D3B] tabular-nums">
                        ${preview.calculatedPrice.toFixed(2)}
                      </dd>
                    </div>
                    <div className="py-2 flex justify-between items-center">
                      <dt className="text-[#5A6B7C] font-medium">Net Recovery vs Wholesale</dt>
                      <dd
                        className={`font-mono font-semibold tabular-nums ${
                          preview.estimatedMargin >= 0 ? 'text-[#0B5D3B]' : 'text-[#92400E]'
                        }`}
                      >
                        {preview.estimatedMargin >= 0
                          ? `+$${preview.estimatedMargin.toFixed(2)} / unit`
                          : `-$${Math.abs(preview.estimatedMargin).toFixed(2)} / unit (Salvage)`}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="p-3 rounded-xl bg-[#F6F8F6] text-xs text-[#5A6B7C] flex items-start gap-2 leading-relaxed">
                  <Info className="w-4 h-4 text-[#0B5D3B] shrink-0 mt-0.5" />
                  <span>
                    Time delta Δt is clamped to [Δt_safe, 90] before exponentiation to guarantee numeric stability.
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* PANEL 2: ACTIVE STORE CLEARANCE CATALOG (REMOVE ONLY, NO PHOTO/EDIT BUTTONS) */}
          {activeTab === 'catalog' && (
            <div
              role="tabpanel"
              aria-labelledby="tab-catalog"
              className="clarity-card p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E1E7E3]">
                <div>
                  <h2 className="text-lg font-bold text-[#0F2438]">
                    Active Store Clearance Catalog
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5A6B7C] mt-0.5">
                    Published batches are immutable for regulatory integrity — remove and re-ingest to replace a listing.
                  </p>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-[#5A6B7C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Filter by medicine, brand, or lot..."
                    aria-label="Filter clearance catalog"
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-xs sm:text-sm text-[#0F2438] focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[44px]"
                  />
                </div>
              </div>

              {/* Mobile Stacked Card List (< md) */}
              <div className="md:hidden space-y-3">
                {filteredBatches.length === 0 ? (
                  <div className="py-10 px-4 text-center text-[#5A6B7C] text-sm bg-[#F6F8F6] rounded-xl space-y-3">
                    <p>
                      {catalogSearch
                        ? 'No batches match your filter.'
                        : 'No active batches published yet.'}
                    </p>
                    {!catalogSearch && (
                      <button
                        type="button"
                        onClick={() => selectTab('ingest')}
                        className="px-4 py-2.5 rounded-xl bg-[#0B5D3B] text-white text-xs font-semibold min-h-[44px]"
                      >
                        Add First Batch
                      </button>
                    )}
                  </div>
                ) : (
                  filteredBatches.map((b) => {
                    const pName = b.product?.name || b.productName || 'Medication';
                    const brand = b.brandName || b.product?.brandName || getDefaultBrandName(pName);
                    const imgSrc = b.imageUrl || getMedicineImage(pName, b.product?.categoryCode);
                    return (
                      <div key={b.id} className="p-4 rounded-xl bg-[#F6F8F6] space-y-3">
                        <div className="flex items-start gap-3">
                          <div className="w-14 h-14 rounded-lg bg-white p-1 shrink-0 flex items-center justify-center overflow-hidden">
                            <img src={imgSrc} alt={pName} className="w-full h-full object-contain" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-medium text-[#0B5D3B] truncate">
                                {brand}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#ECFDF5] text-[#065F46] shrink-0">
                                {b.status}
                              </span>
                            </div>
                            <div className="font-bold text-sm text-[#0F2438] line-clamp-2 mt-0.5">
                              {pName}
                            </div>
                            <div className="text-xs text-[#5A6B7C] font-mono mt-0.5">
                              {b.batchLot} · Exp {b.expiryDate}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#E1E7E3] text-xs">
                          <div>
                            <span className="text-[#5A6B7C] block">Clearance Price</span>
                            <span className="font-mono font-bold text-base text-[#0B5D3B] tabular-nums">
                              ${b.currentDiscountPrice?.toFixed(2)}
                            </span>
                            <span className="font-mono text-[#5A6B7C] line-through ml-1.5 tabular-nums">
                              ${b.initialPrice?.toFixed(2)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#5A6B7C] block">Stock</span>
                            <span className="font-mono font-semibold text-[#0B5D3B] tabular-nums">
                              {b.availableStock} avail
                            </span>
                            <span className="text-[#9EB2A6]"> · </span>
                            <span className="font-mono font-semibold text-[#92400E] tabular-nums">
                              {b.heldStock || 0} held
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({ type: 'remove-batch', id: b.id, label: pName })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold text-[#991B1B] bg-white hover:bg-[#FEF2F2] border border-[#FECACA] flex items-center justify-center gap-1.5 min-h-[44px] transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>Remove Batch</span>
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Desktop Table (>= md) */}
              <div
                tabIndex={0}
                role="region"
                aria-label="Active Store Clearance Catalog"
                className="hidden md:block table-scroll-region"
              >
                <table className="text-left text-xs sm:text-sm">
                  <thead className="text-xs uppercase tracking-wider text-[#5A6B7C] bg-[#F6F8F6]">
                    <tr>
                      <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                        Medicine &amp; Brand
                      </th>
                      <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                        Lot #
                      </th>
                      <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                        Expiry
                      </th>
                      <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                        Retail
                      </th>
                      <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                        Clearance
                      </th>
                      <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                        Stock (Avail / Held)
                      </th>
                      <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                        Status
                      </th>
                      <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3] text-right">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E1E7E3]">
                    {filteredBatches.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-[#5A6B7C]">
                          {catalogSearch
                            ? 'No batches match your filter.'
                            : 'No active batches published yet. Use the Add New Batch tab to list clearance stock.'}
                        </td>
                      </tr>
                    ) : (
                      filteredBatches.map((b) => {
                        const pName = b.product?.name || b.productName || 'Medication';
                        const brand = b.brandName || b.product?.brandName || getDefaultBrandName(pName);
                        const imgSrc = b.imageUrl || getMedicineImage(pName, b.product?.categoryCode);
                        return (
                          <tr key={b.id} className="hover:bg-[#F6F8F6] transition-colors">
                            <th scope="row" className="py-3.5 px-3 font-normal text-left">
                              <div className="flex items-center gap-3">
                                <div className="w-12 h-11 rounded-lg bg-[#F6F8F6] p-1 shrink-0 flex items-center justify-center overflow-hidden">
                                  <img
                                    src={imgSrc}
                                    alt={pName}
                                    className="w-full h-full object-contain"
                                  />
                                </div>
                                <div className="min-w-0">
                                  <div className="font-semibold text-[#0F2438]">{pName}</div>
                                  <div className="text-xs text-[#5A6B7C]">
                                    <span className="text-[#0B5D3B] font-medium">{brand}</span> ·{' '}
                                    {b.product?.dosageForm || 'Oral'}
                                  </div>
                                </div>
                              </div>
                            </th>
                            <td className="py-3.5 px-3 font-mono text-xs font-medium text-[#3B4D61] whitespace-nowrap">
                              {b.batchLot}
                            </td>
                            <td className="py-3.5 px-3 whitespace-nowrap">
                              <div className="font-mono text-xs font-semibold text-[#0F2438] tabular-nums">
                                {b.expiryDate}
                              </div>
                              {typeof b.daysToExpiry === 'number' && (
                                <div className="text-xs text-[#0B5D3B] tabular-nums">
                                  {b.daysToExpiry}d left
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-3 font-mono text-xs text-[#5A6B7C] line-through tabular-nums whitespace-nowrap">
                              ${b.initialPrice?.toFixed(2)}
                            </td>
                            <td className="py-3.5 px-3 whitespace-nowrap">
                              <span className="font-mono font-bold text-sm text-[#0B5D3B] tabular-nums">
                                ${b.currentDiscountPrice?.toFixed(2)}
                              </span>
                              {b.discountRate && (
                                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[#ECF7F1] text-[#065F46] font-mono text-[11px] font-semibold tabular-nums">
                                  -{Math.round(b.discountRate * 100)}%
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-3 font-mono text-xs whitespace-nowrap tabular-nums">
                              <span className="text-[#0B5D3B] font-semibold">
                                {b.availableStock} avail
                              </span>
                              <span className="text-[#9EB2A6]"> · </span>
                              <span className="text-[#92400E] font-semibold">
                                {b.heldStock || 0} held
                              </span>
                            </td>
                            <td className="py-3.5 px-3 whitespace-nowrap">
                              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#ECFDF5] text-[#065F46]">
                                {b.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmState({ type: 'remove-batch', id: b.id, label: pName })
                                }
                                aria-label={`Remove ${pName}`}
                                title="Withdraw batch from marketplace"
                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] transition-colors inline-flex items-center gap-1 min-h-[38px]"
                              >
                                <Trash2 className="w-4 h-4" />
                                <span>Remove</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PANEL 3: PHYSICAL COUNTER HOLD BASKET */}
          {activeTab === 'holds' && (
            <div
              role="tabpanel"
              aria-labelledby="tab-holds"
              className="clarity-card p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E1E7E3]">
                <div>
                  <h2 className="text-lg font-bold text-[#0F2438]">
                    Physical Counter Hold Basket
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5A6B7C] mt-0.5">
                    Set these packs aside at the counter for 120-minute customer QR pickup.
                  </p>
                </div>
                <Link
                  href="/counter"
                  className="px-4 py-2.5 rounded-xl bg-[#0B5D3B] hover:bg-[#08482D] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 min-h-[44px] transition-colors"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Open Counter Scanner</span>
                </Link>
              </div>

              {activeHolds.length === 0 ? (
                <div className="py-12 px-4 text-center text-[#5A6B7C] text-sm bg-[#F6F8F6] rounded-xl">
                  No active customer holds right now. New reservations appear here automatically.
                </div>
              ) : (
                <div className="divide-y divide-[#E1E7E3]">
                  {activeHolds.map((hold) => (
                    <div
                      key={hold.id}
                      className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-14 h-12 rounded-lg bg-[#F6F8F6] p-1 shrink-0 flex items-center justify-center overflow-hidden">
                          <img
                            src={getMedicineImage(hold.productName, hold.categoryCode)}
                            alt={hold.productName}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-[#0F2438] truncate">
                            {hold.productName}
                          </div>
                          <div className="text-xs text-[#5A6B7C] font-mono tabular-nums mt-0.5">
                            Pass {hold.id.slice(0, 14)} ·{' '}
                            <span className="font-bold text-[#0B5D3B]">
                              ${hold.unitPriceAtHold.toFixed(2)}
                            </span>
                          </div>
                          <div className="text-xs text-[#92400E] font-medium mt-0.5">
                            1 Unit Reserved · Expires{' '}
                            {new Date(hold.expiresAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                        <Link
                          href="/counter"
                          className="px-4 py-2.5 rounded-xl bg-[#0B5D3B] hover:bg-[#08482D] text-white text-xs font-semibold min-h-[44px] flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <QrCode className="w-4 h-4" />
                          <span>Verify QR</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              type: 'void-hold',
                              id: hold.id,
                              label: hold.productName,
                            })
                          }
                          title="Void reservation if physical stock was damaged or unavailable"
                          className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] text-xs font-semibold min-h-[44px] flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>Void Hold</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        title={
          confirmState?.type === 'remove-batch'
            ? 'Remove Batch from Marketplace?'
            : 'Void Customer Reservation Hold?'
        }
        description={
          confirmState?.type === 'remove-batch'
            ? `This withdraws "${confirmState.label}" from public search results immediately. To relist with changes, add a new batch.`
            : `Voiding "${confirmState?.label}" cancels the customer's 120-minute QR pickup pass and returns the reserved unit to available inventory.`
        }
        confirmLabel={confirmState?.type === 'remove-batch' ? 'Remove Batch' : 'Void Hold'}
        cancelLabel={confirmState?.type === 'remove-batch' ? 'Keep Batch' : 'Keep Hold'}
        destructive
        loading={confirmLoading}
        onCancel={() => setConfirmState(null)}
        onConfirm={executeConfirmedAction}
      />

      <CustomerHoldsDrawer
        isOpen={isHoldsDrawerOpen}
        onClose={() => setIsHoldsDrawerOpen(false)}
        onOpenQR={(resData) => {
          setIsHoldsDrawerOpen(false);
          setActiveReservation(resData);
          setIsModalOpen(true);
        }}
        onHoldCancelled={loadStoreData}
      />

      <ReservationModal
        reservationData={activeReservation}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCancelled={loadStoreData}
      />
    </div>
  );
}
