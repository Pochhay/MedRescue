'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  ShieldCheck, 
  MapPin, 
  ShoppingBag, 
  UserCheck, 
  LogOut,
  ChevronDown,
  Clock,
  Store,
  QrCode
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
  const pathname = usePathname();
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
    <header className="sticky top-0 z-40 w-full border-b border-gray-200 bg-white/95 backdrop-blur-md shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Logo & Brand */}
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-lg bg-sky-600 flex items-center justify-center text-white shadow-xs group-hover:bg-sky-700 transition-colors">
              <ShieldCheck className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-lg tracking-tight text-gray-900">
                  MedRescue
                </span>
              </div>
              <p className="text-[11px] text-gray-500 font-medium -mt-0.5">Medicine Clearance Marketplace</p>
            </div>
          </Link>

          {/* Customer Navigation Tab (Customer Deals only) */}
          <nav className="flex items-center">
            <Link
              href="/"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[38px] ${
                pathname === '/'
                  ? 'bg-sky-50 text-sky-700 border border-sky-100'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5 text-sky-600" />
              <span>Customer Deals</span>
            </Link>
          </nav>
        </div>

        {/* Controls: Location & Radius & My Holds & Account */}
        <div className="flex items-center gap-3">
          {/* Location & Radius Dropdown */}
          <div className="flex items-center bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs text-gray-700">
            <MapPin className="w-3.5 h-3.5 text-sky-600 mr-1.5 shrink-0" />
            <span className="hidden sm:inline font-medium text-gray-800 mr-1.5">Phnom Penh</span>
            <div className="h-3 w-[1px] bg-gray-200 mx-1 hidden sm:block" />
            <select
              value={radius}
              onChange={(e) => onRadiusChange(Number(e.target.value))}
              aria-label="Filter Search Radius"
              className="bg-transparent text-gray-900 font-semibold focus:outline-none cursor-pointer text-xs"
            >
              <option value={1000}>1 km</option>
              <option value={3000}>3 km</option>
              <option value={5000}>5 km</option>
              <option value={10000}>10 km</option>
              <option value={20000}>20 km</option>
            </select>
          </div>

          {/* My Holds Drawer Trigger */}
          {onOpenHolds && (
            <button
              onClick={onOpenHolds}
              className="flex items-center gap-1.5 bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors shadow-xs min-h-[38px]"
              title="View your active reservations"
            >
              <Clock className="w-3.5 h-3.5 text-sky-600" />
              <span className="hidden sm:inline">My Holds</span>
              {holdsCount > 0 ? (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-sky-600 text-white font-bold">
                  {holdsCount}
                </span>
              ) : null}
            </button>
          )}

          {/* User Profile / Quick Login Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowAuthMenu(!showAuthMenu)}
              className="flex items-center gap-2 bg-white hover:bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs font-medium text-gray-800 transition-colors shadow-xs min-h-[38px]"
            >
              <UserCheck className="w-3.5 h-3.5 text-sky-600" />
              <span className="font-semibold text-gray-700">
                {user ? user.email.split('@')[0] : 'Sign In'}
              </span>
              {user && (
                <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono font-medium">
                  {user.reliabilityScore} pts
                </span>
              )}
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </button>

            {showAuthMenu && (
              <div className="absolute right-0 mt-2 w-64 rounded-xl bg-white border border-gray-200 shadow-xl p-2.5 z-50 animate-in fade-in slide-in-from-top-2">
                <div className="text-[11px] font-semibold text-gray-500 px-2 py-1 uppercase tracking-wider">
                  Customer Accounts
                </div>
                <div className="space-y-1 mt-1">
                  <button
                    disabled={loading}
                    onClick={() => handleQuickLogin('sopheap.customer@gmail.com')}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs hover:bg-gray-50 transition-colors flex items-center justify-between group border border-transparent hover:border-gray-200"
                  >
                    <div>
                      <div className="font-semibold text-gray-900 group-hover:text-sky-600">Sopheap (Customer)</div>
                      <div className="text-[10px] text-gray-500">100 Reliability Score</div>
                    </div>
                    <span className="text-[10px] bg-sky-50 text-sky-700 px-1.5 py-0.5 rounded border border-sky-200 font-medium">Select</span>
                  </button>
                  <button
                    disabled={loading}
                    onClick={() => handleQuickLogin('vichea.customer@gmail.com')}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs hover:bg-gray-50 transition-colors flex items-center justify-between group border border-transparent hover:border-gray-200"
                  >
                    <div>
                      <div className="font-semibold text-gray-900 group-hover:text-amber-600">Vichea (Customer)</div>
                      <div className="text-[10px] text-gray-500">50 Score (Penalized)</div>
                    </div>
                    <span className="text-[10px] bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded border border-amber-200 font-medium">Select</span>
                  </button>
                </div>

                <div className="mt-2 pt-2 border-t border-gray-100">
                  <div className="text-[11px] font-semibold text-gray-400 px-2 py-1 uppercase tracking-wider">
                    Staff & Partner Access
                  </div>
                  <div className="space-y-1 mt-1">
                    <button
                      disabled={loading}
                      onClick={() => handleQuickLogin('staff.store1@medrescue.app')}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-gray-50 transition-colors flex items-center justify-between group"
                    >
                      <div className="text-[11px] text-gray-700 font-medium">Store Staff #001</div>
                      <span className="text-[10px] text-gray-400">Demo</span>
                    </button>
                    <div className="flex items-center gap-2 px-2 pt-1 text-[11px]">
                      <Link href="/counter" className="text-gray-500 hover:text-sky-600 flex items-center gap-1">
                        <QrCode className="w-3 h-3" /> Scanner
                      </Link>
                      <span className="text-gray-300">•</span>
                      <Link href="/merchant" className="text-gray-500 hover:text-sky-600 flex items-center gap-1">
                        <Store className="w-3 h-3" /> Staff Portal
                      </Link>
                    </div>
                  </div>
                </div>

                <div className="mt-2 pt-2 border-t border-gray-100 space-y-1">
                  <Link
                    href="/login"
                    onClick={() => setShowAuthMenu(false)}
                    className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-sky-600 hover:bg-sky-50 transition-colors font-medium"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    {user ? 'Account Profile' : 'Sign In / Register'}
                  </Link>

                  {user && (
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-red-600 hover:bg-red-50 transition-colors font-medium"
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
