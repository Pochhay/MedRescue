'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Navbar from '../components/Navbar';
import DealCard from '../components/DealCard';
import DiscoveryMap from '../components/DiscoveryMap';
import ReservationModal from '../components/ReservationModal';
import { api, ListingDealItem, ReservationData, getStoredToken } from '../lib/api';
import { 
  Search, 
  Filter, 
  Map, 
  ListFilter, 
  Sparkles, 
  AlertCircle, 
  Clock,
  ArrowUpDown
} from 'lucide-react';

const PHNOM_PENH_DEFAULT = { lat: 11.5683, lng: 104.9212 };

const CATEGORIES = [
  { id: 'ALL', label: 'All Medications', icon: '✨' },
  { id: 'CAT_A', label: 'Oral OTC (Cat A)', icon: '💊' },
  { id: 'CAT_B', label: 'Eye/Ear Drops (Cat B)', icon: '👁️' },
  { id: 'CAT_C', label: 'Topical & Derm (Cat C)', icon: '🧴' },
  { id: 'CAT_D', label: 'Single-Dose / First Aid', icon: '🩹' },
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

  // Active reservation modal state
  const [selectedDeal, setSelectedDeal] = useState<ListingDealItem | null>(null);
  const [activeReservation, setActiveReservation] = useState<ReservationData | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [reservingBatchId, setReservingBatchId] = useState<string | null>(null);

  // Fetch deals from backend PostGIS endpoint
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
      setDeals(res.deals || []);
    } catch (err: any) {
      console.error('Failed to fetch deals:', err);
      setError(err.message || 'Failed to connect to MedRescue clearance engine');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeals();
  }, [userCoords, radius, selectedCategory]);

  // Filter and sort deals locally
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

    // Sort order
    if (sortBy === 'discount') {
      result.sort((a, b) => b.discountRate - a.discountRate);
    } else if (sortBy === 'distance') {
      result.sort((a, b) => a.distanceMeters - b.distanceMeters);
    } else if (sortBy === 'urgency') {
      result.sort((a, b) => a.daysToExpiry - b.daysToExpiry);
    } else {
      // Default: Multi-objective ranking score
      result.sort((a, b) => b.rankingScore - a.rankingScore);
    }

    return result;
  }, [deals, searchQuery, sortBy]);

  // Handle reserve action
  const handleReserve = async (batchId: string) => {
    setReservingBatchId(batchId);

    // Auto-login test customer if not signed in yet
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
      // Refresh deals list to show updated stock
      fetchDeals();
    } catch (err: any) {
      alert(`Reservation Failed: ${err.message}`);
    } finally {
      setReservingBatchId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0b0f19]">
      <Navbar radius={radius} onRadiusChange={setRadius} userCoords={userCoords} />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col">
        {/* Category Pills Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-4 scrollbar-none">
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  isSelected
                    ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20 scale-[1.02]'
                    : 'bg-slate-900/80 text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-slate-800/80'
                }`}
              >
                <span>{cat.icon}</span>
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search & Sort Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-5">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by medicine, active ingredient, or pharmacy..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/90 border border-slate-800 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-colors"
            />
          </div>

          <div className="flex items-center gap-2">
            {/* Sort Selector */}
            <div className="flex items-center bg-slate-900/90 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 mr-2" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                aria-label="Sort Deals By"
                className="bg-transparent text-slate-200 font-semibold focus:outline-none cursor-pointer text-xs"
              >
                <option value="ranking" className="bg-slate-900 text-slate-200">Best Match (PostGIS Score)</option>
                <option value="discount" className="bg-slate-900 text-slate-200">Highest Markdown</option>
                <option value="distance" className="bg-slate-900 text-slate-200">Nearest Pharmacy</option>
                <option value="urgency" className="bg-slate-900 text-slate-200">Expiry Urgency</option>
              </select>
            </div>

            {/* Mobile View Toggle */}
            <div className="lg:hidden flex bg-slate-900 border border-slate-800 rounded-xl p-1">
              <button
                onClick={() => setActiveTab('list')}
                className={`p-1.5 rounded-lg text-xs font-semibold ${
                  activeTab === 'list' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'
                }`}
              >
                List
              </button>
              <button
                onClick={() => setActiveTab('map')}
                className={`p-1.5 rounded-lg text-xs font-semibold ${
                  activeTab === 'map' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'
                }`}
              >
                Map
              </button>
            </div>
          </div>
        </div>

        {/* Split Screen Layout (Deals List + Interactive Map) */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[580px]">
          {/* Deals Feed (Left 5 Cols) */}
          <div
            className={`lg:col-span-5 flex flex-col space-y-3.5 overflow-y-auto max-h-[calc(100vh-230px)] pr-1 ${
              activeTab === 'map' ? 'hidden lg:flex' : 'flex'
            }`}
          >
            {/* Telemetry Header */}
            <div className="flex items-center justify-between pb-2 mb-1 shrink-0 border-b border-slate-800/80">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <h2 className="font-bold text-xs sm:text-sm text-slate-100">
                  {filteredDeals.length} Clearance Lines in Radius
                </h2>
              </div>
              <div className="text-xs text-slate-400 flex items-center gap-1">
                <span className="px-2 py-0.5 rounded-full bg-cyan-950/80 text-cyan-400 border border-cyan-800/60 font-mono text-[10px] font-semibold">
                  ST_DWithin {radius / 1000}km
                </span>
              </div>
            </div>

            {loading ? (
              <div className="space-y-4 py-8">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="animate-pulse rounded-2xl bg-slate-900/60 border border-slate-800 p-5 h-44"
                  />
                ))}
              </div>
            ) : error ? (
              <div className="p-6 rounded-2xl bg-rose-950/20 border border-rose-800/40 text-center space-y-2">
                <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
                <h4 className="font-bold text-rose-300">Connection Error</h4>
                <p className="text-xs text-rose-200/80">{error}</p>
                <button
                  onClick={fetchDeals}
                  className="mt-3 px-4 py-2 rounded-xl text-xs font-bold bg-rose-900 hover:bg-rose-800 text-rose-100"
                >
                  Retry Connection
                </button>
              </div>
            ) : filteredDeals.length === 0 ? (
              <div className="p-8 rounded-2xl bg-slate-900/40 border border-slate-800/80 text-center space-y-2 my-auto">
                <Sparkles className="w-8 h-8 text-cyan-400 mx-auto opacity-60" />
                <h4 className="font-bold text-slate-200">No Near-Expiry Deals in Radius</h4>
                <p className="text-xs text-slate-400 max-w-xs mx-auto">
                  Try widening your search radius (e.g. 10km or 20km) or switching category filters.
                </p>
                <button
                  onClick={() => setRadius(10000)}
                  className="mt-2 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-slate-700"
                >
                  Expand Radius to 10 km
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

          {/* Interactive Leaflet Map (Right 7 Cols) */}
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

      {/* 120-minute Lease Hold Modal with Canvas Dynamic QR */}
      <ReservationModal
        reservationData={activeReservation}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCancelled={() => {
          fetchDeals();
        }}
      />
    </div>
  );
}
