'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
  PlusSquare, 
  MapPin, 
  ShoppingBag, 
  Phone,
  User,
  ChevronDown,
  LogOut,
  QrCode,
  Store
} from 'lucide-react';
import { api, getStoredToken, UserProfile } from '../lib/api';

interface NavbarProps {
  radius: number;
  onRadiusChange: (r: number) => void;
  userCoords: { lat: number; lng: number };
  onOpenHolds?: () => void;
  holdsCount?: number;
}

export default function Navbar({ radius, onRadiusChange, onOpenHolds, holdsCount = 0 }: NavbarProps) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [showAuthMenu, setShowAuthMenu] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const token = getStoredToken();
    if (token) {
      api.getProfile()
        .then(setUser)
        .catch(() => api.logout());
    }
  }, []);

  const handleQuickLogin = async (email: string) => {
    setLoading(true);
    try {
      const res = await api.login(email, 'Password@123456');
      setUser(res.user);
      setShowAuthMenu(false);
    } catch (err: any) {
      alert(`Login failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    api.logout();
    setUser(null);
    setShowAuthMenu(false);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white border-b-2 border-gray-200 shadow-xs">
      {/* Top Reassurance Hotline Bar for Elderly/Non-tech users */}
      <div className="bg-[#12263F] text-white text-xs py-1.5 px-4 text-center font-medium flex items-center justify-center gap-2">
        <Phone className="w-3.5 h-3.5 text-emerald-400" />
        <span>Need help reserving medicine? Free phone support: <strong className="text-emerald-300">(023) 880-990</strong></span>
        <span className="hidden md:inline text-gray-400">• Pay in cash at the pharmacy counter</span>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        {/* Friendly Logo */}
        <Link href="/" className="flex items-center gap-3 shrink-0">
          <div className="w-12 h-12 rounded-xl bg-emerald-800 flex items-center justify-center text-white shadow-xs">
            <PlusSquare className="w-7 h-7 stroke-[2.5]" />
          </div>
          <div>
            <span className="font-extrabold text-2xl tracking-tight text-[#12263F] block leading-none">
              MedRescue
            </span>
            <span className="text-xs text-emerald-800 font-bold tracking-wide mt-1 block">
              Clearance Medicines Near You
            </span>
          </div>
        </Link>

        {/* Action Controls: Distance, My Holds, Account */}
        <div className="flex items-center gap-3">
          {/* Simple Distance Pill */}
          <div className="flex items-center bg-[#F4F5F2] border-2 border-gray-300 rounded-xl px-3 py-2 text-sm text-[#12263F] font-bold">
            <MapPin className="w-4 h-4 text-emerald-800 mr-1.5 shrink-0" />
            <select
              value={radius}
              onChange={(e) => onRadiusChange(Number(e.target.value))}
              aria-label="Search distance"
              className="bg-transparent text-[#12263F] font-bold focus:outline-none cursor-pointer text-sm"
            >
              <option value={1000}>Within 1 km</option>
              <option value={3000}>Within 3 km</option>
              <option value={5000}>Within 5 km</option>
              <option value={10000}>Within 10 km</option>
            </select>
          </div>

          {/* Large Friendly "My Holds" Button */}
          {onOpenHolds && (
            <button
              onClick={onOpenHolds}
              className="flex items-center gap-2 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-xl px-4 py-2.5 text-sm transition-all shadow-xs min-h-[48px]"
              title="View your reserved medicines"
            >
              <ShoppingBag className="w-5 h-5" />
              <span>My Holds</span>
              {holdsCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-xs font-black bg-white text-emerald-900">
                  {holdsCount}
                </span>
              )}
            </button>
          )}

          {/* Simple User / Help Account Menu */}
          <div className="relative">
            <button
              onClick={() => setShowAuthMenu(!showAuthMenu)}
              className="flex items-center gap-2 bg-white hover:bg-gray-100 border-2 border-gray-300 rounded-xl px-3.5 py-2.5 text-sm font-bold text-[#12263F] min-h-[48px]"
            >
              <User className="w-5 h-5 text-gray-600" />
              <span className="hidden sm:inline">
                {user ? user.email.split('@')[0] : 'Sign In'}
              </span>
              <ChevronDown className="w-4 h-4 text-gray-500" />
            </button>

            {showAuthMenu && (
              <div className="absolute right-0 mt-2 w-64 rounded-xl bg-white border-2 border-gray-300 shadow-xl p-3 z-50 animate-in fade-in">
                <div className="text-xs font-bold text-gray-500 px-2 py-1 uppercase tracking-wider">
                  Test Customer Profiles
                </div>
                <div className="space-y-1 mt-1">
                  <button
                    disabled={loading}
                    onClick={() => handleQuickLogin('sopheap.customer@gmail.com')}
                    className="w-full text-left px-3 py-2 rounded-lg text-sm font-semibold hover:bg-emerald-50 text-[#12263F] transition-colors"
                  >
                    Sopheap (Customer)
                  </button>
                  <button
                    disabled={loading}
                    onClick={() => handleQuickLogin('vichea.customer@gmail.com')}
                    className="w-full text-left px-3 py-2 rounded-lg text-sm font-semibold hover:bg-amber-50 text-[#12263F] transition-colors"
                  >
                    Vichea (Customer)
                  </button>
                </div>

                <div className="mt-2 pt-2 border-t border-gray-200">
                  <div className="text-xs font-bold text-gray-400 px-2 py-1 uppercase tracking-wider">
                    Store Staff Access
                  </div>
                  <div className="flex items-center gap-3 px-2 pt-1 text-xs">
                    <Link href="/counter" className="text-emerald-800 font-bold hover:underline flex items-center gap-1">
                      <QrCode className="w-3.5 h-3.5" /> Staff Scanner
                    </Link>
                    <span>•</span>
                    <Link href="/merchant" className="text-emerald-800 font-bold hover:underline flex items-center gap-1">
                      <Store className="w-3.5 h-3.5" /> Pharmacy Portal
                    </Link>
                  </div>
                </div>

                <div className="mt-2 pt-2 border-t border-gray-200">
                  <Link
                    href="/login"
                    onClick={() => setShowAuthMenu(false)}
                    className="w-full flex items-center justify-center py-2 rounded-lg text-xs font-bold text-emerald-800 hover:bg-emerald-50"
                  >
                    {user ? 'Account Settings' : 'Customer Sign In / Register'}
                  </Link>

                  {user && (
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center justify-center gap-1.5 py-2 mt-1 rounded-lg text-xs font-bold text-red-700 hover:bg-red-50"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
