'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Navbar from '../../components/Navbar';
import { 
  Store, 
  PlusCircle, 
  BarChart3, 
  Sparkles, 
  CheckCircle2, 
  AlertTriangle, 
  ShieldCheck, 
  Trash2, 
  Boxes, 
  TrendingUp, 
  RefreshCw,
  Clock,
  DollarSign
} from 'lucide-react';
import { api, getStoredToken } from '../../lib/api';

// Seed product definitions for quick selection
const PRODUCTS_CATALOG = [
  {
    id: 'f1a2b3c4-0001-4000-8000-000000000001',
    name: 'Paracetamol 500mg Tablets (Box of 100)',
    categoryCode: 'CAT_A',
    categoryName: 'Oral OTC',
    cutoffDays: 30,
    baseRetailPrice: 3.50,
  },
  {
    id: 'f1a2b3c4-0002-4000-8000-000000000002',
    name: 'Amoxicillin Trihydrate 500mg (Box of 20)',
    categoryCode: 'CAT_A',
    categoryName: 'Oral OTC',
    cutoffDays: 30,
    baseRetailPrice: 8.00,
  },
  {
    id: 'f1a2b3c4-0003-4000-8000-000000000003',
    name: 'Omeprazole 20mg Delayed-Release (Box of 28)',
    categoryCode: 'CAT_A',
    categoryName: 'Oral OTC',
    cutoffDays: 30,
    baseRetailPrice: 6.50,
  },
  {
    id: 'f1a2b3c4-0005-4000-8000-000000000005',
    name: 'Ofloxacin Ophthalmic Solution 0.3% (5ml)',
    categoryCode: 'CAT_B',
    categoryName: 'Ophthalmic / Otic Drops',
    cutoffDays: 60,
    baseRetailPrice: 7.20,
  },
  {
    id: 'f1a2b3c4-0007-4000-8000-000000000007',
    name: 'Hydrocortisone Cream 1% (15g tube)',
    categoryCode: 'CAT_C',
    categoryName: 'Topical & Derm',
    cutoffDays: 14,
    baseRetailPrice: 4.80,
  },
  {
    id: 'f1a2b3c4-0009-4000-8000-000000000009',
    name: 'Povidone Iodine Antiseptic Solution 10% (30ml)',
    categoryCode: 'CAT_D',
    categoryName: 'Single-Dose / First Aid',
    cutoffDays: 7,
    baseRetailPrice: 2.50,
  },
];

export default function MerchantDashboardPage() {
  // Ingestion form state
  const [selectedProductId, setSelectedProductId] = useState<string>(PRODUCTS_CATALOG[0].id);
  const [batchLot, setBatchLot] = useState<string>('LOT-2026-PP1');
  const [expiryDate, setExpiryDate] = useState<string>(() => {
    // Default 45 days from today
    const d = new Date();
    d.setDate(d.getDate() + 45);
    return d.toISOString().split('T')[0];
  });
  const [stockCount, setStockCount] = useState<number>(10);
  const [unitCost, setUnitCost] = useState<number>(1.20);

  // Form submission & feedback
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [ingestSuccess, setIngestSuccess] = useState<any | null>(null);
  const [ingestError, setIngestError] = useState<string | null>(null);

  // Inventory batches list
  const [batches, setBatches] = useState<any[]>([]);
  const [loadingBatches, setLoadingBatches] = useState<boolean>(false);

  // Active selected product
  const activeProduct = useMemo(
    () => PRODUCTS_CATALOG.find((p) => p.id === selectedProductId) || PRODUCTS_CATALOG[0],
    [selectedProductId]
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

    return {
      remainingDays,
      cutoff,
      isApproved,
      discountRate,
      calculatedPrice,
      estimatedMargin,
    };
  }, [expiryDate, activeProduct, unitCost]);

  // Load store batches
  const loadBatches = async () => {
    setLoadingBatches(true);
    try {
      let isStaff = false;
      const token = getStoredToken();
      if (token) {
        try {
          const profile = await api.getProfile();
          if (profile.role === 'PHARMACY_STAFF' || profile.role === 'ADMIN') {
            isStaff = true;
          }
        } catch {
          isStaff = false;
        }
      }
      if (!isStaff) {
        await api.login('staff.store1@medrescue.app', 'Password@123456');
      }
      const res = await api.getBatches();
      setBatches(res.batches || []);
    } catch (err) {
      console.error('Failed to load batches:', err);
    } finally {
      setLoadingBatches(false);
    }
  };

  useEffect(() => {
    loadBatches();
  }, []);

  // Submit batch ingestion
  const handleSubmitBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!preview.isApproved) {
      alert('Cannot ingest batch: Violates TSSG safety threshold.');
      return;
    }

    setSubmitting(true);
    setIngestSuccess(null);
    setIngestError(null);

    try {
      if (!getStoredToken()) {
        await api.login('staff.store1@medrescue.app', 'Password@123456');
      }

      const res = await api.ingestBatch({
        productId: selectedProductId,
        batchLot,
        expiryDate,
        stockCount,
        unitCost,
      });

      setIngestSuccess(res);
      loadBatches();
      // Generate next lot number
      setBatchLot(`LOT-2026-PP${Math.floor(Math.random() * 900 + 100)}`);
    } catch (err: any) {
      setIngestError(err.message || 'Ingestion failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0b0f19]">
      <Navbar radius={5000} onRadiusChange={() => {}} userCoords={{ lat: 11.5683, lng: 104.9212 }} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-black text-slate-100">
                Pharmacy Staff & Waste Dashboard
              </h1>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-800/80">
                Staff Station
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Central Community Pharmacy (Lic: LIC-KH-PP-001) • 123 Monivong Blvd
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-emerald-400 bg-emerald-950/60 border border-emerald-800/80 px-3 py-1.5 rounded-xl flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>96.0% Reliability Tier</span>
            </span>
          </div>
        </div>

        {/* 4 Waste Divergence Analytics Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 shadow-lg relative overflow-hidden">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span className="font-semibold uppercase tracking-wider">Chemical Waste Diverted</span>
              <Boxes className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-3xl font-extrabold text-slate-100 font-mono">48.5 kg</div>
            <div className="text-[11px] text-emerald-400 mt-1 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" />
              <span>+12.4% vs last month</span>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 shadow-lg relative overflow-hidden">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span className="font-semibold uppercase tracking-wider">Revenue Recovered</span>
              <DollarSign className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="text-3xl font-extrabold text-cyan-400 font-mono">$1,420.50</div>
            <div className="text-[11px] text-slate-400 mt-1">Salvaged from clearance batches</div>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 shadow-lg relative overflow-hidden">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span className="font-semibold uppercase tracking-wider">Store Reliability Ratio</span>
              <ShieldCheck className="w-4 h-4 text-teal-400" />
            </div>
            <div className="text-3xl font-extrabold text-teal-300 font-mono">96.2%</div>
            <div className="text-[11px] text-slate-400 mt-1">Weighted 20% in PostGIS Ranking</div>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 shadow-lg relative overflow-hidden">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span className="font-semibold uppercase tracking-wider">Active Holds at Counter</span>
              <Clock className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-3xl font-extrabold text-amber-400 font-mono">3 Items</div>
            <div className="text-[11px] text-amber-300/80 mt-1">In 120-minute physical hold basket</div>
          </div>
        </div>

        {/* Ingestion Form & TSSG Gatekeeper Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Batch Ingestion Form (Left 7 Cols) */}
          <div className="lg:col-span-7 rounded-3xl bg-slate-900/80 border border-slate-800 p-6 sm:p-7 shadow-xl">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                <PlusCircle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-bold text-lg text-slate-100">
                  Ingest Near-Expiry Inventory Batch
                </h2>
                <p className="text-xs text-slate-400">
                  Real-time TSSG Regulatory Safety Verification & Dynamic Pricing
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitBatch} className="space-y-4">
              {/* Product Selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Select Registered Pharmaceutical Product
                </label>
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 font-medium focus:border-cyan-500 focus:outline-none"
                >
                  {PRODUCTS_CATALOG.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — Retail: ${p.baseRetailPrice.toFixed(2)} ({p.categoryName})
                    </option>
                  ))}
                </select>
              </div>

              {/* Batch / Lot # & Expiration Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Batch / Lot Number
                  </label>
                  <input
                    type="text"
                    required
                    value={batchLot}
                    onChange={(e) => setBatchLot(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 font-mono focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Expiration Date
                  </label>
                  <input
                    type="date"
                    required
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 font-mono focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Stock Units & Unit Acquisition Cost */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Physical Stock Units
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    required
                    value={stockCount}
                    onChange={(e) => setStockCount(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 font-mono focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Unit Cost to Pharmacy ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.10"
                    required
                    value={unitCost}
                    onChange={(e) => setUnitCost(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 font-mono focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={submitting || !preview.isApproved}
                className={`w-full py-3 px-4 rounded-xl text-xs font-bold transition-all shadow-lg ${
                  !preview.isApproved
                    ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                    : 'bg-gradient-to-r from-cyan-500 via-teal-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 shadow-cyan-500/20'
                }`}
              >
                {submitting ? 'Publishing Batch...' : 'Publish Batch to MedRescue Marketplace'}
              </button>
            </form>

            {/* Ingestion Feedback Alerts */}
            {ingestSuccess && (
              <div className="mt-4 p-4 rounded-xl bg-emerald-950/40 border border-emerald-600/50 flex items-start gap-3 text-xs text-emerald-200">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-emerald-300">Batch Ingested Successfully!</span>
                  <div className="mt-0.5 text-slate-300">
                    Listing Price: <span className="font-bold text-emerald-400 font-mono">${ingestSuccess.currentDiscountPrice?.toFixed(2)}</span> ({Math.round(ingestSuccess.discountRate * 100)}% off). Available on public map.
                  </div>
                </div>
              </div>
            )}

            {ingestError && (
              <div className="mt-4 p-4 rounded-xl bg-rose-950/40 border border-rose-600/50 flex items-start gap-3 text-xs text-rose-200">
                <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-rose-300">Ingestion Rejected:</span> {ingestError}
                </div>
              </div>
            )}
          </div>

          {/* TSSG Safety Preview & Pricing Engine (Right 5 Cols) */}
          <div className="lg:col-span-5 rounded-3xl bg-slate-900/40 border border-slate-800 p-6 flex flex-col justify-between space-y-5">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <h3 className="font-bold text-sm uppercase tracking-wider text-slate-200">
                  Algorithmic Engine Live Preview
                </h3>
              </div>

              {/* TSSG Status Card */}
              <div
                className={`p-4 rounded-2xl border ${
                  preview.isApproved
                    ? 'bg-emerald-950/30 border-emerald-800/60'
                    : 'bg-rose-950/30 border-rose-800/60'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-300">TSSG Regulatory Status</span>
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                      preview.isApproved
                        ? 'bg-emerald-900/60 text-emerald-400 border border-emerald-700/60'
                        : 'bg-rose-900/60 text-rose-400 border border-rose-700/60'
                    }`}
                  >
                    {preview.isApproved ? 'Approved' : 'Safety Violation'}
                  </span>
                </div>

                <div className="text-xs text-slate-300 space-y-1">
                  <div>
                    Remaining Shelf Life: <span className="font-bold text-slate-100 font-mono">{preview.remainingDays} days</span>
                  </div>
                  <div>
                    Category Safety Buffer ({activeProduct.categoryName}): <span className="font-bold text-slate-100 font-mono">{preview.cutoff} days</span>
                  </div>
                  <p className="text-[11px] text-slate-400 pt-1 leading-snug">
                    {preview.isApproved
                      ? `Meets the minimum therapeutic course threshold for ${activeProduct.categoryName}.`
                      : `Violates therapeutic duration. Cannot safely dispense with <${preview.cutoff} days shelf-life.`}
                  </p>
                </div>
              </div>

              {/* Dynamic Pricing Calculation Breakdown */}
              <div className="mt-4 p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-3">
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Decay Markdown Formula D(Δt)
                </div>

                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">Base Retail Price:</span>
                  <span className="font-mono text-slate-300 font-bold">${activeProduct.baseRetailPrice.toFixed(2)}</span>
                </div>

                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">Dynamic Markdown Rate:</span>
                  <span className="font-mono text-cyan-400 font-bold">
                    {Math.round(preview.discountRate * 100)}% OFF
                  </span>
                </div>

                <div className="flex justify-between items-center text-xs pt-2 border-t border-slate-800">
                  <span className="text-slate-200 font-bold">Calculated Listing Price:</span>
                  <span className="font-mono text-xl text-emerald-400 font-extrabold">
                    ${preview.calculatedPrice.toFixed(2)}
                  </span>
                </div>

                <div className="flex justify-between items-center text-xs pt-1">
                  <span className="text-slate-400">Net Margin per Unit:</span>
                  <span
                    className={`font-mono font-semibold ${
                      preview.estimatedMargin >= 0 ? 'text-teal-400' : 'text-rose-400'
                    }`}
                  >
                    {preview.estimatedMargin >= 0 ? `+$${preview.estimatedMargin}` : `-$${Math.abs(preview.estimatedMargin)}`}
                  </span>
                </div>
              </div>
            </div>

            <div className="text-[11px] text-slate-500 text-center leading-relaxed">
              MedRescue automated markdown curves protect pharmacy margin while ensuring rapid clearance prior to terminal expiry.
            </div>
          </div>
        </div>

        {/* Active Store Inventory Table */}
        <div className="rounded-3xl bg-slate-900/60 border border-slate-800 p-6 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-base text-slate-100">Active Near-Expiry Inventory</h3>
              <p className="text-xs text-slate-400">Batches currently listed on the public clearance marketplace</p>
            </div>
            <button
              onClick={loadBatches}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-cyan-400 bg-slate-800 hover:bg-slate-750 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingBatches ? 'animate-spin' : ''}`} />
              <span>Refresh Table</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-3">Batch Lot #</th>
                  <th className="py-3 px-3">Product Name</th>
                  <th className="py-3 px-3">Expiry Date</th>
                  <th className="py-3 px-3">Retail Price</th>
                  <th className="py-3 px-3">Discount Price</th>
                  <th className="py-3 px-3">Stock (Avail / Held)</th>
                  <th className="py-3 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-200">
                {batches.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      No active batches found. Ingest your first batch using the form above.
                    </td>
                  </tr>
                ) : (
                  batches.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-cyan-400">{b.batchLot}</td>
                      <td className="py-3 px-3 font-medium text-slate-100">{b.product?.name || 'Medication'}</td>
                      <td className="py-3 px-3 font-mono text-slate-300">{b.expiryDate}</td>
                      <td className="py-3 px-3 font-mono text-slate-400">${b.initialPrice?.toFixed(2)}</td>
                      <td className="py-3 px-3 font-mono font-bold text-emerald-400">
                        ${b.currentDiscountPrice?.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 font-mono">
                        <span className="text-emerald-400 font-bold">{b.availableStock}</span>
                        <span className="text-slate-500"> / </span>
                        <span className="text-amber-400">{b.heldStock} held</span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950 text-emerald-400 border border-emerald-800/60">
                          {b.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
