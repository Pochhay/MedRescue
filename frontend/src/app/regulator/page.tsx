'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '../../components/Navbar';
import ConfirmDialog from '../../components/ConfirmDialog';
import { useToast } from '../../components/ToastProvider';
import {
  Store,
  FileSpreadsheet,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Boxes,
  FileCheck2,
  Scale,
  Users,
  Zap,
  PlusCircle,
  Search,
  ChevronDown,
  X,
  Pill,
} from 'lucide-react';
import { api, getStoredUser, getMedicineImage, getDefaultBrandName, RegulatorProductItem } from '../../lib/api';

type RegulatorTab = 'pharmacies' | 'products' | 'batches' | 'audit' | 'rules';

const DISTRICT_COORDS_PRESETS = [
  {
    label: 'Daun Penh (Central Phnom Penh)',
    lat: 11.5683,
    lng: 104.9212,
    addressHint: '#168 Preah Norodom Blvd, Daun Penh, Phnom Penh',
  },
  {
    label: 'BKK1 / Chamkarmon',
    lat: 11.5515,
    lng: 104.9282,
    addressHint: '#42 Street 306, Boeung Keng Kang 1, Phnom Penh',
  },
  {
    label: 'Tuol Kork',
    lat: 11.5762,
    lng: 104.8998,
    addressHint: '#85 Street 315, Boeung Kak 2, Tuol Kork, Phnom Penh',
  },
  {
    label: 'Sen Sok',
    lat: 11.5892,
    lng: 104.8854,
    addressHint: '#22 Street 1986, Phnom Penh Thmey, Sen Sok, Phnom Penh',
  },
  {
    label: 'Russey Keo / AUPP Area',
    lat: 11.6158,
    lng: 104.9015,
    addressHint: '#278H Street 201R, Kilolekha 6, Russey Keo, Phnom Penh',
  },
];

export default function RegulatorPortalPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [roleChecked, setRoleChecked] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<RegulatorTab>('pharmacies');
  const tabRefs = useRef<Record<RegulatorTab, HTMLButtonElement | null>>({
    pharmacies: null,
    products: null,
    batches: null,
    audit: null,
    rules: null,
  });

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
    products: RegulatorProductItem[];
    users: any[];
  }>({
    stores: [],
    auditLogs: [],
    batches: [],
    categories: [],
    products: [],
    users: [],
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [sweeping, setSweeping] = useState<boolean>(false);

  // Filters & collapsible authoring form toggles
  const [storeSearch, setStoreSearch] = useState<string>('');
  const [showRegisterStore, setShowRegisterStore] = useState<boolean>(false);
  const [productSearch, setProductSearch] = useState<string>('');
  const [showRegisterProduct, setShowRegisterProduct] = useState<boolean>(false);
  const [batchSearch, setBatchSearch] = useState<string>('');
  const [batchStatusFilter, setBatchStatusFilter] = useState<'ALL' | 'ACTIVE' | 'RECALLED'>('ALL');
  const [auditSearch, setAuditSearch] = useState<string>('');

  // Destructive confirmation dialog
  const [confirmState, setConfirmState] = useState<{
    type: 'suspend-store' | 'recall-batch';
    id: string;
    label: string;
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState<boolean>(false);

  // Form 1 State: Register MoH-Verified Pharmacy Store
  const [storeName, setStoreName] = useState<string>('');
  const [licenseNumber, setLicenseNumber] = useState<string>('LIC-KH-PP-004');
  const [licenseCertRef, setLicenseCertRef] = useState<string>('DDF-CERT-2026-8841');
  const [storeAddress, setStoreAddress] = useState<string>(
    '#22 Street 1986, Phnom Penh Thmey, Sen Sok, Phnom Penh'
  );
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

  // Form 3 State: Register MoH-Approved Medicine Product
  const [prodName, setProdName] = useState<string>('');
  const [prodIngredient, setProdIngredient] = useState<string>('');
  const [prodDosageForm, setProdDosageForm] = useState<string>('Oral Tablet');
  const [prodCategoryCode, setProdCategoryCode] = useState<'CAT_A' | 'CAT_B' | 'CAT_C' | 'CAT_D'>('CAT_A');
  const [prodCourseDays, setProdCourseDays] = useState<number>(7);
  const [prodRetailPrice, setProdRetailPrice] = useState<number>(5.0);
  const [prodBarcode, setProdBarcode] = useState<string>('8850006000110');
  const [prodRegId, setProdRegId] = useState<string>('MOH-KH-2026-011');
  const [submittingProduct, setSubmittingProduct] = useState<boolean>(false);

  const loadOverview = async () => {
    setLoading(true);
    try {
      const res = await api.getRegulatorOverview();
      setData({
        stores: res.stores || [],
        auditLogs: res.auditLogs || [],
        batches: res.batches || [],
        categories: res.categories || [],
        products: res.products || [],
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

  const selectTab = (tab: RegulatorTab) => {
    setActiveTab(tab);
    tabRefs.current[tab]?.scrollIntoView({ block: 'nearest', inline: 'center' });
  };

  const handleTabKeyDown = (e: React.KeyboardEvent, current: RegulatorTab) => {
    const order: RegulatorTab[] = ['pharmacies', 'products', 'batches', 'audit', 'rules'];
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

  const handleRegisterStore = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = storeName.trim();
    const cleanLicense = licenseNumber.trim().toUpperCase();
    const cleanAddress = storeAddress.trim();

    if (!cleanName || !cleanLicense || !cleanAddress) {
      showToast('Please enter Pharmacy Name, MoH License Number, and Street Address.', 'error');
      return;
    }

    if (!mohVerifiedChecked) {
      showToast('You must certify MoH license verification before onboarding.', 'error');
      return;
    }

    if (data.stores.some((s) => s.licenseNumber?.toUpperCase() === cleanLicense)) {
      showToast(`MoH License ${cleanLicense} is already registered on the platform.`, 'error');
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

      const nextNum = data.stores.length + 2;
      setStoreName('');
      setLicenseNumber(`LIC-KH-PP-00${nextNum}`);
      setLicenseCertRef(`DDF-CERT-2026-${Math.floor(1000 + Math.random() * 9000)}`);
      setShowRegisterStore(false);
      showToast(
        `Registered & verified "${created.name}" (${created.licenseNumber}).`,
        'success'
      );
    } catch (err: any) {
      showToast(err.message || 'Failed to register pharmacy store.', 'error');
    } finally {
      setSubmittingStore(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawCode = catCode.trim().toUpperCase().replace(/\s+/g, '_');
    const normalizedCode = rawCode.startsWith('CAT_') ? rawCode : `CAT_${rawCode}`;
    const cleanName = catName.trim();
    const totalCutoffDays = Math.max(1, Number(courseDays) + Number(bufferDays));

    if (!rawCode || !cleanName) {
      showToast('Please provide both a Category Code and Therapeutic Category Name.', 'error');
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

      const nextChar = String.fromCharCode(65 + data.categories.length + 1);
      setCatCode(`CAT_${nextChar}`);
      setCatName('');
      setCatDescription('');
      showToast(
        `Published ${created.code} (${created.name}) with ${created.defaultSafetyDays}-day safety cutoff.`,
        'success'
      );
    } catch (err: any) {
      showToast(err.message || 'Failed to create medicine category.', 'error');
    } finally {
      setSubmittingCat(false);
    }
  };

  const handleRegisterProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = prodName.trim();
    const cleanIngredient = prodIngredient.trim();
    const cleanBarcode = prodBarcode.trim();
    const cleanRegId = prodRegId.trim().toUpperCase();

    if (!cleanName || !cleanIngredient || !cleanBarcode || !cleanRegId) {
      showToast('Medicine name, active ingredient, barcode, and MoH registration ID are required.', 'error');
      return;
    }

    if (!Number.isFinite(Number(prodRetailPrice)) || Number(prodRetailPrice) <= 0) {
      showToast('Base retail price must be greater than $0.', 'error');
      return;
    }

    setSubmittingProduct(true);
    try {
      const created = await api.createRegulatorProduct({
        name: cleanName,
        activeIngredient: cleanIngredient,
        dosageForm: prodDosageForm,
        categoryCode: prodCategoryCode,
        standardCourseDays: Math.max(1, Math.round(Number(prodCourseDays) || 7)),
        baseRetailPrice: Number(Number(prodRetailPrice).toFixed(2)),
        barcode: cleanBarcode,
        registrationId: cleanRegId,
      });

      setData((prev) => ({
        ...prev,
        products: [created, ...prev.products],
      }));

      const nextSeq = data.products.length + 12;
      setProdName('');
      setProdIngredient('');
      setProdBarcode(`8850006000${String(nextSeq).padStart(3, '0')}`);
      setProdRegId(`MOH-KH-2026-${String(nextSeq).padStart(3, '0')}`);
      setShowRegisterProduct(false);
      showToast(
        `Registered "${created.name}" (${created.categoryCode}, min ${created.minCutoffDays}d cutoff) in MoH master catalog.`,
        'success'
      );
    } catch (err: any) {
      showToast(err.message || 'Failed to register medicine in master catalog.', 'error');
    } finally {
      setSubmittingProduct(false);
    }
  };

  const applyStoreVerification = async (storeId: string, nextState: boolean, name: string) => {
    await api.toggleStoreVerify(storeId, nextState);
    setData((prev) => ({
      ...prev,
      stores: prev.stores.map((s) => (s.id === storeId ? { ...s, isVerified: nextState } : s)),
    }));
    showToast(
      nextState
        ? `Approved MoH license for ${name}.`
        : `Suspended MoH license for ${name}. Batches hidden from public search.`,
      nextState ? 'success' : 'info'
    );
  };

  const applyBatchStatus = async (
    batchId: string,
    nextStatus: 'ACTIVE' | 'DELISTED_EXPIRED',
    productName: string
  ) => {
    await api.setBatchStatus(batchId, nextStatus);
    setData((prev) => ({
      ...prev,
      batches: prev.batches.map((b) => (b.id === batchId ? { ...b, status: nextStatus } : b)),
    }));
    showToast(
      nextStatus === 'DELISTED_EXPIRED'
        ? `Recalled and delisted "${productName}" from public marketplace.`
        : `Restored "${productName}" to public clearance.`,
      nextStatus === 'DELISTED_EXPIRED' ? 'info' : 'success'
    );
  };

  const executeConfirmedAction = async () => {
    if (!confirmState) return;
    setConfirmLoading(true);
    try {
      if (confirmState.type === 'suspend-store') {
        await applyStoreVerification(confirmState.id, false, confirmState.label);
      } else {
        await applyBatchStatus(confirmState.id, 'DELISTED_EXPIRED', confirmState.label);
      }
      setConfirmState(null);
    } catch (err: any) {
      showToast(err.message || 'Regulatory action failed.', 'error');
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleRunLeaseSweep = async () => {
    setSweeping(true);
    try {
      const res = await api.triggerLeaseSweep();
      await loadOverview();
      showToast(
        `SKIP LOCKED worker completed: reclaimed ${res.reclaimedCount ?? 0} expired 120-min hold(s).`,
        'success'
      );
    } catch (err: any) {
      showToast(err.message || 'Lease sweep failed.', 'error');
    } finally {
      setSweeping(false);
    }
  };

  const handleExportAuditCsv = () => {
    const escapeCsvCell = (value: unknown): string => {
      const raw = String(value ?? '');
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
    link.setAttribute(
      'download',
      `medrescue-moh-compliance-ledger-${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Exported MoH Compliance Audit Ledger CSV.', 'success');
  };

  const verifiedStoreCount = data.stores.filter((s) => s.isVerified).length;
  const activeBatchCount = data.batches.filter((b) => b.status === 'ACTIVE').length;

  const filteredStores = useMemo(() => {
    const q = storeSearch.trim().toLowerCase();
    if (!q) return data.stores;
    return data.stores.filter(
      (s) =>
        (s.name || '').toLowerCase().includes(q) ||
        (s.licenseNumber || '').toLowerCase().includes(q) ||
        (s.address || '').toLowerCase().includes(q)
    );
  }, [data.stores, storeSearch]);

  const filteredBatches = useMemo(() => {
    const q = batchSearch.trim().toLowerCase();
    return data.batches.filter((b) => {
      if (batchStatusFilter === 'ACTIVE' && b.status !== 'ACTIVE') return false;
      if (batchStatusFilter === 'RECALLED' && b.status === 'ACTIVE') return false;
      if (!q) return true;
      return (
        (b.productName || '').toLowerCase().includes(q) ||
        (b.brandName || '').toLowerCase().includes(q) ||
        (b.storeName || '').toLowerCase().includes(q) ||
        (b.batchLot || '').toLowerCase().includes(q)
      );
    });
  }, [data.batches, batchSearch, batchStatusFilter]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return data.products;
    return data.products.filter(
      (p) =>
        (p.name || '').toLowerCase().includes(q) ||
        (p.activeIngredient || '').toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q) ||
        (p.registrationId || '').toLowerCase().includes(q) ||
        (p.categoryCode || '').toLowerCase().includes(q)
    );
  }, [data.products, productSearch]);

  const prodSafetyDays = useMemo(() => {
    const matched = data.categories.find((c) => c.code === prodCategoryCode);
    if (matched) return Number(matched.defaultSafetyDays) || 30;
    return prodCategoryCode === 'CAT_B' ? 60 : prodCategoryCode === 'CAT_C' ? 14 : prodCategoryCode === 'CAT_D' ? 7 : 30;
  }, [data.categories, prodCategoryCode]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return data.auditLogs;
    return data.auditLogs.filter(
      (l) =>
        (l.productName || '').toLowerCase().includes(q) ||
        (l.storeName || '').toLowerCase().includes(q) ||
        (l.batchLot || '').toLowerCase().includes(q) ||
        (l.registrationId || '').toLowerCase().includes(q)
    );
  }, [data.auditLogs, auditSearch]);

  if (!roleChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F8F6] text-[#0F2438]">
        <div className="text-sm font-semibold text-[#5A6B7C]">Verifying MoH regulator authorization...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8F6] text-[#0F2438]">
      <Navbar
        radius={5000}
        onRadiusChange={() => {}}
        userCoords={{ lat: 11.5683, lng: 104.9212 }}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Flat Editorial Page Header */}
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F2438]">
              MoH Compliance &amp; Regulator Portal
            </h1>
            <p className="text-sm text-[#5A6B7C] mt-1">
              Department of Drugs &amp; Food (DDF) · Pharmacy licensing, TSSG safety rules, batch recalls &amp; dispensing audit ledger
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleRunLeaseSweep}
              disabled={sweeping}
              className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors min-h-[44px]"
            >
              <Zap className="w-4 h-4 shrink-0" />
              <span>{sweeping ? 'Running Sweep...' : 'Lease Sweep'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportAuditCsv}
              className="px-4 py-2.5 rounded-xl bg-[#0B5D3B] hover:bg-[#08482D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors min-h-[44px]"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              <span>Export Audit CSV</span>
            </button>

            <button
              type="button"
              onClick={loadOverview}
              aria-label="Refresh regulator data"
              className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#EEF2EE] text-[#0F2438] border border-[#E1E7E3] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors min-h-[44px]"
            >
              <RefreshCw className={`w-4 h-4 text-[#5A6B7C] ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </header>

        {/* Compact Unified 4-Metric KPI Bar (clickable to jump to workspace) */}
        <section
          aria-label="Regulatory compliance summary"
          className="bg-[#E1E7E3] border border-[#E1E7E3] rounded-2xl grid grid-cols-2 lg:grid-cols-4 gap-px shadow-2xs overflow-hidden"
        >
          <button
            type="button"
            onClick={() => selectTab('pharmacies')}
            className="bg-white p-4 sm:px-5 text-left hover:bg-[#F6F8F6] transition-colors focus-visible:outline-offset-[-3px]"
          >
            <div className="text-xs font-medium text-[#5A6B7C]">MoH Verified Pharmacies</div>
            <div className="text-xl sm:text-2xl font-bold text-[#0F2438] font-mono tabular-nums mt-1">
              {verifiedStoreCount} / {data.stores.length}
            </div>
            <div className="text-xs text-[#0B5D3B] font-medium mt-0.5">
              Authorized for PostGIS discovery
            </div>
          </button>

          <button
            type="button"
            onClick={() => selectTab('batches')}
            className="bg-white p-4 sm:px-5 text-left hover:bg-[#F6F8F6] transition-colors focus-visible:outline-offset-[-3px]"
          >
            <div className="text-xs font-medium text-[#5A6B7C]">Active Compliant Batches</div>
            <div className="text-xl sm:text-2xl font-bold text-[#0B5D3B] font-mono tabular-nums mt-1">
              {activeBatchCount}
            </div>
            <div className="text-xs text-[#5A6B7C] mt-0.5">Passing TSSG shelf-life rules</div>
          </button>

          <button
            type="button"
            onClick={() => selectTab('audit')}
            className="bg-white p-4 sm:px-5 text-left hover:bg-[#F6F8F6] transition-colors focus-visible:outline-offset-[-3px]"
          >
            <div className="text-xs font-medium text-[#5A6B7C]">Dispensing Audit Entries</div>
            <div className="text-xl sm:text-2xl font-bold text-[#0F2438] font-mono tabular-nums mt-1">
              {data.auditLogs.length}
            </div>
            <div className="text-xs text-[#5A6B7C] mt-0.5">Append-only HMAC-SHA256 ledger</div>
          </button>

          <button
            type="button"
            onClick={() => selectTab('rules')}
            className="bg-white p-4 sm:px-5 text-left hover:bg-[#F6F8F6] transition-colors focus-visible:outline-offset-[-3px]"
          >
            <div className="text-xs font-medium text-[#5A6B7C]">TSSG Safety Tiers</div>
            <div className="text-xl sm:text-2xl font-bold text-[#0F2438] font-mono tabular-nums mt-1">
              {data.categories.length || 4} Tiers
            </div>
            <div className="text-xs text-[#5A6B7C] mt-0.5">Statutory shelf-life cutoffs</div>
          </button>
        </section>

        {/* Accessible Single-Row Workspace Tab Bar */}
        <div>
          <div role="tablist" aria-label="Regulator workspaces" className="portal-tablist mb-6">
            <button
              ref={(el) => {
                tabRefs.current.pharmacies = el;
              }}
              id="tab-pharmacies"
              type="button"
              role="tab"
              aria-selected={activeTab === 'pharmacies'}
              tabIndex={activeTab === 'pharmacies' ? 0 : -1}
              onClick={() => selectTab('pharmacies')}
              onKeyDown={(e) => handleTabKeyDown(e, 'pharmacies')}
            >
              <Store className="w-4 h-4 shrink-0" />
              <span>Pharmacies</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-mono tabular-nums bg-[#EEF2EE] text-[#3B4D61]">
                {data.stores.length}
              </span>
            </button>

            <button
              ref={(el) => {
                tabRefs.current.products = el;
              }}
              id="tab-products"
              type="button"
              role="tab"
              aria-selected={activeTab === 'products'}
              tabIndex={activeTab === 'products' ? 0 : -1}
              onClick={() => selectTab('products')}
              onKeyDown={(e) => handleTabKeyDown(e, 'products')}
            >
              <Pill className="w-4 h-4 shrink-0" />
              <span>Medicines</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-mono tabular-nums bg-[#EEF2EE] text-[#3B4D61]">
                {data.products.length}
              </span>
            </button>

            <button
              ref={(el) => {
                tabRefs.current.batches = el;
              }}
              id="tab-batches"
              type="button"
              role="tab"
              aria-selected={activeTab === 'batches'}
              tabIndex={activeTab === 'batches' ? 0 : -1}
              onClick={() => selectTab('batches')}
              onKeyDown={(e) => handleTabKeyDown(e, 'batches')}
            >
              <Boxes className="w-4 h-4 shrink-0" />
              <span>Batch Oversight</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-mono tabular-nums bg-[#EEF2EE] text-[#3B4D61]">
                {data.batches.length}
              </span>
            </button>

            <button
              ref={(el) => {
                tabRefs.current.audit = el;
              }}
              id="tab-audit"
              type="button"
              role="tab"
              aria-selected={activeTab === 'audit'}
              tabIndex={activeTab === 'audit' ? 0 : -1}
              onClick={() => selectTab('audit')}
              onKeyDown={(e) => handleTabKeyDown(e, 'audit')}
            >
              <FileCheck2 className="w-4 h-4 shrink-0" />
              <span>Audit Ledger</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-mono tabular-nums bg-[#EEF2EE] text-[#3B4D61]">
                {data.auditLogs.length}
              </span>
            </button>

            <button
              ref={(el) => {
                tabRefs.current.rules = el;
              }}
              id="tab-rules"
              type="button"
              role="tab"
              aria-selected={activeTab === 'rules'}
              tabIndex={activeTab === 'rules' ? 0 : -1}
              onClick={() => selectTab('rules')}
              onKeyDown={(e) => handleTabKeyDown(e, 'rules')}
            >
              <Scale className="w-4 h-4 shrink-0" />
              <span>TSSG Rules &amp; Trust</span>
            </button>
          </div>

          {/* PANEL 1: PHARMACIES REGISTRY & MOH ONBOARDING */}
          {activeTab === 'pharmacies' && (
            <div role="tabpanel" aria-labelledby="tab-pharmacies" className="space-y-6">
              {/* Collapsible Pharmacy Onboarding Form */}
              {showRegisterStore && (
                <section className="clarity-card p-5 sm:p-6 space-y-5">
                  <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E1E7E3]">
                    <div>
                      <h2 className="font-bold text-lg text-[#0F2438]">
                        Register MoH-Verified Pharmacy
                      </h2>
                      <p className="text-xs sm:text-sm text-[#5A6B7C] mt-0.5">
                        Onboard a licensed pharmacy into the PostGIS spatial registry after verifying its Ministry of Health DDF permit.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowRegisterStore(false)}
                      aria-label="Close pharmacy registration form"
                      className="p-2 rounded-lg text-[#5A6B7C] hover:text-[#0F2438] hover:bg-[#EEF2EE] min-w-[40px] min-h-[40px] flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <form onSubmit={handleRegisterStore} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                      <div className="sm:col-span-2">
                        <label
                          htmlFor="reg-store-name"
                          className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                        >
                          Pharmacy Store Name *
                        </label>
                        <input
                          id="reg-store-name"
                          type="text"
                          required
                          placeholder="e.g. Sen Sok Community Pharmacy"
                          value={storeName}
                          onChange={(e) => setStoreName(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-medium focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="reg-license-num"
                          className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                        >
                          MoH License # *
                        </label>
                        <input
                          id="reg-license-num"
                          type="text"
                          required
                          placeholder="LIC-KH-PP-004"
                          value={licenseNumber}
                          onChange={(e) => setLicenseNumber(e.target.value.toUpperCase())}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-mono font-semibold focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="reg-cert-ref"
                          className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                        >
                          MoH DDF Certificate ID *
                        </label>
                        <input
                          id="reg-cert-ref"
                          type="text"
                          required
                          placeholder="DDF-CERT-2026-8841"
                          value={licenseCertRef}
                          onChange={(e) => setLicenseCertRef(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-mono font-semibold focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                      <div className="sm:col-span-3">
                        <label
                          htmlFor="reg-store-phone"
                          className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                        >
                          Pharmacist Phone *
                        </label>
                        <input
                          id="reg-store-phone"
                          type="text"
                          required
                          placeholder="+855 23 880 404"
                          value={storePhone}
                          onChange={(e) => setStorePhone(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-medium focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                        />
                      </div>

                      <div className="sm:col-span-4">
                        <label
                          htmlFor="reg-district-preset"
                          className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                        >
                          Phnom Penh District Preset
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
                          className="w-full px-3 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-medium focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                        >
                          {DISTRICT_COORDS_PRESETS.map((p, idx) => (
                            <option key={p.label} value={idx}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-5">
                        <label
                          htmlFor="reg-store-address"
                          className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                        >
                          Verified Street Address *
                        </label>
                        <input
                          id="reg-store-address"
                          type="text"
                          required
                          placeholder="#22 Street 1986, Sen Sok, Phnom Penh"
                          value={storeAddress}
                          onChange={(e) => setStoreAddress(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-medium focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
                      <div className="sm:col-span-3">
                        <label
                          htmlFor="reg-store-lat"
                          className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                        >
                          PostGIS Latitude (°N)
                        </label>
                        <input
                          id="reg-store-lat"
                          type="number"
                          step="0.0001"
                          required
                          value={storeLat}
                          onChange={(e) => setStoreLat(Number(e.target.value))}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-mono font-semibold focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label
                          htmlFor="reg-store-lng"
                          className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                        >
                          PostGIS Longitude (°E)
                        </label>
                        <input
                          id="reg-store-lng"
                          type="number"
                          step="0.0001"
                          required
                          value={storeLng}
                          onChange={(e) => setStoreLng(Number(e.target.value))}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-mono font-semibold focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                        />
                      </div>
                      <div className="sm:col-span-6">
                        <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#ECFDF5] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={mohVerifiedChecked}
                            onChange={(e) => setMohVerifiedChecked(e.target.checked)}
                            className="mt-0.5 w-4 h-4 rounded shrink-0"
                          />
                          <span className="text-xs font-medium text-[#065F46] leading-snug">
                            I certify this pharmacy holds a valid Ministry of Health (DDF) license authorized for near-expiry clearance.
                          </span>
                        </label>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowRegisterStore(false)}
                        className="px-4 py-2.5 rounded-xl bg-[#F2F5F2] hover:bg-[#E1E7E3] text-[#0F2438] text-xs sm:text-sm font-semibold min-h-[44px]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={submittingStore}
                        className="px-5 py-2.5 rounded-xl bg-[#0B5D3B] hover:bg-[#08482D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 min-h-[44px] shadow-xs transition-colors"
                      >
                        <PlusCircle className="w-4 h-4" />
                        <span>
                          {submittingStore ? 'Registering...' : 'Verify & Register Pharmacy'}
                        </span>
                      </button>
                    </div>
                  </form>
                </section>
              )}

              {/* Verified Pharmacy Registry Table */}
              <section className="clarity-card p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E1E7E3]">
                  <div>
                    <h2 className="font-bold text-lg text-[#0F2438]">
                      Pharmacy License &amp; Reliability Registry
                    </h2>
                    <p className="text-xs sm:text-sm text-[#5A6B7C] mt-0.5">
                      Suspending a pharmacy&apos;s MoH verification immediately hides all of its clearance batches from public discovery.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full sm:w-auto">
                    <div className="relative w-full sm:w-64">
                      <Search className="w-4 h-4 text-[#5A6B7C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={storeSearch}
                        onChange={(e) => setStoreSearch(e.target.value)}
                        placeholder="Search pharmacy or license..."
                        aria-label="Filter pharmacies"
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-xs sm:text-sm text-[#0F2438] focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[44px]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowRegisterStore((v) => !v)}
                      className="px-4 py-2.5 rounded-xl bg-[#0B5D3B] hover:bg-[#08482D] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 min-h-[44px] shrink-0 transition-colors"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>{showRegisterStore ? 'Hide Form' : 'Register Pharmacy'}</span>
                    </button>
                  </div>
                </div>

                {/* Mobile Stacked Cards (< md) */}
                <div className="md:hidden space-y-3">
                  {filteredStores.map((store) => (
                    <div key={store.id} className="p-4 rounded-xl bg-[#F6F8F6] space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-[#0F2438]">{store.name}</div>
                          <div className="text-xs text-[#5A6B7C] mt-0.5">{store.address}</div>
                        </div>
                        {store.isVerified ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#ECFDF5] text-[#065F46] shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#0B5D3B]" />
                            <span>Verified</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FEF2F2] text-[#991B1B] shrink-0">
                            <XCircle className="w-3.5 h-3.5 text-[#B91C1C]" />
                            <span>Suspended</span>
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E1E7E3] text-xs">
                        <div>
                          <span className="text-[#5A6B7C] block">License</span>
                          <span className="font-mono font-semibold text-[#0F2438]">
                            {store.licenseNumber}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#5A6B7C] block">Reliability</span>
                          <span className="font-mono font-bold text-[#0B5D3B] tabular-nums">
                            {Math.round((store.fulfillmentReliability || 0.95) * 100)}%
                          </span>
                        </div>
                        <div>
                          <span className="text-[#5A6B7C] block">Catalog</span>
                          <span className="font-mono font-semibold text-[#0F2438] tabular-nums">
                            {store.activeBatchCount ?? 0} batches
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          store.isVerified
                            ? setConfirmState({
                                type: 'suspend-store',
                                id: store.id,
                                label: store.name,
                              })
                            : applyStoreVerification(store.id, true, store.name)
                        }
                        className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold transition-colors min-h-[44px] ${
                          store.isVerified
                            ? 'bg-white hover:bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]'
                            : 'bg-[#0B5D3B] hover:bg-[#08482D] text-white'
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
                  aria-label="Pharmacy License Verification Registry"
                  className="hidden md:block table-scroll-region"
                >
                  <table className="text-left text-xs sm:text-sm">
                    <thead className="text-xs uppercase tracking-wider text-[#5A6B7C] bg-[#F6F8F6]">
                      <tr>
                        <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                          Pharmacy Name &amp; Address
                        </th>
                        <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                          MoH License #
                        </th>
                        <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                          PostGIS Coords
                        </th>
                        <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                          Reliability
                        </th>
                        <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                          Batches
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
                      {filteredStores.map((store) => (
                        <tr key={store.id} className="hover:bg-[#F6F8F6] transition-colors">
                          <th scope="row" className="py-3.5 px-3 font-normal text-left">
                            <div className="font-semibold text-[#0F2438]">{store.name}</div>
                            <div className="text-xs text-[#5A6B7C]">{store.address}</div>
                          </th>
                          <td className="py-3.5 px-3 font-mono text-xs font-semibold text-[#0F2438] whitespace-nowrap">
                            {store.licenseNumber}
                          </td>
                          <td className="py-3.5 px-3 font-mono text-xs text-[#5A6B7C] tabular-nums whitespace-nowrap">
                            {Number(store.latitude).toFixed(4)}, {Number(store.longitude).toFixed(4)}
                          </td>
                          <td className="py-3.5 px-3 font-mono font-bold text-[#0B5D3B] tabular-nums whitespace-nowrap">
                            {Math.round((store.fulfillmentReliability || 0.95) * 100)}%
                          </td>
                          <td className="py-3.5 px-3 font-mono text-xs font-semibold text-[#0F2438] tabular-nums whitespace-nowrap">
                            {store.activeBatchCount ?? 0}
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            {store.isVerified ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#ECFDF5] text-[#065F46]">
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#0B5D3B]" />
                                <span>Verified</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FEF2F2] text-[#991B1B]">
                                <XCircle className="w-3.5 h-3.5 text-[#B91C1C]" />
                                <span>Suspended</span>
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                store.isVerified
                                  ? setConfirmState({
                                      type: 'suspend-store',
                                      id: store.id,
                                      label: store.name,
                                    })
                                  : applyStoreVerification(store.id, true, store.name)
                              }
                              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors min-h-[40px] ${
                                store.isVerified
                                  ? 'bg-white hover:bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]'
                                  : 'bg-[#0B5D3B] hover:bg-[#08482D] text-white'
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
              </section>
            </div>
          )}

          {/* PANEL 2: MOH MASTER MEDICINE REGISTRY */}
          {activeTab === 'products' && (
            <div role="tabpanel" aria-labelledby="tab-products" className="space-y-6">
              {showRegisterProduct && (
                <section className="clarity-card p-5 sm:p-6 space-y-5">
                  <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E1E7E3]">
                    <div>
                      <h2 className="font-bold text-lg text-[#0F2438]">
                        Register MoH-Approved Medicine
                      </h2>
                      <p className="text-xs sm:text-sm text-[#5A6B7C] mt-0.5">
                        Add a regulated product and its TSSG therapeutic category to the master catalog so licensed pharmacies can list batches.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowRegisterProduct(false)}
                      aria-label="Close medicine registration form"
                      className="p-2 rounded-lg text-[#5A6B7C] hover:text-[#0F2438] hover:bg-[#EEF2EE] min-w-[40px] min-h-[40px] flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <form onSubmit={handleRegisterProduct} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                      <div className="sm:col-span-2">
                        <label
                          htmlFor="reg-prod-name"
                          className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                        >
                          Medicine Name &amp; Pack Size *
                        </label>
                        <input
                          id="reg-prod-name"
                          type="text"
                          required
                          placeholder="e.g. Ibuprofen 400mg Tablets (Box of 24)"
                          value={prodName}
                          onChange={(e) => setProdName(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-medium focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor="reg-prod-ingredient"
                          className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                        >
                          Active Ingredient *
                        </label>
                        <input
                          id="reg-prod-ingredient"
                          type="text"
                          required
                          placeholder="e.g. Ibuprofen 400mg"
                          value={prodIngredient}
                          onChange={(e) => setProdIngredient(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-medium focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                      <div className="sm:col-span-4">
                        <label
                          htmlFor="reg-prod-dosage"
                          className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                        >
                          Dosage Form *
                        </label>
                        <select
                          id="reg-prod-dosage"
                          value={prodDosageForm}
                          onChange={(e) => setProdDosageForm(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-medium focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                        >
                          <option value="Oral Tablet">Oral Tablet</option>
                          <option value="Oral Capsule">Oral Capsule</option>
                          <option value="Ophthalmic Drops">Ophthalmic Drops</option>
                          <option value="Topical Cream">Topical Cream</option>
                          <option value="Antiseptic Solution">Antiseptic Solution</option>
                          <option value="Sterile Supply">Sterile Supply</option>
                          <option value="Oral Syrup">Oral Syrup</option>
                        </select>
                      </div>

                      <div className="sm:col-span-5">
                        <label
                          htmlFor="reg-prod-category"
                          className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                        >
                          TSSG Safety Category *
                        </label>
                        <select
                          id="reg-prod-category"
                          value={prodCategoryCode}
                          onChange={(e) =>
                            setProdCategoryCode(e.target.value as 'CAT_A' | 'CAT_B' | 'CAT_C' | 'CAT_D')
                          }
                          className="w-full px-3 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-medium focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                        >
                          <option value="CAT_A">CAT_A · Oral OTC (30d buffer)</option>
                          <option value="CAT_B">CAT_B · Ophthalmic &amp; Otic Drops (60d buffer)</option>
                          <option value="CAT_C">CAT_C · Topical Creams (14d buffer)</option>
                          <option value="CAT_D">CAT_D · Single-Use Supplies (7d buffer)</option>
                        </select>
                      </div>

                      <div className="sm:col-span-3">
                        <label
                          htmlFor="reg-prod-course"
                          className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                        >
                          Course Days *
                        </label>
                        <input
                          id="reg-prod-course"
                          type="number"
                          min="1"
                          max="180"
                          required
                          value={prodCourseDays}
                          onChange={(e) => setProdCourseDays(Number(e.target.value))}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-mono font-semibold focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
                      <div className="sm:col-span-3">
                        <label
                          htmlFor="reg-prod-price"
                          className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                        >
                          Base Retail Price (USD) *
                        </label>
                        <input
                          id="reg-prod-price"
                          type="number"
                          step="0.01"
                          min="0.10"
                          required
                          value={prodRetailPrice}
                          onChange={(e) => setProdRetailPrice(Number(e.target.value))}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-mono font-semibold focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                        />
                      </div>

                      <div className="sm:col-span-4">
                        <label
                          htmlFor="reg-prod-barcode"
                          className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                        >
                          GS1 / Packaging Barcode *
                        </label>
                        <input
                          id="reg-prod-barcode"
                          type="text"
                          required
                          placeholder="8850006000110"
                          value={prodBarcode}
                          onChange={(e) => setProdBarcode(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-mono font-semibold focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                        />
                      </div>

                      <div className="sm:col-span-5">
                        <label
                          htmlFor="reg-prod-mohid"
                          className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                        >
                          MoH Registration ID *
                        </label>
                        <input
                          id="reg-prod-mohid"
                          type="text"
                          required
                          placeholder="MOH-KH-2026-011"
                          value={prodRegId}
                          onChange={(e) => setProdRegId(e.target.value.toUpperCase())}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-mono font-semibold focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#ECFDF5]">
                      <div className="text-xs font-medium text-[#065F46]">
                        Computed TSSG Gatekeeper Cutoff:{' '}
                        <strong className="font-mono">
                          {prodSafetyDays}d safety buffer + {Math.max(1, Number(prodCourseDays) || 7)}d course ={' '}
                          {prodSafetyDays + Math.max(1, Number(prodCourseDays) || 7)} days minimum
                        </strong>
                      </div>
                      <div className="flex items-center justify-end gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowRegisterProduct(false)}
                          className="px-4 py-2.5 rounded-xl bg-white hover:bg-[#E1E7E3] text-[#0F2438] text-xs sm:text-sm font-semibold min-h-[44px]"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={submittingProduct}
                          className="px-5 py-2.5 rounded-xl bg-[#0B5D3B] hover:bg-[#08482D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 min-h-[44px] shadow-xs transition-colors"
                        >
                          <PlusCircle className="w-4 h-4" />
                          <span>
                            {submittingProduct ? 'Registering...' : 'Register Medicine'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </form>
                </section>
              )}

              <section className="clarity-card p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E1E7E3]">
                  <div>
                    <h2 className="font-bold text-lg text-[#0F2438]">
                      MoH Approved Medicine Master Catalog
                    </h2>
                    <p className="text-xs sm:text-sm text-[#5A6B7C] mt-0.5">
                      Only regulator-registered medicines with verified TSSG safety tiers appear in pharmacy inventory ingestion.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full sm:w-auto">
                    <div className="relative w-full sm:w-64">
                      <Search className="w-4 h-4 text-[#5A6B7C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        placeholder="Search medicine or barcode..."
                        aria-label="Filter registered medicines"
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-xs sm:text-sm text-[#0F2438] focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[44px]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowRegisterProduct((v) => !v)}
                      className="px-4 py-2.5 rounded-xl bg-[#0B5D3B] hover:bg-[#08482D] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 min-h-[44px] shrink-0 transition-colors"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>{showRegisterProduct ? 'Hide Form' : 'Register Medicine'}</span>
                    </button>
                  </div>
                </div>

                {filteredProducts.length === 0 ? (
                  <div className="py-12 px-4 text-center text-[#5A6B7C] text-sm bg-[#F6F8F6] rounded-xl">
                    No registered medicines match your filter.
                  </div>
                ) : (
                  <>
                    {/* Mobile Cards (< md) */}
                    <div className="md:hidden space-y-3">
                      {filteredProducts.map((p) => (
                        <div key={p.id} className="p-4 rounded-xl bg-[#F6F8F6] space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-bold text-sm text-[#0F2438]">{p.name}</div>
                              <div className="text-xs text-[#5A6B7C] mt-0.5">
                                {p.activeIngredient} · {p.dosageForm}
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded-md bg-[#0B5D3B] text-white font-mono text-xs font-semibold shrink-0">
                              {p.categoryCode}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E1E7E3] text-xs font-mono">
                            <div>
                              <span className="text-[#5A6B7C] font-sans block">Retail</span>
                              <span className="font-bold text-[#0F2438] tabular-nums">
                                ${Number(p.baseRetailPrice).toFixed(2)}
                              </span>
                            </div>
                            <div>
                              <span className="text-[#5A6B7C] font-sans block">Min Cutoff</span>
                              <span className="font-bold text-[#0B5D3B] tabular-nums">
                                {p.minCutoffDays}d
                              </span>
                            </div>
                            <div className="min-w-0">
                              <span className="text-[#5A6B7C] font-sans block">MoH Reg</span>
                              <span className="font-semibold text-[#0F2438] truncate block">
                                {p.registrationId}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Table (>= md) */}
                    <div
                      tabIndex={0}
                      role="region"
                      aria-label="MoH Approved Medicine Master Catalog"
                      className="hidden md:block table-scroll-region"
                    >
                      <table className="text-left text-xs sm:text-sm">
                        <thead className="text-xs uppercase tracking-wider text-[#5A6B7C] bg-[#F6F8F6]">
                          <tr>
                            <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                              Medicine &amp; Active Ingredient
                            </th>
                            <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                              Dosage Form
                            </th>
                            <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                              TSSG Tier &amp; Min Cutoff
                            </th>
                            <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                              Base Retail
                            </th>
                            <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                              Barcode &amp; MoH Reg
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E1E7E3]">
                          {filteredProducts.map((p) => (
                            <tr key={p.id} className="hover:bg-[#F6F8F6] transition-colors">
                              <th scope="row" className="py-3.5 px-3 font-normal text-left">
                                <div className="font-semibold text-[#0F2438]">{p.name}</div>
                                <div className="text-xs text-[#5A6B7C]">{p.activeIngredient}</div>
                              </th>
                              <td className="py-3.5 px-3 text-xs font-medium text-[#3B4D61] whitespace-nowrap">
                                {p.dosageForm}
                              </td>
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                <span className="px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#065F46] font-mono text-xs font-semibold">
                                  {p.categoryCode} · Min {p.minCutoffDays}d
                                </span>
                                <div className="text-[11px] text-[#5A6B7C] font-mono mt-0.5">
                                  {p.defaultSafetyDays}d buffer + {p.standardCourseDays}d course
                                </div>
                              </td>
                              <td className="py-3.5 px-3 font-mono font-bold text-[#0F2438] tabular-nums whitespace-nowrap">
                                ${Number(p.baseRetailPrice).toFixed(2)}
                              </td>
                              <td className="py-3.5 px-3 font-mono text-xs whitespace-nowrap">
                                <div className="font-semibold text-[#0F2438]">{p.registrationId}</div>
                                <div className="text-[#5A6B7C]">{p.barcode}</div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </section>
            </div>
          )}

          {/* PANEL 3: PLATFORM-WIDE BATCH OVERSIGHT & EMERGENCY RECALL */}
          {activeTab === 'batches' && (
            <section
              role="tabpanel"
              aria-labelledby="tab-batches"
              className="clarity-card p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#E1E7E3]">
                <div>
                  <h2 className="font-bold text-lg text-[#0F2438]">
                    Platform-Wide Batch Inspection &amp; Recall
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5A6B7C] mt-0.5">
                    Audit pharmacy packaging photos, brand accuracy, and therapeutic shelf-life across all active listings.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
                  <div className="inline-flex rounded-xl bg-[#F2F5F2] p-1 gap-0.5 self-start sm:self-auto">
                    {(['ALL', 'ACTIVE', 'RECALLED'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setBatchStatusFilter(status)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold min-h-[36px] transition-colors ${
                          batchStatusFilter === status
                            ? 'bg-white text-[#0F2438] shadow-2xs'
                            : 'text-[#5A6B7C] hover:text-[#0F2438]'
                        }`}
                      >
                        {status === 'ALL' ? 'All' : status === 'ACTIVE' ? 'Active' : 'Recalled'}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-[#5A6B7C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={batchSearch}
                      onChange={(e) => setBatchSearch(e.target.value)}
                      placeholder="Filter medicine, store, lot..."
                      aria-label="Filter batches"
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-xs sm:text-sm text-[#0F2438] focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[44px]"
                    />
                  </div>
                </div>
              </div>

              {/* Mobile Cards (< md) */}
              <div className="md:hidden space-y-3">
                {filteredBatches.slice(0, 25).map((b) => {
                  const brand = b.brandName || getDefaultBrandName(b.productName);
                  const imgSrc = b.imageUrl || getMedicineImage(b.productName, b.categoryCode);
                  return (
                    <div key={b.id} className="p-4 rounded-xl bg-[#F6F8F6] space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="w-14 h-14 rounded-lg bg-white p-1 shrink-0 flex items-center justify-center overflow-hidden">
                          <img src={imgSrc} alt={b.productName} className="w-full h-full object-contain" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-[#0B5D3B] truncate">
                              {brand}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                                b.status === 'ACTIVE'
                                  ? 'bg-[#ECFDF5] text-[#065F46]'
                                  : 'bg-[#FEF2F2] text-[#991B1B]'
                              }`}
                            >
                              {b.status}
                            </span>
                          </div>
                          <div className="font-bold text-sm text-[#0F2438] line-clamp-2 mt-0.5">
                            {b.productName}
                          </div>
                          <div className="text-xs text-[#5A6B7C] mt-0.5">{b.storeName}</div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E1E7E3] text-xs">
                        <div>
                          <span className="text-[#5A6B7C] block">Lot #</span>
                          <span className="font-mono font-semibold text-[#0F2438]">
                            {b.batchLot}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#5A6B7C] block">Shelf-Life</span>
                          <span className="font-mono font-semibold text-[#0B5D3B] tabular-nums">
                            {b.daysToExpiry}d / {b.safetyCutoffDays}d
                          </span>
                        </div>
                        <div>
                          <span className="text-[#5A6B7C] block">Price</span>
                          <span className="font-mono font-bold text-[#0B5D3B] tabular-nums">
                            ${Number(b.currentDiscountPrice).toFixed(2)}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          b.status === 'ACTIVE'
                            ? setConfirmState({
                                type: 'recall-batch',
                                id: b.id,
                                label: b.productName,
                              })
                            : applyBatchStatus(b.id, 'ACTIVE', b.productName)
                        }
                        className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold transition-colors min-h-[44px] ${
                          b.status === 'ACTIVE'
                            ? 'bg-white hover:bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]'
                            : 'bg-[#0B5D3B] hover:bg-[#08482D] text-white'
                        }`}
                      >
                        {b.status === 'ACTIVE' ? 'Recall / Delist Batch' : 'Restore Batch'}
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
                className="hidden md:block table-scroll-region"
              >
                <table className="text-left text-xs sm:text-sm">
                  <thead className="text-xs uppercase tracking-wider text-[#5A6B7C] bg-[#F6F8F6]">
                    <tr>
                      <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                        Medicine &amp; Brand
                      </th>
                      <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                        Pharmacy
                      </th>
                      <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                        Lot &amp; MoH Reg
                      </th>
                      <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                        Shelf-Life vs Cutoff
                      </th>
                      <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                        Clearance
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
                    {filteredBatches.slice(0, 25).map((b) => {
                      const brand = b.brandName || getDefaultBrandName(b.productName);
                      const imgSrc = b.imageUrl || getMedicineImage(b.productName, b.categoryCode);
                      return (
                        <tr key={b.id} className="hover:bg-[#F6F8F6] transition-colors">
                          <th scope="row" className="py-3.5 px-3 font-normal text-left">
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-11 rounded-lg bg-[#F6F8F6] p-1 shrink-0 flex items-center justify-center overflow-hidden">
                                <img
                                  src={imgSrc}
                                  alt={b.productName}
                                  className="w-full h-full object-contain"
                                />
                              </div>
                              <div>
                                <div className="font-semibold text-[#0F2438]">{b.productName}</div>
                                <div className="text-xs text-[#0B5D3B] font-medium">{brand}</div>
                              </div>
                            </div>
                          </th>
                          <td className="py-3.5 px-3 font-medium text-[#0F2438]">{b.storeName}</td>
                          <td className="py-3.5 px-3 font-mono text-xs whitespace-nowrap">
                            <div className="font-semibold text-[#0F2438]">{b.batchLot}</div>
                            <div className="text-[#5A6B7C]">{b.registrationId}</div>
                          </td>
                          <td className="py-3.5 px-3 font-mono text-xs tabular-nums whitespace-nowrap">
                            <div className="font-semibold text-[#0B5D3B]">
                              {b.daysToExpiry}d left
                            </div>
                            <div className="text-[#5A6B7C]">
                              {b.categoryCode} (Min {b.safetyCutoffDays}d)
                            </div>
                          </td>
                          <td className="py-3.5 px-3 font-mono font-bold text-[#0B5D3B] tabular-nums whitespace-nowrap">
                            ${Number(b.currentDiscountPrice).toFixed(2)}
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <span
                              className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                                b.status === 'ACTIVE'
                                  ? 'bg-[#ECFDF5] text-[#065F46]'
                                  : 'bg-[#FEF2F2] text-[#991B1B]'
                              }`}
                            >
                              {b.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                b.status === 'ACTIVE'
                                  ? setConfirmState({
                                      type: 'recall-batch',
                                      id: b.id,
                                      label: b.productName,
                                    })
                                  : applyBatchStatus(b.id, 'ACTIVE', b.productName)
                              }
                              className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors min-h-[40px] ${
                                b.status === 'ACTIVE'
                                  ? 'bg-white hover:bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]'
                                  : 'bg-[#0B5D3B] hover:bg-[#08482D] text-white'
                              }`}
                            >
                              {b.status === 'ACTIVE' ? 'Recall Batch' : 'Restore'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* PANEL 3: IMMUTABLE DISPENSING AUDIT LEDGER */}
          {activeTab === 'audit' && (
            <section
              role="tabpanel"
              aria-labelledby="tab-audit"
              className="clarity-card p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E1E7E3]">
                <div>
                  <h2 className="font-bold text-lg text-[#0F2438]">
                    Immutable Counter Dispensing Audit Ledger
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5A6B7C] mt-0.5">
                    Every cryptographic QR redemption is permanently logged with batch lot and remaining shelf-life at pickup.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full sm:w-auto">
                  <div className="relative w-full sm:w-60">
                    <Search className="w-4 h-4 text-[#5A6B7C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={auditSearch}
                      onChange={(e) => setAuditSearch(e.target.value)}
                      placeholder="Search audit log..."
                      aria-label="Filter dispensing audit logs"
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-xs sm:text-sm text-[#0F2438] focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[44px]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleExportAuditCsv}
                    className="px-3.5 py-2.5 rounded-xl bg-[#ECF7F1] hover:bg-emerald-100 text-[#065F46] text-xs font-semibold inline-flex items-center gap-1.5 min-h-[44px] transition-colors"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Download CSV</span>
                  </button>
                </div>
              </div>

              {filteredAuditLogs.length === 0 ? (
                <div className="py-12 px-4 text-center text-[#5A6B7C] text-sm bg-[#F6F8F6] rounded-xl">
                  No dispensing audit entries match right now. Counter QR redemptions appear here automatically.
                </div>
              ) : (
                <>
                  {/* Mobile Cards (< md) */}
                  <div className="md:hidden space-y-3">
                    {filteredAuditLogs.map((log) => (
                      <div key={log.id} className="p-4 rounded-xl bg-[#F6F8F6] space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-[#0F2438]">
                              {log.productName}
                            </div>
                            <div className="text-xs font-medium text-[#0B5D3B]">
                              {log.brandName || getDefaultBrandName(log.productName)}
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#ECFDF5] text-[#065F46] shrink-0">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{log.action}</span>
                          </span>
                        </div>

                        <div className="text-xs text-[#3B4D61] font-medium">{log.storeName}</div>

                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E1E7E3] text-xs font-mono">
                          <div>
                            <span className="text-[#5A6B7C] font-sans block">Lot / MoH Reg</span>
                            <span className="font-semibold text-[#0F2438]">{log.batchLot}</span>
                          </div>
                          <div>
                            <span className="text-[#5A6B7C] font-sans block">At Pickup</span>
                            <span className="font-bold text-[#0B5D3B] tabular-nums">
                              {log.daysToExpiryAtPickup}d left
                            </span>
                          </div>
                        </div>

                        <div className="text-xs font-mono text-[#5A6B7C] tabular-nums">
                          {new Date(log.timestamp).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Table (>= md) */}
                  <div
                    tabIndex={0}
                    role="region"
                    aria-label="Immutable Counter Dispensing Audit Ledger"
                    className="hidden md:block table-scroll-region"
                  >
                    <table className="text-left text-xs sm:text-sm">
                      <thead className="text-xs uppercase tracking-wider text-[#5A6B7C] bg-[#F6F8F6]">
                        <tr>
                          <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                            Dispensed Timestamp
                          </th>
                          <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                            Medicine &amp; Brand
                          </th>
                          <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                            Lot &amp; MoH Reg
                          </th>
                          <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                            Dispensing Pharmacy
                          </th>
                          <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                            Shelf-Life at Pickup
                          </th>
                          <th scope="col" className="py-3 px-3 font-semibold border-b border-[#E1E7E3]">
                            Verification
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E1E7E3]">
                        {filteredAuditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-[#F6F8F6] transition-colors">
                            <th
                              scope="row"
                              className="py-3.5 px-3 font-mono text-xs font-medium text-[#0F2438] tabular-nums text-left"
                            >
                              {new Date(log.timestamp).toLocaleString()}
                            </th>
                            <td className="py-3.5 px-3">
                              <div className="font-semibold text-[#0F2438]">{log.productName}</div>
                              <div className="text-xs font-medium text-[#0B5D3B]">
                                {log.brandName || getDefaultBrandName(log.productName)}
                              </div>
                            </td>
                            <td className="py-3.5 px-3 font-mono text-xs">
                              <div className="font-semibold text-[#0F2438]">{log.batchLot}</div>
                              <div className="text-[#5A6B7C]">{log.registrationId}</div>
                            </td>
                            <td className="py-3.5 px-3 font-medium text-[#0F2438]">
                              {log.storeName}
                            </td>
                            <td className="py-3.5 px-3 font-mono text-xs font-semibold text-[#0B5D3B] tabular-nums">
                              {log.daysToExpiryAtPickup}d left (Exp {log.expiryDate})
                            </td>
                            <td className="py-3.5 px-3">
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#ECFDF5] text-[#065F46]">
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#0B5D3B]" />
                                <span>{log.action}</span>
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          )}

          {/* PANEL 4: TSSG SAFETY RULES & ACCOUNT TRUST */}
          {activeTab === 'rules' && (
            <div
              role="tabpanel"
              aria-labelledby="tab-rules"
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              {/* Left 7 cols: TSSG Cutoff Matrix + Collapsible Add Category Form */}
              <div className="lg:col-span-7 space-y-5">
                <section className="clarity-card p-5 sm:p-6 space-y-4">
                  <div className="pb-4 border-b border-[#E1E7E3]">
                    <h2 className="font-bold text-lg text-[#0F2438]">
                      TSSG Therapeutic Safety Cutoff Matrix
                    </h2>
                    <p className="text-xs sm:text-sm text-[#5A6B7C] mt-0.5">
                      Statutory minimum remaining shelf-life per dosage tier (Δt_safe = Course Duration + Safety Buffer).
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {data.categories.map((cat) => (
                      <div key={cat.code} className="p-4 rounded-xl bg-[#F6F8F6] space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2.5 py-0.5 rounded-md bg-[#0B5D3B] text-white font-mono text-xs font-semibold">
                            {cat.code}
                          </span>
                          <span className="font-mono text-sm font-bold text-[#065F46] tabular-nums">
                            Min {cat.defaultSafetyDays} Days
                          </span>
                        </div>
                        <div className="font-bold text-sm text-[#0F2438]">{cat.name}</div>
                        <p className="text-xs text-[#5A6B7C] leading-relaxed">{cat.description}</p>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Collapsible Add Medicine Category Form */}
                <details className="clarity-card med-disclosure overflow-hidden">
                  <summary className="px-5 py-4 flex items-center gap-3 hover:bg-[#F6F8F6] transition-colors min-h-[56px]">
                    <ChevronDown className="w-4 h-4 text-[#0B5D3B] disclosure-chevron shrink-0" />
                    <PlusCircle className="w-4 h-4 text-[#0B5D3B] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <span className="font-bold text-sm text-[#0F2438] block">
                        Define New TSSG Medicine Category
                      </span>
                      <span className="text-xs text-[#5A6B7C] block">
                        Publish a new dosage tier and minimum shelf-life gatekeeper threshold
                      </span>
                    </div>
                  </summary>

                  <form
                    onSubmit={handleCreateCategory}
                    className="px-5 pb-5 pt-4 border-t border-[#E1E7E3] space-y-4"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                      <div className="sm:col-span-4">
                        <label
                          htmlFor="reg-cat-code"
                          className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                        >
                          Category Code *
                        </label>
                        <input
                          id="reg-cat-code"
                          type="text"
                          required
                          placeholder="CAT_E"
                          value={catCode}
                          onChange={(e) => setCatCode(e.target.value.toUpperCase())}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-mono font-semibold focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                        />
                      </div>

                      <div className="sm:col-span-8">
                        <label
                          htmlFor="reg-cat-name"
                          className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                        >
                          Therapeutic Category Name *
                        </label>
                        <input
                          id="reg-cat-name"
                          type="text"
                          required
                          placeholder="e.g. Pediatric Oral Syrups & Suspensions"
                          value={catName}
                          onChange={(e) => setCatName(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-medium focus:border-[#0B5D3B] focus:bg-white focus:outline-none min-h-[46px]"
                        />
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#F6F8F6] space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#0F2438]">
                          TSSG Cutoff: Δt_safe = Course + Buffer
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#0B5D3B] text-white font-mono font-semibold tabular-nums">
                          {Math.max(1, Number(courseDays) + Number(bufferDays))} Days
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="reg-course-days"
                            className="block text-xs font-medium text-[#5A6B7C] mb-1"
                          >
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
                            className="w-full px-3 py-2 rounded-xl bg-white border border-[#E1E7E3] text-sm text-[#0F2438] font-mono font-semibold focus:border-[#0B5D3B] focus:outline-none min-h-[44px]"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="reg-buffer-days"
                            className="block text-xs font-medium text-[#5A6B7C] mb-1"
                          >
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
                            className="w-full px-3 py-2 rounded-xl bg-white border border-[#E1E7E3] text-sm text-[#0F2438] font-mono font-semibold focus:border-[#0B5D3B] focus:outline-none min-h-[44px]"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="reg-cat-desc"
                        className="block text-xs font-semibold text-[#3B4D61] mb-1.5"
                      >
                        Clinical Safety &amp; Stability Guidelines
                      </label>
                      <textarea
                        id="reg-cat-desc"
                        rows={2}
                        placeholder="e.g. Liquid pediatric suspensions requiring 10d treatment course + 15d post-opening stability buffer."
                        value={catDescription}
                        onChange={(e) => setCatDescription(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] focus:border-[#0B5D3B] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submittingCat}
                      className="w-full py-3 px-4 rounded-xl bg-[#0B5D3B] hover:bg-[#08482D] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-xs transition-colors min-h-[48px]"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>
                        {submittingCat
                          ? 'Publishing Category...'
                          : `Publish Category (${Math.max(1, Number(courseDays) + Number(bufferDays))}d Cutoff)`}
                      </span>
                    </button>
                  </form>
                </details>
              </div>

              {/* Right 5 cols: Account Trust & Anti-No-Show Ledger */}
              <section className="lg:col-span-5 clarity-card p-5 sm:p-6 space-y-4">
                <div className="flex items-start justify-between gap-2 pb-4 border-b border-[#E1E7E3]">
                  <div>
                    <h2 className="font-bold text-lg text-[#0F2438]">
                      Account Trust &amp; Anti-No-Show Ledger
                    </h2>
                    <p className="text-xs sm:text-sm text-[#5A6B7C] mt-0.5">
                      Expired 120-minute holds automatically deduct 10 reliability points via the SKIP LOCKED worker.
                    </p>
                  </div>
                  <Users className="w-5 h-5 text-[#0B5D3B] shrink-0 mt-0.5" />
                </div>

                <div className="divide-y divide-[#E1E7E3]">
                  {data.users.map((u) => (
                    <div
                      key={u.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-mono font-semibold text-[#0F2438] truncate">
                          {u.email}
                        </div>
                        <div className="text-[11px] font-medium text-[#5A6B7C] uppercase mt-0.5">
                          {u.role}
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full font-mono font-semibold shrink-0 tabular-nums ${
                          u.reliabilityScore >= 80
                            ? 'bg-[#ECFDF5] text-[#065F46]'
                            : 'bg-[#FFFBEB] text-[#92400E]'
                        }`}
                      >
                        {u.reliabilityScore}/100
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      </main>

      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        title={
          confirmState?.type === 'suspend-store'
            ? 'Suspend Pharmacy MoH License?'
            : 'Recall & Delist Medicine Batch?'
        }
        description={
          confirmState?.type === 'suspend-store'
            ? `Suspending "${confirmState.label}" immediately removes all of its clearance batches from public PostGIS search results until re-approved.`
            : `Issuing a regulatory recall immediately removes "${confirmState?.label}" from the public marketplace and prevents new customer holds.`
        }
        confirmLabel={
          confirmState?.type === 'suspend-store' ? 'Suspend License' : 'Recall Batch'
        }
        cancelLabel={confirmState?.type === 'suspend-store' ? 'Keep Verified' : 'Keep Listed'}
        destructive
        loading={confirmLoading}
        onCancel={() => setConfirmState(null)}
        onConfirm={executeConfirmedAction}
      />
    </div>
  );
}
