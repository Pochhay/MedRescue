'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '../../components/Navbar';
import {
  ShieldCheck,
  Store,
  FileSpreadsheet,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertOctagon,
  Clock,
  Boxes,
  FileCheck2,
  Scale,
  Users,
  Award,
  Zap,
  PlusCircle,
  MapPin,
  FileBadge
} from 'lucide-react';
import { api, getStoredUser, getMedicineImage, getDefaultBrandName } from '../../lib/api';

const DISTRICT_COORDS_PRESETS = [
  { label: 'Daun Penh (Central Phnom Penh)', lat: 11.5683, lng: 104.9212, addressHint: '#168 Preah Norodom Blvd, Daun Penh, Phnom Penh' },
  { label: 'BKK1 / Chamkarmon', lat: 11.5515, lng: 104.9282, addressHint: '#42 Street 306, Boeung Keng Kang 1, Phnom Penh' },
  { label: 'Tuol Kork', lat: 11.5762, lng: 104.8998, addressHint: '#85 Street 315, Boeung Kak 2, Tuol Kork, Phnom Penh' },
  { label: 'Sen Sok', lat: 11.5892, lng: 104.8854, addressHint: '#22 Street 1986, Phnom Penh Thmey, Sen Sok, Phnom Penh' },
  { label: 'Russey Keo / AUPP Area', lat: 11.6158, lng: 104.9015, addressHint: '#278H Street 201R, Kilolekha 6, Russey Keo, Phnom Penh' },
];

export default function RegulatorPortalPage() {
  const router = useRouter();
  const [roleChecked, setRoleChecked] = useState<boolean>(false);

  // Enforce strict role separation: only ADMIN may access Regulator Portal
  useEffect(() => {
    const checkRole = () => {
      const u = getStoredUser();
      if (!u) {
        router.replace('/login');
        return;
      }
      if (u.role === 'STORE_STAFF' || u.role === 'PHARMACY_STAFF') {
        router.replace('/merchant');
        return;
      }
      if (u.role !== 'ADMIN') {
        router.replace('/');
        return;
      }
      setRoleChecked(true);
    };
    checkRole();
    window.addEventListener('medrescue-auth-change', checkRole);
    return () => window.removeEventListener('medrescue-auth-change', checkRole);
  }, [router]);

  const [data, setData] = useState<{
    stores: any[];
    auditLogs: any[];
    batches: any[];
    categories: any[];
    users: any[];
  }>({
    stores: [],
    auditLogs: [],
    batches: [],
    categories: [],
    users: [],
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [sweeping, setSweeping] = useState<boolean>(false);

  // Form 1 State: Register MoH-Verified Pharmacy Store
  const [storeName, setStoreName] = useState<string>('');
  const [licenseNumber, setLicenseNumber] = useState<string>('LIC-KH-PP-004');
  const [licenseCertRef, setLicenseCertRef] = useState<string>('DDF-CERT-2026-8841');
  const [storeAddress, setStoreAddress] = useState<string>('#22 Street 1986, Phnom Penh Thmey, Sen Sok, Phnom Penh');
  const [storePhone, setStorePhone] = useState<string>('+855 23 880 404');
  const [storeLat, setStoreLat] = useState<number>(11.5892);
  const [storeLng, setStoreLng] = useState<number>(104.8854);
  const [mohVerifiedChecked, setMohVerifiedChecked] = useState<boolean>(true);
  const [submittingStore, setSubmittingStore] = useState<boolean>(false);

  // Form 2 State: Add New TSSG Medicine Category
  const [catCode, setCatCode] = useState<string>('CAT_E');
  const [catName, setCatName] = useState<string>('');
  const [courseDays, setCourseDays] = useState<number>(10);
  const [bufferDays, setBufferDays] = useState<number>(15);
  const [catDescription, setCatDescription] = useState<string>('');
  const [submittingCat, setSubmittingCat] = useState<boolean>(false);

  const loadOverview = async () => {
    setLoading(true);
    try {
      const res = await api.getRegulatorOverview();
      setData({
        stores: res.stores || [],
        auditLogs: res.auditLogs || [],
        batches: res.batches || [],
        categories: res.categories || [],
        users: res.users || [],
      });
    } catch (err) {
      console.error('Failed to load regulator overview:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!roleChecked) return;
    loadOverview();
  }, [roleChecked]);

  const showNotice = (msg: string) => {
    setErrorBanner(null);
    setActionBanner(msg);
    setTimeout(() => setActionBanner(null), 5000);
  };

  const showError = (msg: string) => {
    setActionBanner(null);
    setErrorBanner(msg);
    setTimeout(() => setErrorBanner(null), 5000);
  };

  // Register a new MoH-verified pharmacy store
  const handleRegisterStore = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = storeName.trim();
    const cleanLicense = licenseNumber.trim().toUpperCase();
    const cleanAddress = storeAddress.trim();

    if (!cleanName || !cleanLicense || !cleanAddress) {
      showError('Please fill in the Pharmacy Name, MoH License Number, and Street Address.');
      return;
    }

    if (!mohVerifiedChecked) {
      showError('Regulatory Requirement: You must certify that the pharmacy MoH license has been verified before onboarding.');
      return;
    }

    if (data.stores.some((s) => s.licenseNumber?.toUpperCase() === cleanLicense)) {
      showError(`MoH License ${cleanLicense} is already registered to another pharmacy on the platform.`);
      return;
    }

    setSubmittingStore(true);
    try {
      const created = await api.createRegulatorStore({
        name: cleanName,
        licenseNumber: cleanLicense,
        licensePdfUrl: licenseCertRef.trim() || undefined,
        address: cleanAddress,
        phone: storePhone.trim() || '+855 23 880 990',
        latitude: Number(storeLat),
        longitude: Number(storeLng),
        isVerified: true,
        fulfillmentReliability: 0.95,
      });

      setData((prev) => ({
        ...prev,
        stores: [...prev.stores, created],
      }));

      // Advance default license number for next entry
      const nextNum = data.stores.length + 2;
      setStoreName('');
      setLicenseNumber(`LIC-KH-PP-00${nextNum}`);
      setLicenseCertRef(`DDF-CERT-2026-${Math.floor(1000 + Math.random() * 9000)}`);
      showNotice(
        `MoH Pharmacy Registered & Verified: "${created.name}" (${created.licenseNumber}) is now authorized on the PostGIS marketplace.`
      );
    } catch (err: any) {
      showError(err.message || 'Failed to register pharmacy store.');
    } finally {
      setSubmittingStore(false);
    }
  };

  // Add or update a TSSG Medicine Category
  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawCode = catCode.trim().toUpperCase().replace(/\s+/g, '_');
    const normalizedCode = rawCode.startsWith('CAT_') ? rawCode : `CAT_${rawCode}`;
    const cleanName = catName.trim();
    const totalCutoffDays = Math.max(1, Number(courseDays) + Number(bufferDays));

    if (!rawCode || !cleanName) {
      showError('Please provide both a Category Code (e.g. CAT_E) and Category Name.');
      return;
    }

    setSubmittingCat(true);
    try {
      const desc =
        catDescription.trim() ||
        `Requires minimum ${totalCutoffDays}d remaining shelf-life (${courseDays}d treatment course + ${bufferDays}d safety buffer).`;

      const created = await api.createRegulatorCategory({
        code: normalizedCode,
        name: cleanName,
        defaultSafetyDays: totalCutoffDays,
        description: desc,
      });

      setData((prev) => {
        const filtered = prev.categories.filter((c) => c.code !== created.code);
        return {
          ...prev,
          categories: [...filtered, created],
        };
      });

      // Suggest next category letter
      const nextChar = String.fromCharCode(65 + data.categories.length + 1);
      setCatCode(`CAT_${nextChar}`);
      setCatName('');
      setCatDescription('');
      showNotice(
        `TSSG Category Published: ${created.code} (${created.name}) with mandatory ${created.defaultSafetyDays}-day safety cutoff is now active across the platform.`
      );
    } catch (err: any) {
      showError(err.message || 'Failed to create medicine category.');
    } finally {
      setSubmittingCat(false);
    }
  };

  const handleToggleStoreVerify = async (storeId: string, currentVerified: boolean, storeName: string) => {
    const nextState = !currentVerified;
    await api.toggleStoreVerify(storeId, nextState);
    setData((prev) => ({
      ...prev,
      stores: prev.stores.map((s) => (s.id === storeId ? { ...s, isVerified: nextState } : s)),
    }));
    showNotice(
      nextState
        ? `MoH License Approved: ${storeName} is now authorized to list clearance medicines.`
        : `MoH License Suspended: ${storeName} batches are now hidden from the public marketplace.`
    );
  };

  const handleToggleBatchStatus = async (batchId: string, currentStatus: string, productName: string) => {
    const nextStatus = currentStatus === 'ACTIVE' ? 'DELISTED_EXPIRED' : 'ACTIVE';
    await api.setBatchStatus(batchId, nextStatus);
    setData((prev) => ({
      ...prev,
      batches: prev.batches.map((b) => (b.id === batchId ? { ...b, status: nextStatus } : b)),
    }));
    showNotice(
      nextStatus === 'DELISTED_EXPIRED'
        ? `Regulatory Recall: ${productName} batch delisted from public marketplace.`
        : `Batch Restored: ${productName} re-approved for public clearance.`
    );
  };

  const handleRunLeaseSweep = async () => {
    setSweeping(true);
    try {
      const res = await api.triggerLeaseSweep();
      await loadOverview();
      showNotice(
        `PostgreSQL SKIP LOCKED Worker Executed: Reclaimed ${res.reclaimedCount ?? 0} expired 120-minute holds.`
      );
    } finally {
      setSweeping(false);
    }
  };

  const handleExportAuditCsv = () => {
    const escapeCsvCell = (value: unknown): string => {
      const raw = String(value ?? '');
      // Defend against CSV/Excel formula injection (DDE)
      const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
      return `"${neutralized.replace(/"/g, '""')}"`;
    };

    const headers = [
      'Timestamp',
      'ReservationID',
      'Pharmacy',
      'ProductName',
      'BrandName',
      'MoHRegistrationID',
      'BatchLot',
      'ExpiryDate',
      'DaysToExpiryAtPickup',
      'Action',
    ];
    const rows = data.auditLogs.map((log) => [
      escapeCsvCell(log.timestamp),
      escapeCsvCell(log.reservationId),
      escapeCsvCell(log.storeName || ''),
      escapeCsvCell(log.productName || ''),
      escapeCsvCell(log.brandName || getDefaultBrandName(log.productName)),
      escapeCsvCell(log.registrationId),
      escapeCsvCell(log.batchLot),
      escapeCsvCell(log.expiryDate),
      escapeCsvCell(log.daysToExpiryAtPickup),
      escapeCsvCell(log.action),
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `medrescue-moh-compliance-ledger-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotice('Exported MoH Compliance Audit Ledger to CSV.');
  };

  const verifiedStoreCount = data.stores.filter((s) => s.isVerified).length;
  const activeBatchCount = data.batches.filter((b) => b.status === 'ACTIVE').length;

  if (!roleChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F9FAF7] text-[#12263F]">
        <div className="text-sm font-bold text-gray-500">Verifying MoH regulator authorization...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F9FAF7] text-[#12263F]">
      <Navbar
        radius={5000}
        onRadiusChange={() => {}}
        userCoords={{ lat: 11.5683, lng: 104.9212 }}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Top Regulator Header Banner */}
        <div className="bg-white border-2 border-gray-300 rounded-2xl p-5 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 border border-emerald-300 flex items-center justify-center text-emerald-800 shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-[#12263F]">
                  Platform Regulator &amp; MoH Compliance Portal
                </h1>
                <span className="text-xs font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300">
                  Department of Drugs &amp; Food (DDF)
                </span>
              </div>
              <p className="text-xs sm:text-sm text-gray-600 font-medium mt-0.5">
                License verification, TSSG therapeutic safety enforcement, emergency batch recalls &amp; immutable counter dispensing audit ledger
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleRunLeaseSweep}
              disabled={sweeping}
              className="px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border-2 border-amber-300 text-xs font-extrabold flex items-center gap-1.5 transition-colors min-h-[44px]"
            >
              <Zap className="w-4 h-4 text-amber-800" />
              <span>{sweeping ? 'Running Sweep...' : 'Run SKIP LOCKED Lease Sweep'}</span>
            </button>

            <button
              onClick={handleExportAuditCsv}
              className="px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-2xs transition-colors min-h-[44px]"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export MoH Audit CSV</span>
            </button>

            <button
              onClick={loadOverview}
              className="px-3.5 py-2.5 rounded-xl bg-[#F4F5F2] hover:bg-gray-200 text-[#12263F] border border-gray-300 text-xs font-extrabold flex items-center gap-1.5 transition-colors min-h-[44px]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Action & Error Feedback Banners */}
        {actionBanner && (
          <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-400 text-emerald-950 text-xs sm:text-sm font-extrabold flex items-center gap-2.5 shadow-xs animate-in fade-in">
            <CheckCircle2 className="w-5 h-5 text-emerald-800 shrink-0" />
            <span>{actionBanner}</span>
          </div>
        )}

        {errorBanner && (
          <div className="p-4 rounded-2xl bg-red-50 border-2 border-red-400 text-red-950 text-xs sm:text-sm font-extrabold flex items-center gap-2.5 shadow-xs animate-in fade-in">
            <AlertOctagon className="w-5 h-5 text-red-700 shrink-0" />
            <span>{errorBanner}</span>
          </div>
        )}

        {/* 4 Key Regulatory Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="clarity-card p-5 bg-white">
            <div className="flex items-center justify-between text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
              <span>MoH Verified Pharmacies</span>
              <Store className="w-4 h-4 text-emerald-800" />
            </div>
            <div className="text-3xl font-black text-[#12263F] font-mono">
              {verifiedStoreCount} / {data.stores.length}
            </div>
            <div className="text-xs font-bold text-emerald-800 mt-1">
              Authorized for PostGIS discovery
            </div>
          </div>

          <div className="clarity-card p-5 bg-white">
            <div className="flex items-center justify-between text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
              <span>Active Compliant Batches</span>
              <Boxes className="w-4 h-4 text-emerald-800" />
            </div>
            <div className="text-3xl font-black text-emerald-800 font-mono">
              {activeBatchCount}
            </div>
            <div className="text-xs font-semibold text-gray-600 mt-1">
              Passing TSSG shelf-life gatekeeper
            </div>
          </div>

          <div className="clarity-card p-5 bg-white">
            <div className="flex items-center justify-between text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
              <span>Counter Dispensing Audits</span>
              <FileCheck2 className="w-4 h-4 text-emerald-800" />
            </div>
            <div className="text-3xl font-black text-[#12263F] font-mono">
              {data.auditLogs.length}
            </div>
            <div className="text-xs font-semibold text-gray-600 mt-1">
              Append-only HMAC-SHA256 ledger
            </div>
          </div>

          <div className="clarity-card p-5 bg-white">
            <div className="flex items-center justify-between text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
              <span>TSSG Safety Categories</span>
              <Scale className="w-4 h-4 text-emerald-800" />
            </div>
            <div className="text-3xl font-black text-[#12263F] font-mono">
              {data.categories.length || 4} Tiers
            </div>
            <div className="text-xs font-semibold text-gray-600 mt-1">
              Statutory shelf-life cutoffs
            </div>
          </div>
        </div>

        {/* REGULATORY AUTHORING FORMS: 1. Add MoH-Verified Pharmacy Store | 2. Add Medicine Category */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* FORM A: Register New Pharmacy Store (MoH Verified License Required) */}
          <div className="lg:col-span-7 clarity-card bg-white p-5 sm:p-6">
            <div className="flex items-center gap-3 mb-4 pb-3 border-b border-gray-200">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 border border-emerald-300 flex items-center justify-center text-emerald-800 shrink-0">
                <Store className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-black text-base sm:text-lg text-[#12263F]">
                    Register New Pharmacy Store on Platform
                  </h2>
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300">
                    MoH DDF License Required
                  </span>
                </div>
                <p className="text-xs text-gray-600 font-medium">
                  Onboard a licensed pharmacy into the PostGIS spatial registry after verifying its Ministry of Health permit
                </p>
              </div>
            </div>

            <form onSubmit={handleRegisterStore} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="reg-store-name" className="block text-xs font-extrabold text-[#12263F] mb-1">
                    1. Pharmacy Store Name *
                  </label>
                  <input
                    id="reg-store-name"
                    type="text"
                    required
                    placeholder="e.g. Sen Sok Community Pharmacy"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9FAF7] border-2 border-gray-300 text-sm text-[#12263F] font-bold focus:border-emerald-800 focus:bg-white focus:outline-none min-h-[46px]"
                  />
                </div>

                <div>
                  <label htmlFor="reg-license-num" className="block text-xs font-extrabold text-[#12263F] mb-1">
                    2. MoH Pharmacy License # *
                  </label>
                  <input
                    id="reg-license-num"
                    type="text"
                    required
                    placeholder="e.g. LIC-KH-PP-004"
                    value={licenseNumber}
                    onChange={(e) => setLicenseNumber(e.target.value.toUpperCase())}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9FAF7] border-2 border-gray-300 text-sm text-[#12263F] font-mono font-bold focus:border-emerald-800 focus:bg-white focus:outline-none min-h-[46px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="reg-cert-ref" className="block text-xs font-extrabold text-[#12263F] mb-1">
                    3. MoH DDF Certificate ID *
                  </label>
                  <input
                    id="reg-cert-ref"
                    type="text"
                    required
                    placeholder="e.g. DDF-CERT-2026-8841"
                    value={licenseCertRef}
                    onChange={(e) => setLicenseCertRef(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9FAF7] border-2 border-gray-300 text-sm text-[#12263F] font-mono font-bold focus:border-emerald-800 focus:bg-white focus:outline-none min-h-[46px]"
                  />
                </div>

                <div>
                  <label htmlFor="reg-store-phone" className="block text-xs font-extrabold text-[#12263F] mb-1">
                    4. Pharmacist Contact Phone *
                  </label>
                  <input
                    id="reg-store-phone"
                    type="text"
                    required
                    placeholder="+855 23 880 404"
                    value={storePhone}
                    onChange={(e) => setStorePhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9FAF7] border-2 border-gray-300 text-sm text-[#12263F] font-bold focus:border-emerald-800 focus:bg-white focus:outline-none min-h-[46px]"
                  />
                </div>
              </div>

              {/* District Quick Preset + Street Address */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5">
                  <label htmlFor="reg-district-preset" className="block text-xs font-extrabold text-[#12263F] mb-1">
                    5. Phnom Penh District Preset
                  </label>
                  <select
                    id="reg-district-preset"
                    onChange={(e) => {
                      const preset = DISTRICT_COORDS_PRESETS[Number(e.target.value)];
                      if (preset) {
                        setStoreLat(preset.lat);
                        setStoreLng(preset.lng);
                        setStoreAddress(preset.addressHint);
                      }
                    }}
                    defaultValue="3"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F9FAF7] border-2 border-gray-300 text-xs sm:text-sm text-[#12263F] font-bold focus:border-emerald-800 focus:bg-white focus:outline-none min-h-[46px]"
                  >
                    {DISTRICT_COORDS_PRESETS.map((p, idx) => (
                      <option key={p.label} value={idx}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-7">
                  <label htmlFor="reg-store-address" className="block text-xs font-extrabold text-[#12263F] mb-1">
                    6. Verified Street Address *
                  </label>
                  <input
                    id="reg-store-address"
                    type="text"
                    required
                    placeholder="#22 Street 1986, Sen Sok, Phnom Penh"
                    value={storeAddress}
                    onChange={(e) => setStoreAddress(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9FAF7] border-2 border-gray-300 text-sm text-[#12263F] font-bold focus:border-emerald-800 focus:bg-white focus:outline-none min-h-[46px]"
                  />
                </div>
              </div>

              {/* PostGIS Coordinates */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-store-lat" className="block text-xs font-extrabold text-[#12263F] mb-1">
                    PostGIS Latitude (°N)
                  </label>
                  <input
                    id="reg-store-lat"
                    type="number"
                    step="0.0001"
                    required
                    value={storeLat}
                    onChange={(e) => setStoreLat(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#F9FAF7] border-2 border-gray-300 text-xs sm:text-sm text-[#12263F] font-mono font-bold focus:border-emerald-800 focus:bg-white focus:outline-none min-h-[44px]"
                  />
                </div>
                <div>
                  <label htmlFor="reg-store-lng" className="block text-xs font-extrabold text-[#12263F] mb-1">
                    PostGIS Longitude (°E)
                  </label>
                  <input
                    id="reg-store-lng"
                    type="number"
                    step="0.0001"
                    required
                    value={storeLng}
                    onChange={(e) => setStoreLng(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#F9FAF7] border-2 border-gray-300 text-xs sm:text-sm text-[#12263F] font-mono font-bold focus:border-emerald-800 focus:bg-white focus:outline-none min-h-[44px]"
                  />
                </div>
              </div>

              {/* Mandatory MoH Verification Attestation */}
              <label className="flex items-start gap-3 p-3.5 rounded-xl bg-emerald-50/80 border-2 border-emerald-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mohVerifiedChecked}
                  onChange={(e) => setMohVerifiedChecked(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-emerald-800 rounded shrink-0"
                />
                <span className="text-xs font-bold text-emerald-950 leading-snug">
                  <strong>MoH License Verification Attestation (Required):</strong> I certify that this pharmacy holds a valid Ministry of Health (DDF) operating license and is authorized to publish near-expiry medicines on MedRescue.
                </span>
              </label>

              <button
                type="submit"
                disabled={submittingStore}
                className="w-full py-3 px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-xs transition-all min-h-[48px]"
              >
                <PlusCircle className="w-4 h-4" />
                <span>
                  {submittingStore
                    ? 'Registering Pharmacy Store...'
                    : 'Verify MoH License & Add Pharmacy Store'}
                </span>
              </button>
            </form>
          </div>

          {/* FORM B: Add New Medicine Category (TSSG Safety Cutoff Rule) */}
          <div className="lg:col-span-5 clarity-card bg-white p-5 sm:p-6">
            <div className="flex items-center gap-3 mb-4 pb-3 border-b border-gray-200">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 border border-emerald-300 flex items-center justify-center text-emerald-800 shrink-0">
                <Scale className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-black text-base sm:text-lg text-[#12263F]">
                    Add Medicine Category
                  </h2>
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300">
                    TSSG Gatekeeper Rule
                  </span>
                </div>
                <p className="text-xs text-gray-600 font-medium">
                  Define a new therapeutic dosage category and its statutory minimum shelf-life cutoff
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateCategory} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-4">
                  <label htmlFor="reg-cat-code" className="block text-xs font-extrabold text-[#12263F] mb-1">
                    1. Category Code *
                  </label>
                  <input
                    id="reg-cat-code"
                    type="text"
                    required
                    placeholder="CAT_E"
                    value={catCode}
                    onChange={(e) => setCatCode(e.target.value.toUpperCase())}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9FAF7] border-2 border-gray-300 text-sm text-[#12263F] font-mono font-bold focus:border-emerald-800 focus:bg-white focus:outline-none min-h-[46px]"
                  />
                </div>

                <div className="sm:col-span-8">
                  <label htmlFor="reg-cat-name" className="block text-xs font-extrabold text-[#12263F] mb-1">
                    2. Therapeutic Category Name *
                  </label>
                  <input
                    id="reg-cat-name"
                    type="text"
                    required
                    placeholder="e.g. Pediatric Oral Syrups & Suspensions"
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9FAF7] border-2 border-gray-300 text-sm text-[#12263F] font-bold focus:border-emerald-800 focus:bg-white focus:outline-none min-h-[46px]"
                  />
                </div>
              </div>

              {/* TSSG Formula Inputs: Course Duration + Safety Buffer = Min Safe Cutoff */}
              <div className="p-3.5 rounded-2xl bg-[#F9FAF7] border-2 border-gray-200 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-[#12263F]">
                    3. TSSG Formula: Δt_safe = Course + Buffer
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-800 text-white font-mono font-black">
                    Cutoff: {Math.max(1, Number(courseDays) + Number(bufferDays))} Days
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-course-days" className="block text-[11px] font-extrabold text-gray-600 mb-1">
                      Course Duration (Days)
                    </label>
                    <input
                      id="reg-course-days"
                      type="number"
                      min="1"
                      max="180"
                      required
                      value={courseDays}
                      onChange={(e) => setCourseDays(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-white border-2 border-gray-300 text-sm text-[#12263F] font-mono font-bold focus:border-emerald-800 focus:outline-none min-h-[44px]"
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-buffer-days" className="block text-[11px] font-extrabold text-gray-600 mb-1">
                      Safety Buffer (Days)
                    </label>
                    <input
                      id="reg-buffer-days"
                      type="number"
                      min="1"
                      max="180"
                      required
                      value={bufferDays}
                      onChange={(e) => setBufferDays(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-white border-2 border-gray-300 text-sm text-[#12263F] font-mono font-bold focus:border-emerald-800 focus:outline-none min-h-[44px]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="reg-cat-desc" className="block text-xs font-extrabold text-[#12263F] mb-1">
                  4. Clinical Safety &amp; Stability Guidelines
                </label>
                <textarea
                  id="reg-cat-desc"
                  rows={2}
                  placeholder="e.g. Liquid pediatric suspensions requiring 10d treatment course + 15d post-opening stability buffer."
                  value={catDescription}
                  onChange={(e) => setCatDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9FAF7] border-2 border-gray-300 text-xs sm:text-sm text-[#12263F] font-semibold focus:border-emerald-800 focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submittingCat}
                className="w-full py-3 px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-xs transition-all min-h-[48px]"
              >
                <PlusCircle className="w-4 h-4" />
                <span>
                  {submittingCat
                    ? 'Publishing Category...'
                    : `Publish Category (${Math.max(1, Number(courseDays) + Number(bufferDays))}d Cutoff)`}
                </span>
              </button>
            </form>
          </div>
        </div>

        {/* SECTION 1: Pharmacy License Verification & PostGIS Reliability Governance */}
        <div className="clarity-card bg-white p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-gray-200">
            <div>
              <h2 className="font-black text-lg text-[#12263F]">
                1. Pharmacy License Verification &amp; Reliability Governance
              </h2>
              <p className="text-xs text-gray-600 font-medium">
                Suspending a pharmacy&apos;s MoH verification immediately removes all of its inventory batches from public PostGIS search results
              </p>
            </div>
          </div>

          {/* Mobile Stacked Cards (< md) */}
          <div className="md:hidden space-y-3">
            {data.stores.map((store) => (
              <div
                key={store.id}
                className="p-4 rounded-2xl bg-[#F9FAF7] border-2 border-gray-200 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-sm text-[#12263F]">{store.name}</div>
                    <div className="text-xs text-gray-500 mt-0.5">{store.address}</div>
                  </div>
                  {store.isVerified ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300 shrink-0">
                      <CheckCircle2 className="w-3 h-3 text-emerald-800" />
                      <span>Verified</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-red-100 text-red-900 border border-red-300 shrink-0">
                      <XCircle className="w-3 h-3 text-red-700" />
                      <span>Suspended</span>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-white border border-gray-200 text-xs">
                  <div>
                    <span className="text-gray-500 font-semibold block">License:</span>
                    <span className="font-mono font-bold text-[#12263F]">{store.licenseNumber}</span>
                  </div>
                  <div>
                    <span className="text-gray-500 font-semibold block">Reliability:</span>
                    <span className="font-mono font-black text-emerald-800">
                      {Math.round((store.fulfillmentReliability || 0.95) * 100)}%
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500 font-semibold block">Catalog:</span>
                    <span className="font-mono font-bold text-[#12263F]">{store.activeBatchCount ?? 0} batches</span>
                  </div>
                </div>

                <button
                  onClick={() => handleToggleStoreVerify(store.id, store.isVerified, store.name)}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-extrabold transition-colors min-h-[42px] ${
                    store.isVerified
                      ? 'bg-white hover:bg-red-50 text-red-700 border-2 border-red-200'
                      : 'bg-emerald-800 hover:bg-emerald-900 text-white'
                  }`}
                >
                  {store.isVerified ? 'Suspend MoH License' : 'Approve MoH License'}
                </button>
              </div>
            ))}
          </div>

          {/* Desktop Table (>= md) */}
          <div
            tabIndex={0}
            role="region"
            aria-label="Pharmacy License Verification Governance"
            className="hidden md:block overflow-x-auto"
          >
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="sticky top-0 z-10 text-xs uppercase tracking-wider text-gray-500 border-b-2 border-gray-200 bg-[#F9FAF7]">
                <tr>
                  <th className="py-3.5 px-3 font-extrabold">Pharmacy Name &amp; Address</th>
                  <th className="py-3.5 px-3 font-extrabold">MoH License #</th>
                  <th className="py-3.5 px-3 font-extrabold">PostGIS Coords</th>
                  <th className="py-3.5 px-3 font-extrabold">Reliability Rel(s)</th>
                  <th className="py-3.5 px-3 font-extrabold">Batches</th>
                  <th className="py-3.5 px-3 font-extrabold">License Status</th>
                  <th className="py-3.5 px-3 font-extrabold text-right">Regulatory Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {data.stores.map((store) => (
                  <tr key={store.id} className="hover:bg-[#F9FAF7] transition-colors">
                    <td className="py-3.5 px-3">
                      <div className="font-extrabold text-[#12263F]">{store.name}</div>
                      <div className="text-xs text-gray-500">{store.address}</div>
                    </td>
                    <td className="py-3.5 px-3 font-mono font-bold text-[#12263F]">
                      {store.licenseNumber}
                    </td>
                    <td className="py-3.5 px-3 font-mono text-xs text-gray-600">
                      {Number(store.latitude).toFixed(4)}, {Number(store.longitude).toFixed(4)}
                    </td>
                    <td className="py-3.5 px-3 font-mono font-black text-emerald-800">
                      {Math.round((store.fulfillmentReliability || 0.95) * 100)}%
                    </td>
                    <td className="py-3.5 px-3 font-mono font-bold text-[#12263F]">
                      {store.activeBatchCount ?? 0} batches
                    </td>
                    <td className="py-3.5 px-3">
                      {store.isVerified ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-800" />
                          <span>MoH Verified</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-red-100 text-red-900 border border-red-300">
                          <XCircle className="w-3.5 h-3.5 text-red-700" />
                          <span>Suspended</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <button
                        onClick={() => handleToggleStoreVerify(store.id, store.isVerified, store.name)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors min-h-[40px] ${
                          store.isVerified
                            ? 'bg-white hover:bg-red-50 text-red-700 border-2 border-red-200'
                            : 'bg-emerald-800 hover:bg-emerald-900 text-white'
                        }`}
                      >
                        {store.isVerified ? 'Suspend License' : 'Approve License'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* SECTION 2: Platform-Wide Batch Inspection & Emergency Recall */}
        <div className="clarity-card bg-white p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-gray-200">
            <div>
              <h2 className="font-black text-lg text-[#12263F]">
                2. Platform-Wide Medicine Batch Inspection &amp; Emergency Recall
              </h2>
              <p className="text-xs text-gray-600 font-medium">
                Inspect store-uploaded packaging photos, brand transparency, and remaining shelf-life across all pharmacies
              </p>
            </div>
          </div>

          {/* Mobile Stacked Cards (< md) */}
          <div className="md:hidden space-y-3">
            {data.batches.slice(0, 15).map((b) => {
              const brand = b.brandName || getDefaultBrandName(b.productName);
              const imgSrc = b.imageUrl || getMedicineImage(b.productName, b.categoryCode);
              return (
                <div
                  key={b.id}
                  className="p-4 rounded-2xl bg-[#F9FAF7] border-2 border-gray-200 space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-16 h-16 rounded-xl border border-gray-200 p-1 bg-white shrink-0 flex items-center justify-center overflow-hidden">
                      <img src={imgSrc} alt={b.productName} className="w-full h-full object-contain rounded" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                          <Award className="w-3 h-3" />
                          <span>Brand: {brand}</span>
                        </span>
                        {b.status === 'ACTIVE' ? (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300">
                            ACTIVE
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-red-100 text-red-900 border border-red-300">
                            {b.status}
                          </span>
                        )}
                      </div>
                      <div className="font-extrabold text-sm text-[#12263F] line-clamp-2">{b.productName}</div>
                      <div className="text-xs text-gray-600 font-semibold mt-0.5">{b.storeName}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-white border border-gray-200 text-xs">
                    <div>
                      <span className="text-gray-500 font-semibold block">Lot / Reg:</span>
                      <span className="font-mono font-bold text-[#12263F]">{b.batchLot}</span>
                    </div>
                    <div>
                      <span className="text-gray-500 font-semibold block">Shelf-Life:</span>
                      <span className="font-mono font-black text-emerald-800">
                        {b.daysToExpiry}d (Min {b.safetyCutoffDays}d)
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500 font-semibold block">Clearance:</span>
                      <span className="font-mono font-black text-emerald-800">
                        ${Number(b.currentDiscountPrice).toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleToggleBatchStatus(b.id, b.status, b.productName)}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-extrabold transition-colors min-h-[42px] ${
                      b.status === 'ACTIVE'
                        ? 'bg-white hover:bg-red-50 text-red-700 border-2 border-red-200'
                        : 'bg-emerald-800 hover:bg-emerald-900 text-white'
                    }`}
                  >
                    {b.status === 'ACTIVE' ? 'Recall / Delist Batch' : 'Restore Batch to Marketplace'}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Desktop Table (>= md) */}
          <div
            tabIndex={0}
            role="region"
            aria-label="Platform-Wide Medicine Batch Inspection"
            className="hidden md:block overflow-x-auto"
          >
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="sticky top-0 z-10 text-xs uppercase tracking-wider text-gray-500 border-b-2 border-gray-200 bg-[#F9FAF7]">
                <tr>
                  <th className="py-3.5 px-3 font-extrabold">Medicine &amp; Brand</th>
                  <th className="py-3.5 px-3 font-extrabold">Pharmacy</th>
                  <th className="py-3.5 px-3 font-extrabold">Lot &amp; MoH Reg</th>
                  <th className="py-3.5 px-3 font-extrabold">Shelf-Life vs Cutoff</th>
                  <th className="py-3.5 px-3 font-extrabold">Clearance</th>
                  <th className="py-3.5 px-3 font-extrabold">Status</th>
                  <th className="py-3.5 px-3 font-extrabold text-right">Recall Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {data.batches.slice(0, 15).map((b) => {
                  const brand = b.brandName || getDefaultBrandName(b.productName);
                  const imgSrc = b.imageUrl || getMedicineImage(b.productName, b.categoryCode);
                  return (
                    <tr key={b.id} className="hover:bg-[#F9FAF7] transition-colors">
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-3">
                          <div className="w-14 h-12 rounded-xl border border-gray-200 p-1 bg-white shrink-0 flex items-center justify-center overflow-hidden">
                            <img src={imgSrc} alt={b.productName} className="w-full h-full object-contain rounded" />
                          </div>
                          <div>
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded mb-0.5">
                              <Award className="w-3 h-3" />
                              <span>Brand: {brand}</span>
                            </span>
                            <div className="font-extrabold text-[#12263F]">{b.productName}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 font-bold text-[#12263F]">{b.storeName}</td>
                      <td className="py-3.5 px-3 font-mono text-xs">
                        <div className="font-bold text-[#12263F]">{b.batchLot}</div>
                        <div className="text-gray-500">{b.registrationId}</div>
                      </td>
                      <td className="py-3.5 px-3 font-mono text-xs">
                        <div className="font-black text-emerald-800">{b.daysToExpiry}d remaining</div>
                        <div className="text-gray-500">
                          {b.categoryCode} (Min {b.safetyCutoffDays}d)
                        </div>
                      </td>
                      <td className="py-3.5 px-3 font-mono font-black text-emerald-800">
                        ${Number(b.currentDiscountPrice).toFixed(2)}
                      </td>
                      <td className="py-3.5 px-3">
                        {b.status === 'ACTIVE' ? (
                          <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300">
                            ACTIVE
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-red-100 text-red-900 border border-red-300">
                            {b.status}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        <button
                          onClick={() => handleToggleBatchStatus(b.id, b.status, b.productName)}
                          className={`px-3 py-2 rounded-xl text-xs font-extrabold transition-colors min-h-[38px] ${
                            b.status === 'ACTIVE'
                              ? 'bg-white hover:bg-red-50 text-red-700 border-2 border-red-200'
                              : 'bg-emerald-800 hover:bg-emerald-900 text-white'
                          }`}
                        >
                          {b.status === 'ACTIVE' ? 'Recall / Delist' : 'Restore Batch'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* SECTION 3: Immutable MoH Counter Dispensing Audit Ledger */}
        <div className="clarity-card bg-white p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-gray-200">
            <div>
              <h2 className="font-black text-lg text-[#12263F]">
                3. Immutable Counter Dispensing Compliance Audit Ledger
              </h2>
              <p className="text-xs text-gray-600 font-medium">
                Every cryptographic QR redemption at a pharmacy counter is permanently logged with the batch lot and remaining shelf-life at the exact moment of pickup
              </p>
            </div>
            <button
              onClick={handleExportAuditCsv}
              className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 min-h-[40px]"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Download CSV Report</span>
            </button>
          </div>

          {data.auditLogs.length === 0 ? (
            <div className="py-8 text-center text-gray-500 text-sm font-semibold bg-[#F9FAF7] rounded-2xl border border-gray-200">
              No counter redemptions recorded yet. Verify a customer pass on the Counter Scanner page to see an immutable audit entry appear here.
            </div>
          ) : (
            <>
              {/* Mobile Stacked Audit Cards (< md) */}
              <div className="md:hidden space-y-3">
                {data.auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-4 rounded-2xl bg-[#F9FAF7] border-2 border-gray-200 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-extrabold text-sm text-[#12263F]">{log.productName}</div>
                        <div className="text-xs font-bold text-emerald-800">
                          Brand: {log.brandName || getDefaultBrandName(log.productName)}
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300 shrink-0">
                        ✓ {log.action}
                      </span>
                    </div>
                    <div className="text-xs text-gray-600 font-semibold">{log.storeName}</div>
                    <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-white border border-gray-200 text-xs font-mono">
                      <div>
                        <span className="text-gray-500 font-sans font-semibold block">Lot / MoH Reg:</span>
                        <span className="font-bold text-[#12263F]">{log.batchLot}</span>
                      </div>
                      <div>
                        <span className="text-gray-500 font-sans font-semibold block">Shelf-Life at Pickup:</span>
                        <span className="font-black text-emerald-800">{log.daysToExpiryAtPickup}d left</span>
                      </div>
                    </div>
                    <div className="text-[11px] font-mono text-gray-500">
                      Dispensed: {new Date(log.timestamp).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table (>= md) */}
              <div
                tabIndex={0}
                role="region"
                aria-label="Immutable Counter Dispensing Compliance Audit Ledger"
                className="hidden md:block overflow-x-auto"
              >
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="sticky top-0 z-10 text-xs uppercase tracking-wider text-gray-500 border-b-2 border-gray-200 bg-[#F9FAF7]">
                    <tr>
                      <th className="py-3.5 px-3 font-extrabold">Dispensed Timestamp</th>
                      <th className="py-3.5 px-3 font-extrabold">Medicine &amp; Brand</th>
                      <th className="py-3.5 px-3 font-extrabold">MoH Reg &amp; Lot #</th>
                      <th className="py-3.5 px-3 font-extrabold">Dispensing Pharmacy</th>
                      <th className="py-3.5 px-3 font-extrabold">Shelf-Life at Pickup</th>
                      <th className="py-3.5 px-3 font-extrabold">Verification Protocol</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {data.auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-[#F9FAF7]">
                        <td className="py-3.5 px-3 font-mono text-xs font-bold text-[#12263F]">
                          {new Date(log.timestamp).toLocaleString()}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-extrabold text-[#12263F]">{log.productName}</div>
                          <div className="text-xs font-bold text-emerald-800">
                            Brand: {log.brandName || getDefaultBrandName(log.productName)}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 font-mono text-xs">
                          <div className="font-bold text-[#12263F]">{log.batchLot}</div>
                          <div className="text-gray-500">{log.registrationId}</div>
                        </td>
                        <td className="py-3.5 px-3 font-bold text-[#12263F]">{log.storeName}</td>
                        <td className="py-3.5 px-3 font-mono font-black text-emerald-800">
                          {log.daysToExpiryAtPickup} days left ( Exp: {log.expiryDate} )
                        </td>
                        <td className="py-3.5 px-3">
                          <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300">
                            ✓ {log.action}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* SECTION 4: TSSG Therapeutic Safety Threshold Matrix & User Reliability */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 clarity-card bg-white p-6">
            <h2 className="font-black text-lg text-[#12263F] mb-1">
              4. TSSG Therapeutic Safety Cutoff Matrix
            </h2>
            <p className="text-xs text-gray-600 font-medium mb-4 pb-3 border-b border-gray-200">
              Statutory minimum remaining shelf-life required per dosage category (Δt_safe = Course Duration + Safety Buffer)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {data.categories.map((cat) => (
                <div
                  key={cat.code}
                  className="p-4 rounded-2xl bg-[#F9FAF7] border-2 border-gray-200 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-md bg-emerald-800 text-white font-mono text-xs font-black">
                      {cat.code}
                    </span>
                    <span className="font-mono text-sm font-black text-emerald-900">
                      Min Cutoff: {cat.defaultSafetyDays} Days
                    </span>
                  </div>
                  <div className="font-extrabold text-sm text-[#12263F]">{cat.name}</div>
                  <p className="text-xs text-gray-600 leading-relaxed">{cat.description}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 clarity-card bg-white p-6">
            <div className="flex items-center justify-between mb-1">
              <h2 className="font-black text-lg text-[#12263F]">
                5. Account Trust &amp; Anti-No-Show Ledger
              </h2>
              <Users className="w-5 h-5 text-emerald-800" />
            </div>
            <p className="text-xs text-gray-600 font-medium mb-4 pb-3 border-b border-gray-200">
              Uncollected 120-minute holds automatically deduct 10 reliability points via the SKIP LOCKED lease worker
            </p>
            <div className="space-y-2.5">
              {data.users.map((u) => (
                <div
                  key={u.id}
                  className="p-3 rounded-xl bg-[#F9FAF7] border border-gray-200 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-mono font-bold text-[#12263F]">{u.email}</div>
                    <div className="text-[11px] font-bold text-gray-500 uppercase">{u.role}</div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full font-mono font-black ${
                      u.reliabilityScore >= 80
                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                        : 'bg-amber-100 text-amber-900 border border-amber-300'
                    }`}
                  >
                    Score: {u.reliabilityScore}/100
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
