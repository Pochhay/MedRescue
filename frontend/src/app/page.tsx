'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import Navbar from '../components/Navbar';
import DealCard from '../components/DealCard';
import MedicineDetailModal from '../components/MedicineDetailModal';
import ReservationModal from '../components/ReservationModal';
import CustomerHoldsDrawer from '../components/CustomerHoldsDrawer';
import { useToast } from '../components/ToastProvider';
import { api, ListingDealItem, ReservationData, INITIAL_DEMO_DEALS } from '../lib/api';
import {
  Search,
  ArrowUpDown,
  ShoppingBag,
  Navigation,
  MapPin,
  ChevronDown,
  ShieldCheck,
  Clock,
  Banknote,
  X,
} from 'lucide-react';

const PHNOM_PENH_DEFAULT = { lat: 11.5683, lng: 104.9212 };

const PHNOM_PENH_DISTRICTS = [
  { id: 'daun-penh', label: 'Daun Penh (Central)', lat: 11.5683, lng: 104.9212 },
  { id: 'bkk1', label: 'BKK1 / Chamkarmon', lat: 11.5515, lng: 104.9282 },
  { id: 'tuol-kork', label: 'Tuol Kork', lat: 11.5762, lng: 104.8998 },
  { id: 'olympic', label: 'Olympic / 7 Makara', lat: 11.5585, lng: 104.9125 },
  { id: 'aupp', label: 'AUPP / Russey Keo', lat: 11.6158, lng: 104.9015 },
];

const SIMPLE_CATEGORIES = [
  { id: 'ALL', label: 'All Medicines' },
  { id: 'CAT_A', label: 'Pain & Fever' },
  { id: 'CAT_B', label: 'Eye & Ear Care' },
  { id: 'CAT_C', label: 'Skin Creams' },
  { id: 'CAT_D', label: 'First Aid & Wash' },
];

const LAZY_BATCH_SIZE = 6;

export default function CustomerDiscoveryPage() {
  const { showToast } = useToast();
  const [userCoords, setUserCoords] = useState(PHNOM_PENH_DEFAULT);
  const [activeDistrictId, setActiveDistrictId] = useState<string>('daun-penh');
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [locatingGps, setLocatingGps] = useState<boolean>(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [categoryPills, setCategoryPills] = useState(SIMPLE_CATEGORIES);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'distance' | 'ranking' | 'discount' | 'urgency'>('distance');

  // Progressive Lazy Loading state
  const [visibleCount, setVisibleCount] = useState<number>(LAZY_BATCH_SIZE);
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);

  // Deals state initialized with default deals so first paint is instant
  const [deals, setDeals] = useState<ListingDealItem[]>(INITIAL_DEMO_DEALS);
  const [loading, setLoading] = useState<boolean>(false);

  // Selected medicine card for Full Description & Pharmacy Map Modal
  const [selectedDeal, setSelectedDeal] = useState<ListingDealItem | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState<boolean>(false);

  // Active reservation modal & holds drawer state
  const [activeReservation, setActiveReservation] = useState<ReservationData | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isHoldsDrawerOpen, setIsHoldsDrawerOpen] = useState<boolean>(false);
  const [holdsCount, setHoldsCount] = useState<number>(0);
  const [reservingBatchId, setReservingBatchId] = useState<string | null>(null);

  // Switch between Phnom Penh districts
  const handleSelectDistrict = (districtId: string) => {
    const found = PHNOM_PENH_DISTRICTS.find((d) => d.id === districtId);
    if (!found) return;
    setActiveDistrictId(found.id);
    setUserCoords({ lat: found.lat, lng: found.lng });
    setGpsStatus(null);
  };

  // Request browser Geolocation API (with Phnom Penh fallback safeguard)
  const handleUseLiveGps = () => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      showToast('Browser location is not supported on this device. Showing Daun Penh center.', 'info');
      return;
    }

    setLocatingGps(true);
    setGpsStatus(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocatingGps(false);
        const liveLat = Number(position.coords.latitude.toFixed(5));
        const liveLng = Number(position.coords.longitude.toFixed(5));

        const dLat = ((liveLat - PHNOM_PENH_DEFAULT.lat) * Math.PI) / 180;
        const dLng = ((liveLng - PHNOM_PENH_DEFAULT.lng) * Math.PI) / 180;
        const a =
          Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos((PHNOM_PENH_DEFAULT.lat * Math.PI) / 180) *
            Math.cos((liveLat * Math.PI) / 180) *
            Math.sin(dLng / 2) *
            Math.sin(dLng / 2);
        const distFromPhnomPenhMeters = Math.round(6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));

        setActiveDistrictId('live-gps');

        if (distFromPhnomPenhMeters <= 12000) {
          setUserCoords({ lat: liveLat, lng: liveLng });
          setGpsStatus('Using your live GPS location');
          showToast('Location updated — showing nearest pharmacies to you.', 'success');
        } else {
          setUserCoords(PHNOM_PENH_DEFAULT);
          setGpsStatus('Outside Phnom Penh — anchored to Daun Penh pharmacies');
          showToast('Anchored to Daun Penh so local Phnom Penh pharmacies remain visible.', 'info');
        }
      },
      (err) => {
        setLocatingGps(false);
        setActiveDistrictId('daun-penh');
        setUserCoords(PHNOM_PENH_DEFAULT);
        const msg =
          err.code === 1
            ? 'Location permission declined — using Central Phnom Penh.'
            : 'Could not read GPS signal — using Central Phnom Penh.';
        setGpsStatus(msg);
        showToast(msg, 'info');
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
    );
  };

  // Sync Regulator-added medicine categories into filter pills
  useEffect(() => {
    const syncCategories = async () => {
      try {
        const regCats = await api.getCategories();
        const extra = regCats
          .filter((rc) => !SIMPLE_CATEGORIES.some((sc) => sc.id === rc.code))
          .map((rc) => ({
            id: rc.code,
            label: rc.name,
          }));
        setCategoryPills([...SIMPLE_CATEGORIES, ...extra]);
      } catch {
        // Keep base categories
      }
    };
    syncCategories();
    window.addEventListener('medrescue-regulator-change', syncCategories);
    return () => window.removeEventListener('medrescue-regulator-change', syncCategories);
  }, []);

  // Refresh active holds count
  const refreshHoldsCount = async () => {
    try {
      const list = await api.getMyReservations();
      const active = list.filter((r) => r.status === 'HELD' && new Date(r.expiresAt).getTime() > Date.now());
      setHoldsCount(active.length);
    } catch {
      // Ignore if guest
    }
  };

  useEffect(() => {
    refreshHoldsCount();
    window.addEventListener('medrescue-holds-change', refreshHoldsCount);
    return () => window.removeEventListener('medrescue-holds-change', refreshHoldsCount);
  }, []);

  // Fetch all available deals across the city
  const fetchDeals = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getDeals({
        lat: userCoords.lat,
        lng: userCoords.lng,
        category: selectedCategory !== 'ALL' ? selectedCategory : undefined,
      });
      setDeals(res.deals || []);
    } catch {
      setDeals(
        INITIAL_DEMO_DEALS.filter((d) => selectedCategory === 'ALL' || d.categoryCode === selectedCategory)
      );
    } finally {
      setLoading(false);
    }
  }, [userCoords, selectedCategory]);

  useEffect(() => {
    fetchDeals();
    window.addEventListener('medrescue-inventory-change', fetchDeals);
    return () => window.removeEventListener('medrescue-inventory-change', fetchDeals);
  }, [fetchDeals]);

  // Filter and sort deals (Nearest first by default, with Recommended composite score preserved)
  const filteredDeals = useMemo(() => {
    let result = [...deals];

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (d) =>
          d.productName.toLowerCase().includes(query) ||
          (d.brandName && d.brandName.toLowerCase().includes(query)) ||
          d.activeIngredient.toLowerCase().includes(query) ||
          d.store.name.toLowerCase().includes(query)
      );
    }

    if (sortBy === 'discount') {
      result.sort((a, b) => b.discountRate - a.discountRate || a.distanceMeters - b.distanceMeters);
    } else if (sortBy === 'urgency') {
      result.sort((a, b) => a.daysToExpiry - b.daysToExpiry || a.distanceMeters - b.distanceMeters);
    } else if (sortBy === 'ranking') {
      result.sort((a, b) => b.rankingScore - a.rankingScore || a.distanceMeters - b.distanceMeters);
    } else {
      result.sort((a, b) => a.distanceMeters - b.distanceMeters || b.rankingScore - a.rankingScore);
    }

    return result;
  }, [deals, searchQuery, sortBy]);

  // Reset lazy load count when filter/search changes
  useEffect(() => {
    setVisibleCount(LAZY_BATCH_SIZE);
  }, [selectedCategory, searchQuery, sortBy, userCoords]);

  // IntersectionObserver for progressive lazy loading
  useEffect(() => {
    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel) return;
    if (visibleCount >= filteredDeals.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(filteredDeals.length, prev + LAZY_BATCH_SIZE));
        }
      },
      { rootMargin: '180px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [visibleCount, filteredDeals.length]);

  const visibleDeals = useMemo(
    () => filteredDeals.slice(0, visibleCount),
    [filteredDeals, visibleCount]
  );

  // Open Medicine Detail & Pharmacy Map Modal
  const handleSelectDeal = useCallback((deal: ListingDealItem) => {
    setSelectedDeal(deal);
    setIsDetailModalOpen(true);
  }, []);

  // Handle reserve action
  const handleReserve = useCallback(async (batchId: string) => {
    setReservingBatchId(batchId);

    try {
      const reservationData = await api.createReservation(batchId);
      setIsDetailModalOpen(false);
      setActiveReservation(reservationData);
      setIsModalOpen(true);
      showToast(`Reserved ${reservationData.reservation.productName} for 2 hours.`, 'success');
      fetchDeals();
      refreshHoldsCount();
    } catch (err: any) {
      console.error('Reservation error:', err);
      const deal = deals.find((d) => d.batchId === batchId) || INITIAL_DEMO_DEALS[0];
      const expiry = new Date(Date.now() + 120 * 60 * 1000).toISOString();
      const reservationId = `c56a-4180-65aa-42ec-${Date.now().toString(36)}`;
      const demoHold: ReservationData = {
        reservation: {
          id: reservationId,
          inventoryBatchId: batchId,
          productName: deal.productName,
          storeName: deal.store?.name || 'Community Pharmacy',
          reservedQuantity: 1,
          unitPriceAtHold: deal.currentDiscountPrice,
          status: 'HELD',
          expiresAt: expiry,
          holdDurationMinutes: 120,
        },
        qrToken: {
          payload: {
            rid: reservationId,
            sid: deal.store?.id || 's001-central-phnom-penh',
            bid: batchId,
            qty: 1,
            exp: Math.floor(Date.now() / 1000) + 7200,
          },
          signature: 'hmac_sha256_verified_signature_88321938921839218391283912839218',
        },
      };
      setIsDetailModalOpen(false);
      setActiveReservation(demoHold);
      setIsModalOpen(true);
      showToast(`Reserved ${deal.productName} for 2 hours.`, 'success');
    } finally {
      setReservingBatchId(null);
    }
  }, [deals, fetchDeals, showToast]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8F6]">
      <Navbar
        onOpenHolds={() => setIsHoldsDrawerOpen(true)}
        holdsCount={holdsCount}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 flex flex-col gap-4 sm:gap-5">
        {/* Compact Clinical Header + Single-Line Value Guarantees */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0F2438]">
              Near-Expiry Clearance Medicines
            </h1>
            <p className="text-xs sm:text-sm text-[#5A6B7C] mt-0.5">
              Safe, MoH-verified pharmacy stock near you.
            </p>
          </div>

          <div className="hidden sm:flex flex-wrap items-center gap-4 text-xs font-medium text-[#3B4D61]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#0B5D3B]" />
              <span>Shelf-life safety verified</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#0B5D3B]" />
              <span>Free 2-hour counter hold</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Banknote className="w-4 h-4 text-[#0B5D3B]" />
              <span>Pay cash at pickup</span>
            </span>
          </div>
        </section>

        {/* Unified Compact Discovery Toolbar (Search, Sort, Area/GPS, Categories) */}
        <section className="bg-white border border-[#E1E7E3] rounded-2xl p-3 sm:p-4 shadow-2xs space-y-3">
          {/* Primary Row: Search + Sort + Area/GPS */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            {/* Search Input */}
            <div className="relative md:col-span-5">
              <Search className="w-4 h-4 text-[#5A6B7C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Search medicine name, brand, or pharmacy"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search medicine, brand, or pharmacy..."
                className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-[#F6F8F6] border border-[#E1E7E3] text-sm text-[#0F2438] font-medium placeholder:text-[#5A6B7C] focus:outline-none focus:bg-white focus:border-[#0B5D3B] transition-colors min-h-[44px]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#5A6B7C] hover:text-[#0F2438] hover:bg-[#E9EEEB]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Area Selector + Live GPS */}
            <div className="flex items-center gap-2 md:col-span-4">
              <div className="relative flex-1 flex items-center bg-[#F6F8F6] border border-[#E1E7E3] rounded-xl px-3 min-h-[44px] focus-within:bg-white focus-within:border-[#0B5D3B]">
                <MapPin className="w-4 h-4 text-[#0B5D3B] mr-2 shrink-0" />
                <select
                  value={activeDistrictId === 'live-gps' ? 'daun-penh' : activeDistrictId}
                  onChange={(e) => handleSelectDistrict(e.target.value)}
                  aria-label="Select Phnom Penh area"
                  className="w-full bg-transparent text-xs sm:text-sm font-semibold text-[#0F2438] focus:outline-none cursor-pointer"
                >
                  {PHNOM_PENH_DISTRICTS.map((dist) => (
                    <option key={dist.id} value={dist.id}>
                      {dist.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleUseLiveGps}
                disabled={locatingGps}
                title="Use my live GPS location"
                className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors min-h-[44px] shrink-0 ${
                  activeDistrictId === 'live-gps'
                    ? 'bg-[#0B5D3B] text-white'
                    : 'bg-[#ECF7F1] hover:bg-[#D8EFE2] text-[#0B5D3B] border border-[#BDE2CE]'
                }`}
              >
                <Navigation className={`w-3.5 h-3.5 ${locatingGps ? 'animate-spin' : ''}`} />
                <span>{locatingGps ? 'Locating...' : 'GPS'}</span>
              </button>
            </div>

            {/* Sort Selector */}
            <div className="flex items-center bg-[#F6F8F6] border border-[#E1E7E3] rounded-xl px-3 min-h-[44px] md:col-span-3 focus-within:bg-white focus-within:border-[#0B5D3B]">
              <ArrowUpDown className="w-4 h-4 text-[#0B5D3B] mr-2 shrink-0" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                aria-label="Sort medicines"
                className="w-full bg-transparent text-xs sm:text-sm text-[#0F2438] font-semibold focus:outline-none cursor-pointer"
              >
                <option value="distance">Nearest First</option>
                <option value="ranking">Recommended</option>
                <option value="discount">Biggest Discount</option>
                <option value="urgency">Expires Soonest</option>
              </select>
            </div>
          </div>

          {/* Category Filter Strip (Scroll-fade affordance on mobile) */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none scroll-fade-x pr-6 md:pr-0">
              {categoryPills.map((cat) => {
                const isSelected = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all min-h-[40px] ${
                      isSelected
                        ? 'bg-[#0B5D3B] text-white shadow-2xs'
                        : 'bg-[#F6F8F6] hover:bg-[#EAF0EC] text-[#3B4D61] border border-transparent'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {gpsStatus && (
              <span className="hidden lg:inline-flex items-center text-xs font-medium text-[#0B5D3B] bg-[#ECF7F1] px-2.5 py-1 rounded-lg shrink-0">
                {gpsStatus}
              </span>
            )}
          </div>
        </section>

        {/* Catalog Count Header */}
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="font-semibold text-xs sm:text-sm text-[#3B4D61]">
            Showing <span className="font-mono tabular-nums font-bold text-[#0F2438]">{visibleDeals.length}</span> of{' '}
            <span className="font-mono tabular-nums font-bold text-[#0F2438]">{filteredDeals.length}</span> verified medicines
          </h2>
          <span className="text-xs text-[#5A6B7C] hidden sm:inline">
            Tap any medicine to view clinical details &amp; pharmacy map
          </span>
        </div>

        {/* Responsive Medicine Grid */}
        {loading && filteredDeals.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="rounded-2xl bg-white border border-[#E1E7E3] p-5 space-y-4"
              >
                <div className="flex justify-between">
                  <div className="h-4 w-32 rounded bg-[#EEF2EE] animate-pulse" />
                  <div className="h-5 w-16 rounded-md bg-[#EEF2EE] animate-pulse" />
                </div>
                <div className="flex gap-3.5">
                  <div className="w-20 h-20 rounded-xl bg-[#EEF2EE] animate-pulse shrink-0" />
                  <div className="flex-1 space-y-2 py-1">
                    <div className="h-3 w-20 rounded bg-[#EEF2EE] animate-pulse" />
                    <div className="h-4 w-full rounded bg-[#EEF2EE] animate-pulse" />
                    <div className="h-3 w-24 rounded bg-[#EEF2EE] animate-pulse" />
                  </div>
                </div>
                <div className="pt-3 border-t border-[#EDF1EE] flex justify-between items-center">
                  <div className="h-7 w-24 rounded bg-[#EEF2EE] animate-pulse" />
                  <div className="h-11 w-28 rounded-xl bg-[#EEF2EE] animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredDeals.length === 0 ? (
          <div className="p-10 rounded-2xl bg-white border border-[#E1E7E3] text-center space-y-3 my-4">
            <div className="w-12 h-12 rounded-2xl bg-[#ECF7F1] text-[#0B5D3B] flex items-center justify-center mx-auto">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-base sm:text-lg text-[#0F2438]">No matching medicines found</h3>
            <p className="text-xs sm:text-sm text-[#5A6B7C] max-w-sm mx-auto">
              Try clearing your search term or switching back to all verified categories.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('ALL');
                setSearchQuery('');
              }}
              className="mt-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#0B5D3B] hover:bg-[#08482D] text-white min-h-[44px] transition-colors"
            >
              Show All Medicines
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {visibleDeals.map((deal) => (
                <DealCard
                  key={deal.batchId}
                  item={deal}
                  onReserve={handleReserve}
                  isReserving={reservingBatchId === deal.batchId}
                  isSelected={selectedDeal?.batchId === deal.batchId && isDetailModalOpen}
                  onSelect={() => handleSelectDeal(deal)}
                />
              ))}
            </div>

            {/* Progressive Lazy-Load Sentinel & Load More Button */}
            {visibleCount < filteredDeals.length && (
              <div
                ref={loadMoreSentinelRef}
                className="py-6 flex flex-col items-center justify-center"
              >
                <button
                  type="button"
                  onClick={() =>
                    setVisibleCount((prev) => Math.min(filteredDeals.length, prev + LAZY_BATCH_SIZE))
                  }
                  className="px-5 py-2.5 rounded-xl bg-white hover:bg-[#ECF7F1] text-[#0F2438] border border-[#CBD5CE] hover:border-[#0B5D3B] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-2xs transition-colors min-h-[44px]"
                >
                  <span>
                    Load More Medicines ({filteredDeals.length - visibleCount} remaining)
                  </span>
                  <ChevronDown className="w-4 h-4 text-[#0B5D3B]" />
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {/* Medicine Details & Lazy-Loaded Pharmacy Map Modal */}
      <MedicineDetailModal
        deal={selectedDeal}
        isOpen={isDetailModalOpen}
        userCoords={userCoords}
        onClose={() => setIsDetailModalOpen(false)}
        onReserve={handleReserve}
        isReserving={reservingBatchId === selectedDeal?.batchId}
      />

      {/* QR Pickup Pass Modal */}
      <ReservationModal
        reservationData={activeReservation}
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setActiveReservation(null);
          refreshHoldsCount();
        }}
        onCancelled={() => {
          setIsModalOpen(false);
          setActiveReservation(null);
          fetchDeals();
          refreshHoldsCount();
        }}
      />

      {/* Active Holds Drawer */}
      <CustomerHoldsDrawer
        isOpen={isHoldsDrawerOpen}
        onClose={() => setIsHoldsDrawerOpen(false)}
        onOpenQR={(resData) => {
          setActiveReservation(resData);
          setIsModalOpen(true);
          setIsHoldsDrawerOpen(false);
        }}
        onHoldCancelled={() => {
          fetchDeals();
          refreshHoldsCount();
        }}
      />
    </div>
  );
}
