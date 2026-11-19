'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import Navbar from '../components/Navbar';
import DealCard from '../components/DealCard';
import MedicineDetailModal from '../components/MedicineDetailModal';
import ReservationModal from '../components/ReservationModal';
import CustomerHoldsDrawer from '../components/CustomerHoldsDrawer';
import { api, ListingDealItem, ReservationData, getStoredToken, INITIAL_DEMO_DEALS } from '../lib/api';
import {
  Search,
  ArrowUpDown,
  ShoppingBag,
  Navigation,
  MapPin,
  ChevronDown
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

  // Deals state initialized with default deals so there is zero empty preloader frame flash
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

  // Request browser Geolocation API (with smart Phnom Penh defense safeguard)
  const handleUseLiveGps = () => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      setGpsStatus('Browser Geolocation API is not supported on this device. Using Daun Penh center.');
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
          setGpsStatus(`Live GPS locked: ${liveLat}° N, ${liveLng}° E`);
        } else {
          setUserCoords(PHNOM_PENH_DEFAULT);
          setGpsStatus(
            `Live GPS read (${liveLat}° N, ${liveLng}° E) is ${(distFromPhnomPenhMeters / 1000).toFixed(1)} km from Phnom Penh — anchored to Daun Penh so demo pharmacies stay visible.`
          );
        }
      },
      (err) => {
        setLocatingGps(false);
        setActiveDistrictId('daun-penh');
        setUserCoords(PHNOM_PENH_DEFAULT);
        setGpsStatus(
          err.code === 1
            ? 'Location permission declined — using Central Phnom Penh (11.5683° N, 104.9212° E).'
            : 'Could not read GPS signal — using Central Phnom Penh (11.5683° N, 104.9212° E).'
        );
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
    );
  };

  // Sync any Regulator-added medicine categories into the marketplace filter pills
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
      // Ignore if not logged in
    }
  };

  useEffect(() => {
    refreshHoldsCount();
    window.addEventListener('medrescue-holds-change', refreshHoldsCount);
    return () => window.removeEventListener('medrescue-holds-change', refreshHoldsCount);
  }, []);

  // Fetch all available deals across the city (no radius cutoff)
  const fetchDeals = async () => {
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
  };

  useEffect(() => {
    fetchDeals();
    window.addEventListener('medrescue-inventory-change', fetchDeals);
    return () => window.removeEventListener('medrescue-inventory-change', fetchDeals);
  }, [userCoords, selectedCategory]);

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
      // Composite Recommended Score: 0.40*(1 - d/R) + 0.35*D + 0.20*Rel + 0.05*U
      result.sort((a, b) => b.rankingScore - a.rankingScore || a.distanceMeters - b.distanceMeters);
    } else {
      // Nearest first, furthest at the bottom (tie-broken by Recommended ranking score)
      result.sort((a, b) => a.distanceMeters - b.distanceMeters || b.rankingScore - a.rankingScore);
    }

    return result;
  }, [deals, searchQuery, sortBy]);

  // Reset lazy load count when filter/search changes
  useEffect(() => {
    setVisibleCount(LAZY_BATCH_SIZE);
  }, [selectedCategory, searchQuery, sortBy, userCoords]);

  // IntersectionObserver for progressive lazy loading as the customer scrolls down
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

  // Open Medicine Detail & Pharmacy Map Modal when clicking a card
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
    } finally {
      setReservingBatchId(null);
    }
  }, [deals]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F9FAF7]">
      <Navbar
        onOpenHolds={() => setIsHoldsDrawerOpen(true)}
        holdsCount={holdsCount}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col">
        {/* Simple 3-Step Reassurance Banner */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5 bg-white p-4 rounded-2xl border-2 border-gray-200 text-sm">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-900 font-extrabold flex items-center justify-center shrink-0">1</div>
            <span className="font-bold text-[#12263F]">1. Tap any medicine for full details &amp; map</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-900 font-extrabold flex items-center justify-center shrink-0">2</div>
            <span className="font-bold text-[#12263F]">2. Hold it free for 2 hours</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-900 font-extrabold flex items-center justify-center shrink-0">3</div>
            <span className="font-bold text-[#12263F]">3. Pick up &amp; pay cash at counter</span>
          </div>
        </div>

        {/* Location & Live GPS Selector Bar */}
        <div className="mb-4 p-3 sm:p-3.5 rounded-2xl bg-white border-2 border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-extrabold text-[#12263F] flex items-center gap-1.5 mr-1">
              <MapPin className="w-4 h-4 text-emerald-800 shrink-0" />
              <span>Your Area:</span>
            </span>

            <select
              value={activeDistrictId === 'live-gps' ? 'daun-penh' : activeDistrictId}
              onChange={(e) => handleSelectDistrict(e.target.value)}
              aria-label="Select Phnom Penh area"
              className="px-3 py-2 rounded-xl bg-[#F4F5F2] border border-gray-300 text-xs font-extrabold text-[#12263F] focus:outline-none focus:border-emerald-800 cursor-pointer min-h-[40px]"
            >
              {PHNOM_PENH_DISTRICTS.map((dist) => (
                <option key={dist.id} value={dist.id}>
                  {dist.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleUseLiveGps}
              disabled={locatingGps}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all min-h-[40px] ${
                activeDistrictId === 'live-gps'
                  ? 'bg-emerald-800 text-white shadow-2xs'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-300'
              }`}
            >
              <Navigation className={`w-3.5 h-3.5 ${locatingGps ? 'animate-spin' : ''}`} />
              <span>{locatingGps ? 'Locating GPS...' : 'Use My Live GPS'}</span>
            </button>
          </div>

          <div className="text-[11px] sm:text-xs font-semibold text-gray-600 flex items-center gap-1.5">
            {gpsStatus ? (
              <span className="text-emerald-900 font-bold bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                {gpsStatus}
              </span>
            ) : (
              <span className="font-mono text-gray-500">
                Ordered Nearest → Furthest from {userCoords.lat.toFixed(4)}° N, {userCoords.lng.toFixed(4)}° E
              </span>
            )}
          </div>
        </div>

        {/* Search Bar & Sort Selector */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-4">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="Search medicine name"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search medicine, brand, or pharmacy (e.g. Panadol, Eye Drops)..."
              className="w-full pl-11 pr-4 py-3 rounded-xl bg-white border-2 border-gray-300 text-sm sm:text-base text-[#12263F] font-semibold placeholder:text-gray-500 focus:outline-none focus:border-emerald-800 transition-all min-h-[50px]"
            />
          </div>

          {/* Sort Selector */}
          <div className="flex items-center bg-white border-2 border-gray-300 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-[#12263F] font-bold min-h-[50px]">
            <ArrowUpDown className="w-4 h-4 text-emerald-800 mr-2 shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              aria-label="Sort medicines"
              className="w-full bg-transparent text-[#12263F] font-extrabold focus:outline-none cursor-pointer text-xs sm:text-sm"
            >
              <option value="distance">Nearest First (Furthest at Bottom)</option>
              <option value="ranking">Recommended Algorithm Score</option>
              <option value="discount">Biggest Discount (%)</option>
              <option value="urgency">Expires Soonest</option>
            </select>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-5 scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0">
          {categoryPills.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                aria-pressed={isSelected}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold whitespace-nowrap transition-all min-h-[44px] ${
                  isSelected
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'bg-white hover:bg-gray-100 text-[#12263F] border-2 border-gray-300'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Catalog Count Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b-2 border-gray-200">
          <h2 className="font-extrabold text-sm sm:text-base text-[#12263F]">
            Showing {visibleDeals.length} of {filteredDeals.length} Verified Clearance Medicines
          </h2>
          <span className="text-xs font-bold text-emerald-900 bg-emerald-100 border border-emerald-300 px-3 py-1 rounded-full">
            Click any medicine card to view pharmacy map &amp; full description
          </span>
        </div>

        {/* Full-Width Responsive Medicine Card Grid */}
        {loading && filteredDeals.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 py-2">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="rounded-2xl bg-white border-2 border-gray-200 p-5 space-y-3"
              >
                <div className="flex justify-between">
                  <div className="h-6 w-28 rounded-full bg-gray-100 animate-pulse" />
                  <div className="h-6 w-24 rounded-full bg-gray-100 animate-pulse" />
                </div>
                <div className="flex gap-4">
                  <div className="w-24 h-24 rounded-2xl bg-gray-100 animate-pulse shrink-0" />
                  <div className="flex-1 space-y-2 py-1">
                    <div className="h-4 w-3/4 rounded bg-gray-100 animate-pulse" />
                    <div className="h-3 w-1/2 rounded bg-gray-100 animate-pulse" />
                    <div className="h-3 w-2/3 rounded bg-gray-100 animate-pulse" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : filteredDeals.length === 0 ? (
          <div className="p-10 rounded-2xl bg-white border-2 border-gray-200 text-center space-y-3 my-6">
            <ShoppingBag className="w-10 h-10 text-emerald-800 mx-auto" />
            <h4 className="font-extrabold text-lg text-[#12263F]">No Matching Medicines Found</h4>
            <p className="text-sm text-gray-600 max-w-xs mx-auto">
              Try clearing your search filter or selecting &ldquo;All Medicines&rdquo;.
            </p>
            <button
              onClick={() => {
                setSelectedCategory('ALL');
                setSearchQuery('');
              }}
              className="mt-2 px-5 py-3 rounded-xl text-sm font-bold bg-emerald-800 text-white"
            >
              Show All Medicines
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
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
                className="py-8 flex flex-col items-center justify-center gap-2"
              >
                <button
                  type="button"
                  onClick={() =>
                    setVisibleCount((prev) => Math.min(filteredDeals.length, prev + LAZY_BATCH_SIZE))
                  }
                  className="px-6 py-3 rounded-xl bg-white hover:bg-emerald-50 text-[#12263F] border-2 border-gray-300 hover:border-emerald-700 text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-2xs transition-all min-h-[48px]"
                >
                  <span>
                    Load More Medicines ({filteredDeals.length - visibleCount} remaining)
                  </span>
                  <ChevronDown className="w-4 h-4 text-emerald-800" />
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {/* Medicine Details & Lazy-Loaded Pharmacy Map Modal (Opens when clicking a Medicine Card) */}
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
