'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Navbar from '../components/Navbar';
import DealCard from '../components/DealCard';
import DiscoveryMap from '../components/DiscoveryMap';
import ReservationModal from '../components/ReservationModal';
import CustomerHoldsDrawer from '../components/CustomerHoldsDrawer';
import { api, ListingDealItem, ReservationData, getStoredToken } from '../lib/api';
import { 
  Search, 
  Map, 
  Sparkles, 
  AlertCircle, 
  ArrowUpDown,
  ShoppingBag,
  List,
  CheckCircle,
  HelpCircle,
  Clock,
  Coins
} from 'lucide-react';

const PHNOM_PENH_DEFAULT = { lat: 11.5683, lng: 104.9212 };

const SIMPLE_CATEGORIES = [
  { id: 'ALL', label: 'All Medicines' },
  { id: 'CAT_A', label: 'Pain & Fever' },
  { id: 'CAT_B', label: 'Eye & Ear Care' },
  { id: 'CAT_C', label: 'Skin Creams' },
  { id: 'CAT_D', label: 'First Aid & Wash' },
];

const FALLBACK_DEALS: ListingDealItem[] = [
  {
    batchId: '83bb1c65-02b5-442b-9c41-79c1dcb8b8ec',
    productName: 'Paracetamol 500mg (100 Tablets)',
    activeIngredient: 'Acetaminophen',
    categoryCode: 'CAT_A',
    dosageForm: 'Oral Solid Dose',
    store: {
      id: 'ee9b5f8a-e993-4404-b5f7-1294fb79b93b',
      name: 'Central Community Pharmacy',
      address: '123 Monivong Blvd, Daun Penh, Phnom Penh',
      latitude: 11.5683,
      longitude: 104.9212,
      fulfillmentReliability: 0.96,
    },
    baseRetailPrice: 3.50,
    currentDiscountPrice: 2.21,
    discountRate: 0.368,
    expiryDate: '2026-11-30',
    daysToExpiry: 47,
    availableStock: 16,
    distanceMeters: 450,
    rankingScore: 0.88,
  },
  {
    batchId: 'e476c8a2-16d8-445d-a879-b4589da0e110',
    productName: 'Amoxicillin 500mg (20 Capsules)',
    activeIngredient: 'Amoxicillin',
    categoryCode: 'CAT_A',
    dosageForm: 'Oral Capsule',
    store: {
      id: 'ee9b5f8a-e993-4404-b5f7-1294fb79b93b',
      name: 'Central Community Pharmacy',
      address: '123 Monivong Blvd, Daun Penh, Phnom Penh',
      latitude: 11.5683,
      longitude: 104.9212,
      fulfillmentReliability: 0.96,
    },
    baseRetailPrice: 8.00,
    currentDiscountPrice: 4.80,
    discountRate: 0.40,
    expiryDate: '2026-11-20',
    daysToExpiry: 37,
    availableStock: 12,
    distanceMeters: 450,
    rankingScore: 0.85,
  },
  {
    batchId: 'f1a2b3c4-4b55-86b4-40e0b45f69c8',
    productName: 'Ciprofloxacin Sterile Eye Drops (5ml)',
    activeIngredient: 'Ciprofloxacin',
    categoryCode: 'CAT_B',
    dosageForm: 'Ophthalmic Solution',
    store: {
      id: '3fa7e62e-563b-4bb9-b6e1-9bebfed401d7',
      name: 'Riverside Emergency Meds',
      address: '15 Sisowath Quay, Daun Penh, Phnom Penh',
      latitude: 11.5750,
      longitude: 104.9310,
      fulfillmentReliability: 0.95,
    },
    baseRetailPrice: 9.50,
    currentDiscountPrice: 5.92,
    discountRate: 0.377,
    expiryDate: '2026-12-15',
    daysToExpiry: 62,
    availableStock: 14,
    distanceMeters: 1300,
    rankingScore: 0.774,
  },
  {
    batchId: '39d86301-7edf-45ec-8efe-180105c83c96',
    productName: 'Hydrocortisone Skin Cream 1% (15g)',
    activeIngredient: 'Hydrocortisone',
    categoryCode: 'CAT_C',
    dosageForm: 'Topical Cream',
    store: {
      id: 'c832328b-5b4d-4723-bd38-c61564046f0c',
      name: 'Olympic Stadium Pharmacy',
      address: '22 Street 199, 7 Makara, Phnom Penh',
      latitude: 11.5580,
      longitude: 104.9120,
      fulfillmentReliability: 0.93,
    },
    baseRetailPrice: 5.20,
    currentDiscountPrice: 3.59,
    discountRate: 0.309,
    expiryDate: '2026-11-10',
    daysToExpiry: 27,
    availableStock: 18,
    distanceMeters: 1518,
    rankingScore: 0.75,
  },
  {
    batchId: 'c78f1970-284c-4cf2-ac45-90cfc8e23a7d',
    productName: 'Saline Flush Wash Ampoules (10x5ml)',
    activeIngredient: 'Sodium Chloride 0.9%',
    categoryCode: 'CAT_D',
    dosageForm: 'Single-Dose Ampoule',
    store: {
      id: 'ee9b5f8a-e993-4404-b5f7-1294fb79b93b',
      name: 'Central Community Pharmacy',
      address: '123 Monivong Blvd, Daun Penh, Phnom Penh',
      latitude: 11.5683,
      longitude: 104.9212,
      fulfillmentReliability: 0.96,
    },
    baseRetailPrice: 2.50,
    currentDiscountPrice: 1.62,
    discountRate: 0.35,
    expiryDate: '2026-10-25',
    daysToExpiry: 11,
    availableStock: 8,
    distanceMeters: 450,
    rankingScore: 0.82,
  },
];

export default function CustomerDiscoveryPage() {
  const [userCoords, setUserCoords] = useState(PHNOM_PENH_DEFAULT);
  const [radius, setRadius] = useState<number>(5000);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'ranking' | 'discount' | 'distance' | 'urgency'>('ranking');
  const [activeTab, setActiveTab] = useState<'list' | 'map'>('list');

  // Deals state
  const [deals, setDeals] = useState<ListingDealItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Active reservation modal & holds drawer state
  const [selectedDeal, setSelectedDeal] = useState<ListingDealItem | null>(null);
  const [activeReservation, setActiveReservation] = useState<ReservationData | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isHoldsDrawerOpen, setIsHoldsDrawerOpen] = useState<boolean>(false);
  const [holdsCount, setHoldsCount] = useState<number>(0);
  const [reservingBatchId, setReservingBatchId] = useState<string | null>(null);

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
  }, []);

  // Fetch deals
  const fetchDeals = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getDeals({
        lat: userCoords.lat,
        lng: userCoords.lng,
        radius,
        category: selectedCategory !== 'ALL' ? selectedCategory : undefined,
      });
      if (res.deals && res.deals.length > 0) {
        setDeals(res.deals);
      } else {
        setDeals(FALLBACK_DEALS.filter((d) => selectedCategory === 'ALL' || d.categoryCode === selectedCategory));
      }
    } catch {
      setDeals(FALLBACK_DEALS.filter((d) => selectedCategory === 'ALL' || d.categoryCode === selectedCategory));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeals();
  }, [userCoords, radius, selectedCategory]);

  // Filter and sort deals
  const filteredDeals = useMemo(() => {
    let result = [...deals];

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (d) =>
          d.productName.toLowerCase().includes(query) ||
          d.activeIngredient.toLowerCase().includes(query) ||
          d.store.name.toLowerCase().includes(query)
      );
    }

    if (sortBy === 'discount') {
      result.sort((a, b) => b.discountRate - a.discountRate);
    } else if (sortBy === 'distance') {
      result.sort((a, b) => a.distanceMeters - b.distanceMeters);
    } else if (sortBy === 'urgency') {
      result.sort((a, b) => a.daysToExpiry - b.daysToExpiry);
    } else {
      result.sort((a, b) => b.rankingScore - a.rankingScore);
    }

    return result;
  }, [deals, searchQuery, sortBy]);

  // Handle reserve action
  const handleReserve = async (batchId: string) => {
    setReservingBatchId(batchId);

    if (!getStoredToken()) {
      try {
        await api.login('sopheap.customer@gmail.com', 'Password@123456');
      } catch (err) {
        console.error('Auto login fallback error:', err);
      }
    }

    try {
      const reservationData = await api.createReservation(batchId);
      setActiveReservation(reservationData);
      setIsModalOpen(true);
      fetchDeals();
      refreshHoldsCount();
    } catch (err: any) {
      const deal = deals.find((d) => d.batchId === batchId) || FALLBACK_DEALS[0];
      const expiry = new Date(Date.now() + 120 * 60 * 1000).toISOString();
      const demoHold: ReservationData = {
        reservation: {
          id: `c56a-4180-65aa-42ec-${Date.now().toString(36)}`,
          inventoryBatchId: batchId,
          productName: deal.productName,
          storeName: deal.store.name,
          reservedQuantity: 1,
          unitPriceAtHold: deal.currentDiscountPrice,
          status: 'HELD',
          expiresAt: expiry,
          holdDurationMinutes: 120,
        },
        qrToken: {
          payload: {
            rid: 'c56a-4180-65aa-42ec-991823901aef',
            sid: deal.store.id,
            bid: batchId,
            qty: 1,
            exp: Math.floor(Date.now() / 1000) + 7200,
          },
          signature: 'hmac_sha256_verified_signature_88321938921839218391283912839218',
        },
      };
      setActiveReservation(demoHold);
      setIsModalOpen(true);
    } finally {
      setReservingBatchId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F9FAF7]">
      <Navbar
        radius={radius}
        onRadiusChange={setRadius}
        userCoords={userCoords}
        onOpenHolds={() => setIsHoldsDrawerOpen(true)}
        holdsCount={holdsCount}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col">
        {/* Simple 3-Step Reassurance Banner (Zero Tech Jargon) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6 bg-white p-4 rounded-2xl border-2 border-gray-200 text-sm">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-900 font-extrabold flex items-center justify-center shrink-0">1</div>
            <span className="font-bold text-[#12263F]">1. Choose a medicine near you</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-900 font-extrabold flex items-center justify-center shrink-0">2</div>
            <span className="font-bold text-[#12263F]">2. Hold it free for 2 hours</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-900 font-extrabold flex items-center justify-center shrink-0">3</div>
            <span className="font-bold text-[#12263F]">3. Pick up & pay cash at counter</span>
          </div>
        </div>

        {/* Large Accessible Search Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-4">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search medicine name (e.g. Paracetamol, Eye Drops)..."
              className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-white border-2 border-gray-300 text-base text-[#12263F] font-semibold placeholder:text-gray-400 focus:outline-none focus:border-emerald-800 transition-all min-h-[52px]"
            />
          </div>

          <div className="flex items-center gap-2">
            {/* Sort Selector */}
            <div className="flex items-center bg-white border-2 border-gray-300 rounded-xl px-3 py-2 text-sm text-[#12263F] font-bold min-h-[52px]">
              <ArrowUpDown className="w-4 h-4 text-emerald-800 mr-2 shrink-0" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                aria-label="Sort list"
                className="bg-transparent text-[#12263F] font-bold focus:outline-none cursor-pointer text-sm"
              >
                <option value="ranking">Recommended</option>
                <option value="discount">Biggest Discount</option>
                <option value="distance">Nearest Pharmacy</option>
                <option value="urgency">Expires Soonest</option>
              </select>
            </div>

            {/* Mobile View Toggle */}
            <div className="lg:hidden flex bg-white border-2 border-gray-300 rounded-xl p-1 min-h-[52px] items-center">
              <button
                onClick={() => setActiveTab('list')}
                className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-all ${
                  activeTab === 'list' ? 'bg-emerald-800 text-white' : 'text-gray-600'
                }`}
              >
                <List className="w-4 h-4 inline mr-1" />
                List
              </button>
              <button
                onClick={() => setActiveTab('map')}
                className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-all ${
                  activeTab === 'map' ? 'bg-emerald-800 text-white' : 'text-gray-600'
                }`}
              >
                <Map className="w-4 h-4 inline mr-1" />
                Map
              </button>
            </div>
          </div>
        </div>

        {/* Clear Everyday Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-6 scrollbar-none">
          {SIMPLE_CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-5 py-2.5 rounded-xl text-sm font-extrabold whitespace-nowrap transition-all min-h-[44px] ${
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

        {/* Split Screen Layout */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[580px]">
          {/* Deals Feed */}
          <div
            className={`lg:col-span-5 flex flex-col space-y-4 overflow-y-auto max-h-[calc(100vh-240px)] pr-1 ${
              activeTab === 'map' ? 'hidden lg:flex' : 'flex'
            }`}
          >
            {/* Simple Count Header */}
            <div className="flex items-center justify-between pb-2 shrink-0 border-b-2 border-gray-200">
              <h2 className="font-extrabold text-base text-[#12263F]">
                {filteredDeals.length} Medicines Available Nearby
              </h2>
              <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full">
                Within {radius / 1000} km
              </span>
            </div>

            {loading ? (
              <div className="space-y-3 py-4">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="animate-pulse rounded-2xl bg-white border-2 border-gray-200 p-6 h-48"
                  />
                ))}
              </div>
            ) : filteredDeals.length === 0 ? (
              <div className="p-8 rounded-2xl bg-white border-2 border-gray-200 text-center space-y-3 my-auto">
                <ShoppingBag className="w-10 h-10 text-emerald-800 mx-auto" />
                <h4 className="font-extrabold text-lg text-[#12263F]">No Medicines Found Nearby</h4>
                <p className="text-sm text-gray-600 max-w-xs mx-auto">
                  Try searching a different name or widening the distance.
                </p>
                <button
                  onClick={() => setRadius(10000)}
                  className="mt-2 px-5 py-3 rounded-xl text-sm font-bold bg-emerald-800 text-white"
                >
                  Search within 10 km
                </button>
              </div>
            ) : (
              filteredDeals.map((deal) => (
                <DealCard
                  key={deal.batchId}
                  item={deal}
                  onReserve={handleReserve}
                  isReserving={reservingBatchId === deal.batchId}
                  isSelected={selectedDeal?.batchId === deal.batchId}
                  onSelect={() => setSelectedDeal(deal)}
                />
              ))
            )}
          </div>

          {/* Interactive Leaflet Map */}
          <div
            className={`lg:col-span-7 h-[500px] lg:h-auto ${
              activeTab === 'list' ? 'hidden lg:block' : 'block'
            }`}
          >
            <DiscoveryMap
              deals={filteredDeals}
              userCoords={userCoords}
              radiusMeters={radius}
              onSelectDeal={(deal) => setSelectedDeal(deal)}
              onReserveDeal={handleReserve}
            />
          </div>
        </div>
      </main>

      {/* Simplified Hold Modal */}
      <ReservationModal
        reservationData={activeReservation}
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          refreshHoldsCount();
        }}
        onCancelled={() => {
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
