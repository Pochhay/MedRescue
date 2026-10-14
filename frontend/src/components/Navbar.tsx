'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  ShieldCheck, 
  MapPin, 
  QrCode, 
  Store, 
  ShoppingBag, 
  UserCheck, 
  LogOut,
  ChevronDown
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
    <header className="sticky top-0 z-40 w-full border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Logo & Brand */}
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-600 via-teal-500 to-emerald-400 flex items-center justify-center shadow-lg shadow-cyan-500/20 group-hover:scale-105 transition-transform">
              <ShieldCheck className="w-6 h-6 text-slate-950 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-cyan-400 via-teal-300 to-emerald-400 bg-clip-text text-transparent">
                  MedRescue
                </span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-950/80 text-emerald-400 border border-emerald-800/60 inline-flex items-center gap-1 shadow-[0_0_10px_rgba(16,185,129,0.2)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                  BOPIS Clearance
                </span>
              </div>
              <p className="text-[10px] text-slate-400 font-medium">Algorithmic Waste Mitigation</p>
            </div>
          </Link>

          {/* Navigation Tabs */}
          <nav className="hidden md:flex items-center gap-1 bg-slate-900/90 p-1 rounded-xl border border-slate-800">
            <Link
              href="/"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                pathname === '/'
                  ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Customer Deals
            </Link>
            <Link
              href="/counter"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                pathname === '/counter'
                  ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              Counter POS
            </Link>
            <Link
              href="/merchant"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                pathname === '/merchant'
                  ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              Pharmacy Staff
            </Link>
          </nav>
        </div>

        {/* Controls: Location & Radius & Auth */}
        <div className="flex items-center gap-3">
          {/* Location & Radius Dropdown */}
          <div className="flex items-center bg-slate-900/90 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-300">
            <MapPin className="w-3.5 h-3.5 text-cyan-400 mr-1.5 shrink-0" />
            <span className="hidden sm:inline font-medium text-slate-200 mr-2">Phnom Penh</span>
            <div className="h-3 w-[1px] bg-slate-700 mx-1 hidden sm:block" />
            <select
              value={radius}
              onChange={(e) => onRadiusChange(Number(e.target.value))}
              aria-label="Filter Search Radius"
              className="bg-transparent text-cyan-300 font-semibold focus:outline-none cursor-pointer text-xs"
            >
              <option value={1000} className="bg-slate-900 text-slate-200">1 km</option>
              <option value={3000} className="bg-slate-900 text-slate-200">3 km</option>
              <option value={5000} className="bg-slate-900 text-slate-200">5 km</option>
              <option value={10000} className="bg-slate-900 text-slate-200">10 km</option>
              <option value={20000} className="bg-slate-900 text-slate-200">20 km</option>
            </select>
          </div>

          {/* My Holds Drawer Trigger */}
          {onOpenHolds && (
            <button
              onClick={onOpenHolds}
              className="flex items-center gap-1.5 bg-slate-900/90 hover:bg-slate-800/80 border border-slate-800 hover:border-cyan-500/40 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-200 transition-all shadow-sm"
              title="View your active 120-minute BOPIS reservations"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">My Holds</span>
              {holdsCount > 0 ? (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-cyan-500 text-slate-950 font-bold">
                  {holdsCount}
                </span>
              ) : null}
            </button>
          )}

          {/* User Profile / Quick Login Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowAuthMenu(!showAuthMenu)}
              className="flex items-center gap-2 bg-slate-900/90 hover:bg-slate-800/80 border border-slate-800 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors"
            >
              <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                {user ? user.email.split('@')[0] : 'Demo Login'}
              </span>
              {user && (
                <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-800/60 font-mono">
                  {user.reliabilityScore} pts
                </span>
              )}
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            </button>

            {showAuthMenu && (
              <div className="absolute right-0 mt-2 w-64 rounded-xl bg-slate-900 border border-slate-800 shadow-2xl p-2.5 z-50 animate-in fade-in slide-in-from-top-2">
                <div className="text-[11px] font-semibold text-slate-400 px-2 py-1 uppercase tracking-wider">
                  Switch Active Persona
                </div>
                <div className="space-y-1 mt-1">
                  <button
                    disabled={loading}
                    onClick={() => handleQuickLogin('sopheap.customer@gmail.com')}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs hover:bg-slate-800/80 transition-colors flex items-center justify-between group"
                  >
                    <div>
                      <div className="font-semibold text-slate-200 group-hover:text-cyan-400">Sopheap (Customer)</div>
                      <div className="text-[10px] text-slate-400">100 Reliability Score</div>
                    </div>
                    <span className="text-[10px] bg-cyan-950 text-cyan-400 px-1.5 py-0.5 rounded border border-cyan-800/40">Select</span>
                  </button>
                  <button
                    disabled={loading}
                    onClick={() => handleQuickLogin('vichea.customer@gmail.com')}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs hover:bg-slate-800/80 transition-colors flex items-center justify-between group"
                  >
                    <div>
                      <div className="font-semibold text-slate-200 group-hover:text-amber-400">Vichea (Customer)</div>
                      <div className="text-[10px] text-slate-400">50 Reliability Score (Penalized)</div>
                    </div>
                    <span className="text-[10px] bg-amber-950 text-amber-400 px-1.5 py-0.5 rounded border border-amber-800/40">Select</span>
                  </button>
                  <button
                    disabled={loading}
                    onClick={() => handleQuickLogin('staff.store1@medrescue.app')}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs hover:bg-slate-800/80 transition-colors flex items-center justify-between group"
                  >
                    <div>
                      <div className="font-semibold text-slate-200 group-hover:text-emerald-400">Store Staff (#001)</div>
                      <div className="text-[10px] text-slate-400">Central Pharmacy Staff</div>
                    </div>
                    <span className="text-[10px] bg-emerald-950 text-emerald-400 px-1.5 py-0.5 rounded border border-emerald-800/40">Select</span>
                  </button>
                </div>

                <div className="mt-2 pt-2 border-t border-slate-800 space-y-1">
                  <Link
                    href="/login"
                    onClick={() => setShowAuthMenu(false)}
                    className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-cyan-400 hover:bg-cyan-950/40 transition-colors font-medium"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    {user ? 'Account Details & Sign Out' : 'Customer Sign In / Register'}
                  </Link>

                  {user && (
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-rose-400 hover:bg-rose-950/40 transition-colors"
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
