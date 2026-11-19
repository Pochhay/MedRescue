'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Navbar from '../../components/Navbar';
import CustomerHoldsDrawer from '../../components/CustomerHoldsDrawer';
import ReservationModal from '../../components/ReservationModal';
import { 
  Store, 
  PlusCircle, 
  Sparkles, 
  CheckCircle2, 
  AlertTriangle, 
  ShieldCheck, 
  Trash2, 
  Boxes, 
  TrendingUp, 
  RefreshCw,
  Clock,
  DollarSign,
  QrCode,
  XCircle,
  FlaskConical,
  Info,
  Upload,
  Award
} from 'lucide-react';
import { 
  api, 
  getStoredUser,
  getMedicineImage, 
  getDefaultBrandName,
  CustomerReservationItem, 
  ReservationData 
} from '../../lib/api';

// Seed product definitions for quick selection
const PRODUCTS_CATALOG = [
  {
    id: 'f1a2b3c4-0001-4000-8000-000000000001',
    name: 'Paracetamol 500mg (100 Tablets)',
    defaultBrand: 'GSK Panadol',
    activeIngredient: 'Paracetamol 500mg',
    dosageForm: 'Oral Tablet',
    categoryCode: 'CAT_A' as const,
    categoryName: 'CAT_A • Oral Analgesic (14d course + 16d buffer)',
    cutoffDays: 30,
    baseRetailPrice: 3.50,
  },
  {
    id: 'f1a2b3c4-0002-4000-8000-000000000002',
    name: 'Amoxicillin 500mg (20 Capsules)',
    defaultBrand: 'Sanofi Amoxil',
    activeIngredient: 'Amoxicillin Trihydrate',
    dosageForm: 'Oral Capsule',
    categoryCode: 'CAT_A' as const,
    categoryName: 'CAT_A • Oral Antibiotic (14d course + 16d buffer)',
    cutoffDays: 30,
    baseRetailPrice: 8.00,
  },
  {
    id: 'f1a2b3c4-0003-4000-8000-000000000003',
    name: 'Omeprazole 20mg Delayed-Release (28 Caps)',
    defaultBrand: 'AstraZeneca Losec',
    activeIngredient: 'Omeprazole Magnesium',
    dosageForm: 'Gastro Capsule',
    categoryCode: 'CAT_A' as const,
    categoryName: 'CAT_A • Gastro-Resistant (14d course + 16d buffer)',
    cutoffDays: 30,
    baseRetailPrice: 6.50,
  },
  {
    id: 'f1a2b3c4-0005-4000-8000-000000000005',
    name: 'Ciprofloxacin Sterile Eye Drops (5ml)',
    defaultBrand: 'Alcon Ciloxan',
    activeIngredient: 'Ciprofloxacin HCl 0.3%',
    dosageForm: 'Sterile Drops',
    categoryCode: 'CAT_B' as const,
    categoryName: 'CAT_B • Ophthalmic Sterile (28d course + 32d buffer)',
    cutoffDays: 60,
    baseRetailPrice: 6.50,
  },
  {
    id: 'f1a2b3c4-0007-4000-8000-000000000007',
    name: 'Hydrocortisone Soothing Skin Cream 1%',
    defaultBrand: 'Pfizer Cortaid',
    activeIngredient: 'Hydrocortisone Acetate',
    dosageForm: 'Topical Cream',
    categoryCode: 'CAT_C' as const,
    categoryName: 'CAT_C • Topical Dermatology (7d course + 7d buffer)',
    cutoffDays: 14,
    baseRetailPrice: 4.20,
  },
  {
    id: 'f1a2b3c4-0009-4000-8000-000000000009',
    name: 'Povidone Iodine Antiseptic Solution 10% (30ml)',
    defaultBrand: 'Mundipharma Betadine',
    activeIngredient: 'Povidone-Iodine 10%',
    dosageForm: 'Antiseptic Liquid',
    categoryCode: 'CAT_D' as const,
    categoryName: 'CAT_D • First-Aid Single Use (3d course + 4d buffer)',
    cutoffDays: 7,
    baseRetailPrice: 2.50,
  },
];

function getDateOffsetString(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  return d.toISOString().split('T')[0];
}

export default function MerchantDashboardPage() {
  const router = useRouter();
  const [roleChecked, setRoleChecked] = useState<boolean>(false);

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

  // Ingestion form state (loaded dynamically from PostgreSQL regulated products catalog)
  const [productsCatalog, setProductsCatalog] = useState(PRODUCTS_CATALOG);
  const [selectedProductId, setSelectedProductId] = useState<string>(PRODUCTS_CATALOG[0].id);
  const [brandName, setBrandName] = useState<string>(PRODUCTS_CATALOG[0].defaultBrand);
  const [customImageUrl, setCustomImageUrl] = useState<string>('');
  const [batchLot, setBatchLot] = useState<string>('LOT-2026-PP108');
  const [expiryDate, setExpiryDate] = useState<string>(() => getDateOffsetString(45));
  const [stockCount, setStockCount] = useState<number>(10);
  const [unitCost, setUnitCost] = useState<number>(1.20);

  // Form submission & feedback
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [ingestSuccess, setIngestSuccess] = useState<any | null>(null);
  const [ingestError, setIngestError] = useState<string | null>(null);

  // Inventory batches & active holds
  const [batches, setBatches] = useState<any[]>([]);
  const [holds, setHolds] = useState<CustomerReservationItem[]>([]);
  const [loadingBatches, setLoadingBatches] = useState<boolean>(false);

  // Holds drawer & modal for navbar consistency
  const [isHoldsDrawerOpen, setIsHoldsDrawerOpen] = useState(false);
  const [activeReservation, setActiveReservation] = useState<ReservationData | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Active selected product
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

    // Mathematical dynamic markdown decay curve
    const dMin = 0.20;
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

    // Sample points along the decay curve for visual chart
    const curvePoints = [90, 75, 60, 45, 35, cutoff].map((day) => {
      if (day <= cutoff) return { day, disc: 75 };
      const clamped = Math.min(windowDays, Math.max(cutoff, day));
      const norm = (clamped - cutoff) / (windowDays - cutoff);
      const rate = dMin + (dMax - dMin) * Math.pow(1 - norm, gamma);
      return { day, disc: Math.round(rate * 100) };
    });

    return {
      remainingDays,
      cutoff,
      isApproved,
      discountRate,
      calculatedPrice,
      estimatedMargin,
      curvePoints,
    };
  }, [expiryDate, activeProduct, unitCost]);

  // Load store batches & active holds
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
      .catch(() => {
        // Fallback to preset catalog when offline
      });
    window.addEventListener('medrescue-inventory-change', loadStoreData);
    window.addEventListener('medrescue-holds-change', loadStoreData);
    return () => {
      window.removeEventListener('medrescue-inventory-change', loadStoreData);
      window.removeEventListener('medrescue-holds-change', loadStoreData);
    };
  }, [roleChecked]);

  // Apply quick defense test preset
  const applyScenarioPreset = (daysOffset: number) => {
    setIngestSuccess(null);
    setIngestError(null);
    setExpiryDate(getDateOffsetString(daysOffset));
  };

  // Handle photo file upload in ingestion form (validate MIME type and max 2MB size)
  const handleFormPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type)) {
      setIngestError('Invalid image format. Please upload a PNG, JPEG, or WebP photo.');
      e.target.value = '';
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setIngestError('Image file is too large (maximum 2MB allowed).');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  // Submit batch ingestion
  const handleSubmitBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setIngestSuccess(null);
    setIngestError(null);

    if (!preview.isApproved) {
      setIngestError(
        `TSSG Gatekeeper Blocked: Batch has ${preview.remainingDays} days remaining, which violates the mandatory ${preview.cutoff}-day minimum therapeutic safety threshold for ${activeProduct.categoryCode}.`
      );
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
    } catch (err: any) {
      setIngestError(err.message || 'Ingestion failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVoidHold = async (holdId: string) => {
    await api.voidReservationByStore(holdId);
    await loadStoreData();
  };

  const handleRemoveBatch = async (batchId: string) => {
    await api.removeBatch(batchId);
    await loadStoreData();
  };

  const activeHolds = useMemo(
    () => holds.filter((h) => h.status === 'HELD' && new Date(h.expiresAt).getTime() > Date.now()),
    [holds]
  );

  if (!roleChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F9FAF7] text-[#12263F]">
        <div className="text-sm font-bold text-gray-500">Verifying pharmacy staff authorization...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F9FAF7] text-[#12263F]">
      <Navbar
        radius={5000}
        onRadiusChange={() => {}}
        userCoords={{ lat: 11.5683, lng: 104.9212 }}
        onOpenHolds={() => setIsHoldsDrawerOpen(true)}
        holdsCount={activeHolds.length}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Top Store Banner */}
        <div className="bg-white border-2 border-gray-300 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 border border-emerald-300 flex items-center justify-center text-emerald-800 shrink-0">
              <Store className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-[#12263F]">
                  Pharmacy Store &amp; Clearance Portal
                </h1>
                <span className="text-xs font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300">
                  MoH Verified Station
                </span>
              </div>
              <p className="text-xs sm:text-sm text-gray-600 font-medium mt-0.5">
                Central Community Pharmacy (License: LIC-KH-PP-001) • #123 Monivong Blvd, Phnom Penh
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/counter"
              className="px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-extrabold flex items-center gap-2 shadow-xs transition-colors min-h-[44px]"
            >
              <QrCode className="w-4 h-4" />
              <span>Open Counter QR Scanner</span>
            </Link>
          </div>
        </div>

        {/* 4 Key Operational & Waste Mitigation Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="clarity-card p-5 bg-white">
            <div className="flex items-center justify-between text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
              <span>Chemical Waste Diverted</span>
              <Boxes className="w-4 h-4 text-emerald-800" />
            </div>
            <div className="text-3xl font-black text-[#12263F] font-mono">
              {(48.5 + batches.length * 0.4).toFixed(1)} kg
            </div>
            <div className="text-xs font-bold text-emerald-800 mt-1 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Prevented from incineration</span>
            </div>
          </div>

          <div className="clarity-card p-5 bg-white">
            <div className="flex items-center justify-between text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
              <span>Clearance Revenue</span>
              <DollarSign className="w-4 h-4 text-emerald-800" />
            </div>
            <div className="text-3xl font-black text-emerald-800 font-mono">
              ${(1420.5 + batches.reduce((acc, b) => acc + (b.currentDiscountPrice || 0) * 2, 0)).toFixed(2)}
            </div>
            <div className="text-xs font-semibold text-gray-600 mt-1">
              Recovered from near-expiry stock
            </div>
          </div>

          <div className="clarity-card p-5 bg-white">
            <div className="flex items-center justify-between text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
              <span>Store Reliability Score</span>
              <ShieldCheck className="w-4 h-4 text-emerald-800" />
            </div>
            <div className="text-3xl font-black text-[#12263F] font-mono">96.2%</div>
            <div className="text-xs font-semibold text-gray-600 mt-1">
              Weighted 20% in PostGIS Deal Ranking
            </div>
          </div>

          <div className="clarity-card p-5 bg-white">
            <div className="flex items-center justify-between text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
              <span>Physical Hold Basket</span>
              <Clock className="w-4 h-4 text-amber-700" />
            </div>
            <div className="text-3xl font-black text-amber-800 font-mono">
              {activeHolds.length} {activeHolds.length === 1 ? 'Unit' : 'Units'}
            </div>
            <div className="text-xs font-semibold text-amber-900 mt-1">
              Reserved for 120-min counter pickup
            </div>
          </div>
        </div>

        {/* Main Split: Left Batch Ingestion Form (7 cols) & Right TSSG + Markdown Preview (5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Batch Ingestion Form */}
          <div className="lg:col-span-7 clarity-card bg-white p-6">
            <div className="flex items-center justify-between gap-3 mb-5 pb-4 border-b border-gray-200">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 border border-emerald-300 flex items-center justify-center text-emerald-800">
                  <PlusCircle className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-black text-lg text-[#12263F]">
                    Add Near-Expiry Medicine Batch
                  </h2>
                  <p className="text-xs text-gray-600 font-medium">
                    Automated TSSG Safety Gatekeeper &amp; Dynamic Markdown Pricing
                  </p>
                </div>
              </div>
            </div>

            {/* Quick Defense Scenario Presets */}
            <div className="mb-5 p-3.5 rounded-2xl bg-[#F4F5F2] border border-gray-300">
              <div className="text-xs font-extrabold text-[#12263F] mb-2 flex items-center gap-1.5">
                <FlaskConical className="w-4 h-4 text-emerald-800" />
                <span>Quick Test Scenarios (Click to test TSSG &amp; Pricing Curve):</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => applyScenarioPreset(activeProduct.cutoffDays + 20)}
                  className="px-3 py-2 rounded-xl text-xs font-extrabold bg-white hover:bg-emerald-50 text-emerald-900 border border-emerald-300 shadow-2xs transition-colors min-h-[40px]"
                >
                  ✓ Safe Batch (+{activeProduct.cutoffDays + 20}d • Approved)
                </button>
                <button
                  type="button"
                  onClick={() => applyScenarioPreset(activeProduct.cutoffDays + 3)}
                  className="px-3 py-2 rounded-xl text-xs font-extrabold bg-white hover:bg-amber-50 text-amber-900 border border-amber-300 shadow-2xs transition-colors min-h-[40px]"
                >
                  ⚡ Urgent Clearance (+{activeProduct.cutoffDays + 3}d • Max Discount)
                </button>
                <button
                  type="button"
                  onClick={() => applyScenarioPreset(Math.max(5, activeProduct.cutoffDays - 10))}
                  className="px-3 py-2 rounded-xl text-xs font-extrabold bg-white hover:bg-red-50 text-red-800 border border-red-300 shadow-2xs transition-colors min-h-[40px]"
                >
                  ✕ Unsafe Expiry (+{Math.max(5, activeProduct.cutoffDays - 10)}d • TSSG Blocked)
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmitBatch} className="space-y-4">
              {/* 1. Product Selection */}
              <div>
                <label htmlFor="product-select" className="block text-xs font-extrabold text-[#12263F] mb-1.5">
                  1. Select Registered Medicine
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
                  className="w-full px-3.5 py-3 rounded-xl bg-[#F9FAF7] border-2 border-gray-300 text-sm text-[#12263F] font-bold focus:border-emerald-800 focus:bg-white focus:outline-none min-h-[48px]"
                >
                  {productsCatalog.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — Retail: ${p.baseRetailPrice.toFixed(2)} (Min Safe Cutoff: {p.cutoffDays}d)
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Brand Name & 3. Store Medicine Box Photo Uploader (Customer Transparency) */}
              <div className="p-4 rounded-2xl bg-[#F9FAF7] border-2 border-emerald-200 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-emerald-950 flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-emerald-800" />
                    <span>Customer Brand &amp; Packaging Transparency</span>
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">
                    Shown on Deal Card
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="brand-name" className="block text-xs font-extrabold text-[#12263F] mb-1">
                      2. Brand / Manufacturer Name
                    </label>
                    <input
                      id="brand-name"
                      type="text"
                      required
                      placeholder="e.g. GSK Panadol, Sanofi Amoxil"
                      value={brandName}
                      onChange={(e) => setBrandName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-gray-300 text-sm text-[#12263F] font-bold focus:border-emerald-800 focus:outline-none min-h-[46px]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold text-[#12263F] mb-1">
                      3. Upload Medicine Box Photo
                    </label>
                    <div className="flex items-center gap-2">
                      <label className="flex-1 cursor-pointer px-3.5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors min-h-[46px]">
                        <Upload className="w-4 h-4" />
                        <span>{customImageUrl ? 'Replace Photo' : 'Upload Box Photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleFormPhotoUpload}
                          className="hidden"
                        />
                      </label>
                      {customImageUrl && (
                        <button
                          type="button"
                          onClick={() => setCustomImageUrl('')}
                          className="px-3 py-2.5 rounded-xl bg-white border border-gray-300 text-xs font-bold text-gray-700 hover:bg-gray-100 min-h-[46px]"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Live Customer Card Preview inside Store Form */}
                <div className="flex items-center gap-3 p-3 rounded-xl bg-white border border-gray-200">
                  <div className="w-20 h-16 rounded-xl border border-gray-200 bg-[#F9FAF7] p-1 flex items-center justify-center shrink-0 overflow-hidden">
                    <img
                      src={customImageUrl || getMedicineImage(activeProduct.name, activeProduct.categoryCode)}
                      alt={activeProduct.name}
                      className={`w-full h-full rounded-lg ${customImageUrl ? 'object-cover' : 'object-contain'}`}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                      Customer Preview • Brand: {brandName || activeProduct.defaultBrand}
                    </div>
                    <div className="font-extrabold text-xs sm:text-sm text-[#12263F] truncate">
                      {activeProduct.name}
                    </div>
                    <div className="text-[11px] text-gray-500 font-medium">
                      {customImageUrl
                        ? '✓ Custom pharmacy box photo attached for customer inspection'
                        : 'Using verified standard packaging illustration (Upload photo above to customize)'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Batch / Lot # & Expiration Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="batch-lot" className="block text-xs font-extrabold text-[#12263F] mb-1.5">
                    4. Batch / Lot Number
                  </label>
                  <input
                    id="batch-lot"
                    type="text"
                    required
                    value={batchLot}
                    onChange={(e) => setBatchLot(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9FAF7] border-2 border-gray-300 text-sm text-[#12263F] font-mono font-bold focus:border-emerald-800 focus:bg-white focus:outline-none min-h-[48px]"
                  />
                </div>

                <div>
                  <label htmlFor="expiry-date" className="block text-xs font-extrabold text-[#12263F] mb-1.5">
                    5. Batch Expiration Date
                  </label>
                  <input
                    id="expiry-date"
                    type="date"
                    required
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9FAF7] border-2 border-gray-300 text-sm text-[#12263F] font-mono font-bold focus:border-emerald-800 focus:bg-white focus:outline-none min-h-[48px]"
                  />
                </div>
              </div>

              {/* Stock Units & Unit Acquisition Cost */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="stock-count" className="block text-xs font-extrabold text-[#12263F] mb-1.5">
                    6. Physical Units Allocated to Hold Basket
                  </label>
                  <input
                    id="stock-count"
                    type="number"
                    min="1"
                    max="1000"
                    required
                    value={stockCount}
                    onChange={(e) => setStockCount(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9FAF7] border-2 border-gray-300 text-sm text-[#12263F] font-mono font-bold focus:border-emerald-800 focus:bg-white focus:outline-none min-h-[48px]"
                  />
                </div>

                <div>
                  <label htmlFor="unit-cost" className="block text-xs font-extrabold text-[#12263F] mb-1.5">
                    7. Wholesale Cost per Unit ($)
                  </label>
                  <input
                    id="unit-cost"
                    type="number"
                    step="0.01"
                    min="0.10"
                    required
                    value={unitCost}
                    onChange={(e) => setUnitCost(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9FAF7] border-2 border-gray-300 text-sm text-[#12263F] font-mono font-bold focus:border-emerald-800 focus:bg-white focus:outline-none min-h-[48px]"
                  />
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={submitting}
                className={`w-full py-3.5 px-5 rounded-xl text-sm font-extrabold transition-all min-h-[52px] flex items-center justify-center gap-2 ${
                  !preview.isApproved
                    ? 'bg-red-100 text-red-900 border-2 border-red-300 hover:bg-red-200'
                    : 'bg-emerald-800 hover:bg-emerald-900 text-white shadow-sm'
                }`}
              >
                {submitting ? (
                  <span>Publishing Batch...</span>
                ) : !preview.isApproved ? (
                  <>
                    <AlertTriangle className="w-4 h-4 text-red-700" />
                    <span>Blocked by TSSG Safety Gatekeeper (Require &gt;{preview.cutoff}d)</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Publish to Public Clearance Marketplace (${preview.calculatedPrice.toFixed(2)})</span>
                  </>
                )}
              </button>
            </form>

            {/* Ingestion Feedback Alerts */}
            {ingestSuccess && (
              <div className="mt-4 p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-300 flex items-start justify-between gap-3 text-xs text-emerald-950 animate-in fade-in">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-800 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-black text-sm text-emerald-900">Batch Published Live!</span>
                    <p className="mt-0.5 font-semibold text-emerald-800">
                      {ingestSuccess.productName || activeProduct.name} listed at{' '}
                      <span className="font-mono font-black">${ingestSuccess.currentDiscountPrice?.toFixed(2)}</span> (
                      {Math.round(ingestSuccess.discountRate * 100)}% OFF). It is now live on the customer map!
                    </p>
                  </div>
                </div>
                <Link
                  href="/"
                  className="px-3 py-2 rounded-xl bg-emerald-800 text-white font-extrabold shrink-0 hover:bg-emerald-900"
                >
                  View on Map →
                </Link>
              </div>
            )}

            {ingestError && (
              <div className="mt-4 p-4 rounded-2xl bg-red-50 border-2 border-red-300 flex items-start gap-2.5 text-xs text-red-900 animate-in fade-in">
                <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-black text-sm block">Regulatory Gatekeeper Blocked Listing</span>
                  <span className="font-semibold mt-0.5 block">{ingestError}</span>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Live TSSG & Dynamic Markdown Engine Preview */}
          <div className="lg:col-span-5 clarity-card bg-white p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-gray-200 pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-emerald-800" />
                  <h3 className="font-black text-base text-[#12263F]">
                    Algorithmic Guardrail Preview
                  </h3>
                </div>
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                  Real-Time Calc
                </span>
              </div>

              {/* 1. TSSG Gatekeeper Status Card */}
              <div
                className={`p-4 rounded-2xl border-2 ${
                  preview.isApproved
                    ? 'bg-emerald-50/70 border-emerald-300'
                    : 'bg-red-50 border-red-300'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-extrabold text-[#12263F] uppercase tracking-wide">
                    1. TSSG Safety Gatekeeper
                  </span>
                  <span
                    className={`text-xs font-black uppercase px-2.5 py-0.5 rounded-full ${
                      preview.isApproved
                        ? 'bg-emerald-800 text-white'
                        : 'bg-red-700 text-white'
                    }`}
                  >
                    {preview.isApproved ? '✓ Approved' : '✕ Blocked'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 my-2.5 p-2.5 rounded-xl bg-white border border-gray-200 text-xs">
                  <div>
                    <span className="text-gray-500 font-bold block">Remaining Shelf-Life:</span>
                    <span className={`font-mono text-base font-black ${preview.isApproved ? 'text-emerald-900' : 'text-red-700'}`}>
                      {preview.remainingDays} days
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500 font-bold block">Min Safety Cutoff:</span>
                    <span className="font-mono text-base font-black text-[#12263F]">
                      {preview.cutoff} days
                    </span>
                  </div>
                </div>

                <p className="text-xs font-semibold text-gray-700 leading-relaxed">
                  {preview.isApproved
                    ? `Safe to dispense: Remaining shelf-life (${preview.remainingDays}d) exceeds treatment course + safety buffer (${preview.cutoff}d).`
                    : `Safety Violation: Cannot list batch when remaining days (${preview.remainingDays}d) ≤ required therapeutic safety threshold (${preview.cutoff}d).`}
                </p>
              </div>

              {/* 2. Dynamic Markdown Pricing Breakdown */}
              <div className="p-4 rounded-2xl bg-[#F9FAF7] border-2 border-gray-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#12263F] uppercase tracking-wide">
                    2. Non-Linear Decay Curve D(Δt)
                  </span>
                  <span className="text-[11px] font-mono font-bold text-emerald-800">
                    γ = 1.8 • [20%–75%]
                  </span>
                </div>

                {/* Visual Step Bar of the Decay Curve */}
                <div className="pt-2 pb-1">
                  <div className="grid grid-cols-6 gap-1.5 items-end h-20 pt-4 px-1">
                    {preview.curvePoints.map((pt, idx) => {
                      const isCurrentBucket =
                        Math.abs(preview.remainingDays - pt.day) <= 8 ||
                        (idx === preview.curvePoints.length - 1 && preview.remainingDays <= pt.day);
                      return (
                        <div key={pt.day} className="flex flex-col items-center gap-1">
                          <span className="text-[10px] font-mono font-black text-emerald-900">
                            -{pt.disc}%
                          </span>
                          <div
                            style={{ height: `${Math.max(16, pt.disc * 0.65)}px` }}
                            className={`w-full rounded-t-md transition-all ${
                              isCurrentBucket
                                ? 'bg-emerald-800 ring-2 ring-emerald-400'
                                : 'bg-emerald-200'
                            }`}
                          />
                          <span className="text-[10px] font-mono font-bold text-gray-600">
                            {pt.day}d
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-gray-200 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600 font-bold">Original Retail Price:</span>
                    <span className="font-mono text-gray-700 font-bold line-through">
                      ${activeProduct.baseRetailPrice.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-gray-600 font-bold">Calculated Markdown Rate:</span>
                    <span className="font-mono font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                      {Math.round(preview.discountRate * 100)}% OFF
                    </span>
                  </div>

                  <div className="flex justify-between items-center pt-2 border-t border-gray-200">
                    <span className="text-sm font-black text-[#12263F]">Clearance Listing Price:</span>
                    <span className="font-mono text-2xl font-black text-emerald-800">
                      ${preview.calculatedPrice.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-gray-500 font-semibold">Net Recovery vs Wholesale Cost:</span>
                    <span
                      className={`font-mono font-bold ${
                        preview.estimatedMargin >= 0 ? 'text-emerald-800' : 'text-amber-800'
                      }`}
                    >
                      {preview.estimatedMargin >= 0
                        ? `+$${preview.estimatedMargin.toFixed(2)} / unit`
                        : `-$${Math.abs(preview.estimatedMargin).toFixed(2)} / unit (Salvage)`}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-gray-100 text-[11px] text-gray-600 font-medium flex items-start gap-2">
              <Info className="w-4 h-4 text-emerald-800 shrink-0 mt-0.5" />
              <span>
                Time delta Δt is mathematically clamped to [Δt_safe, 90] prior to exponentiation to prevent negative-base NaN errors.
              </span>
            </div>
          </div>
        </div>

        {/* Physical Hold Basket Section (Walk-In Conflict Protocol) */}
        <div className="clarity-card bg-white p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-gray-200">
            <div>
              <h3 className="font-black text-lg text-[#12263F] flex items-center gap-2">
                <span>Physical Counter Hold Basket (Active Customer Reservations)</span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-amber-100 text-amber-900 border border-amber-300">
                  {activeHolds.length} Waiting
                </span>
              </h3>
              <p className="text-xs text-gray-600 font-medium">
                Units set aside in the physical counter basket awaiting customer walk-in QR redemption
              </p>
            </div>
            <Link
              href="/counter"
              className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-extrabold inline-flex items-center gap-1.5 min-h-[40px]"
            >
              <QrCode className="w-4 h-4" />
              <span>Scan Customer Pass at Counter</span>
            </Link>
          </div>

          {activeHolds.length === 0 ? (
            <div className="py-8 text-center text-gray-500 text-sm font-semibold bg-[#F9FAF7] rounded-2xl border border-gray-200">
              No active customer holds right now. Reserve a medicine on the customer page to see it appear here.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeHolds.map((hold) => (
                <div
                  key={hold.id}
                  className="p-4 rounded-2xl bg-[#F9FAF7] border-2 border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={getMedicineImage(hold.productName, hold.categoryCode)}
                      alt={hold.productName}
                      className="w-14 h-12 rounded-xl border border-gray-300 object-cover bg-white shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm text-[#12263F] line-clamp-2 sm:truncate">{hold.productName}</div>
                      <div className="text-xs text-gray-600 font-mono">
                        Pass ID: {hold.id.slice(0, 14)} •{' '}
                        <span className="font-black text-emerald-800">${hold.unitPriceAtHold.toFixed(2)}</span>
                      </div>
                      <div className="text-[11px] text-amber-800 font-bold mt-0.5">
                        1 Unit Reserved • Expires {new Date(hold.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                    <Link
                      href="/counter"
                      className="px-3 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-extrabold min-h-[42px] flex items-center justify-center"
                    >
                      Verify QR
                    </Link>
                    <button
                      onClick={() => handleVoidHold(hold.id)}
                      title="Void reservation if physical stock was damaged or sold to walk-in"
                      className="px-3 py-2.5 rounded-xl bg-white hover:bg-red-50 text-red-700 border border-red-200 text-xs font-bold min-h-[42px] flex items-center justify-center gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Void</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Active Store Inventory Table & Mobile Card Stack */}
        <div className="clarity-card bg-white p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-gray-200">
            <div>
              <h3 className="font-black text-lg text-[#12263F]">Active Store Clearance Catalog</h3>
              <p className="text-xs text-gray-600 font-medium">
                All near-expiry medicine batches published on the public MedRescue marketplace
              </p>
            </div>
            <button
              onClick={loadStoreData}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold text-[#12263F] bg-[#F4F5F2] hover:bg-gray-200 border border-gray-300 transition-colors min-h-[44px]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingBatches ? 'animate-spin' : ''}`} />
              <span>Refresh Catalog</span>
            </button>
          </div>

          {/* Mobile Stacked Card List (< md) */}
          <div className="md:hidden space-y-3">
            {batches.length === 0 ? (
              <div className="py-8 text-center text-gray-500 text-sm font-semibold bg-[#F9FAF7] rounded-2xl border border-gray-200">
                No active batches found. Add a batch using the ingestion form above.
              </div>
            ) : (
              batches.map((b) => {
                const pName = b.product?.name || b.productName || 'Medication';
                const brand = b.brandName || b.product?.brandName || getDefaultBrandName(pName);
                const imgSrc = b.imageUrl || getMedicineImage(pName, b.product?.categoryCode);
                return (
                  <div
                    key={b.id}
                    className="p-4 rounded-2xl bg-[#F9FAF7] border-2 border-gray-200 space-y-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-16 h-16 rounded-xl border border-gray-200 p-1 bg-white shrink-0 flex items-center justify-center overflow-hidden">
                        <img
                          src={imgSrc}
                          alt={pName}
                          className="w-full h-full object-contain rounded"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                          <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                            Brand: {brand}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300">
                            {b.status}
                          </span>
                        </div>
                        <div className="font-extrabold text-sm text-[#12263F] line-clamp-2">{pName}</div>
                        <div className="text-xs text-gray-500 font-mono mt-0.5">
                          Lot: {b.batchLot} • Exp: {b.expiryDate}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-white border border-gray-200 text-xs">
                      <div>
                        <span className="text-gray-500 font-semibold block">Clearance Price:</span>
                        <span className="font-mono font-black text-base text-emerald-800">
                          ${b.currentDiscountPrice?.toFixed(2)}
                        </span>
                        <span className="font-mono text-gray-400 line-through ml-1.5">
                          ${b.initialPrice?.toFixed(2)}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500 font-semibold block">Basket Stock:</span>
                        <span className="font-mono font-black text-emerald-800">{b.availableStock} avail</span>
                        <span className="text-gray-400"> • </span>
                        <span className="font-mono font-bold text-amber-800">{b.heldStock || 0} held</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => handleRemoveBatch(b.id)}
                        className="flex-1 px-3.5 py-2.5 rounded-xl text-xs font-bold text-red-700 bg-white hover:bg-red-50 border border-red-200 flex items-center justify-center gap-1 min-h-[42px]"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Remove</span>
                      </button>
                    </div>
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
            className="hidden md:block overflow-x-auto"
          >
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="sticky top-0 z-10 text-xs uppercase tracking-wider text-gray-500 border-b-2 border-gray-200 bg-[#F9FAF7]">
                <tr>
                  <th className="py-3.5 px-3 font-extrabold">Medicine</th>
                  <th className="py-3.5 px-3 font-extrabold">Lot #</th>
                  <th className="py-3.5 px-3 font-extrabold">Expiry</th>
                  <th className="py-3.5 px-3 font-extrabold">Retail</th>
                  <th className="py-3.5 px-3 font-extrabold">Clearance</th>
                  <th className="py-3.5 px-3 font-extrabold">Stock (Avail / Held)</th>
                  <th className="py-3.5 px-3 font-extrabold">Status</th>
                  <th className="py-3.5 px-3 font-extrabold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {batches.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-gray-500 font-semibold">
                      No active batches found. Add a batch using the ingestion form above.
                    </td>
                  </tr>
                ) : (
                  batches.map((b) => {
                    const pName = b.product?.name || b.productName || 'Medication';
                    const brand = b.brandName || b.product?.brandName || getDefaultBrandName(pName);
                    const imgSrc = b.imageUrl || getMedicineImage(pName, b.product?.categoryCode);
                    return (
                      <tr key={b.id} className="hover:bg-[#F9FAF7] transition-colors">
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-3">
                            <div className="w-14 h-12 rounded-xl border border-gray-200 p-1 bg-white shrink-0 flex items-center justify-center overflow-hidden">
                              <img
                                src={imgSrc}
                                alt={pName}
                                className="w-full h-full object-contain rounded"
                              />
                            </div>
                            <div>
                              <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded mb-0.5">
                                Brand: {brand}
                              </span>
                              <div className="font-extrabold text-[#12263F]">{pName}</div>
                              <div className="text-xs text-gray-500 font-medium">{b.product?.dosageForm || 'Oral'}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 font-mono font-bold text-gray-700">{b.batchLot}</td>
                        <td className="py-3.5 px-3">
                          <div className="font-mono font-bold text-[#12263F]">{b.expiryDate}</div>
                          {typeof b.daysToExpiry === 'number' && (
                            <div className="text-xs font-bold text-emerald-800">{b.daysToExpiry} days left</div>
                          )}
                        </td>
                        <td className="py-3.5 px-3 font-mono text-gray-500 line-through">
                          ${b.initialPrice?.toFixed(2)}
                        </td>
                        <td className="py-3.5 px-3">
                          <span className="font-mono font-black text-base text-emerald-800">
                            ${b.currentDiscountPrice?.toFixed(2)}
                          </span>
                          {b.discountRate && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 font-mono text-[10px] font-black">
                              -{Math.round(b.discountRate * 100)}%
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 font-mono">
                          <span className="text-emerald-800 font-black">{b.availableStock} avail</span>
                          <span className="text-gray-400"> • </span>
                          <span className="text-amber-800 font-bold">{b.heldStock || 0} held</span>
                        </td>
                        <td className="py-3.5 px-3">
                          <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300">
                            {b.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => handleRemoveBatch(b.id)}
                              title="Withdraw batch from marketplace"
                              className="p-2 rounded-lg text-gray-400 hover:text-red-700 hover:bg-red-50 transition-colors inline-flex items-center justify-center min-w-[36px] min-h-[36px]"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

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
