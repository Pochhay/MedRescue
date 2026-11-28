'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ShoppingBag,
  LogIn,
  LogOut,
  PlusSquare,
  Store,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { api, getStoredUser, UserProfile } from '../lib/api';

interface NavbarProps {
  radius?: number;
  onRadiusChange?: (newRadius: number) => void;
  userCoords?: { lat: number; lng: number };
  onOpenHolds?: () => void;
  holdsCount?: number;
}

export default function Navbar({
  onOpenHolds,
  holdsCount = 0,
}: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    const syncAuth = () => {
      setUser(getStoredUser());
    };
    syncAuth();
    window.addEventListener('medrescue-auth-change', syncAuth);
    return () => window.removeEventListener('medrescue-auth-change', syncAuth);
  }, []);

  const handleLogout = () => {
    api.logout();
    setUser(null);
    router.push('/login');
  };

  const isStaff = user?.role === 'STORE_STAFF' || user?.role === 'PHARMACY_STAFF';
  const isRegulator = user?.role === 'ADMIN';
  const isCustomerOrGuest = !user || user.role === 'CUSTOMER';

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-[#E1E7E3]">
      {/* Main Header Row */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-3">
        {/* Brand Logo & Desktop Role-Based Navigation */}
        <div className="flex items-center gap-3 lg:gap-6 min-w-0">
          <Link href="/" className="flex items-center gap-2 sm:gap-2.5 shrink-0 group">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#0B5D3B] group-hover:bg-[#08482D] flex items-center justify-center text-white shadow-xs transition-colors shrink-0">
              <PlusSquare className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.25]" />
            </div>
            <div>
              <span className="font-extrabold text-base sm:text-xl tracking-tight text-[#0F2438] block leading-none">
                MedRescue
              </span>
              <span className="hidden sm:block text-[11px] text-[#5A6B7C] font-medium mt-0.5">
                {isRegulator
                  ? 'MoH Regulatory Oversight'
                  : isStaff
                  ? 'Pharmacy Operations'
                  : 'Verified Clearance Medicines'}
              </span>
            </div>
          </Link>

          {/* Desktop Role-Based Navigation */}
          {(isStaff || isRegulator) && (
            <nav
              aria-label="Role navigation"
              className="hidden md:flex items-center gap-1 bg-[#F2F5F2] p-1 rounded-xl border border-[#E1E7E3]"
            >
              {isRegulator && (
                <Link
                  href="/regulator"
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 min-h-[36px] ${
                    pathname === '/regulator'
                      ? 'bg-[#0B5D3B] text-white shadow-xs'
                      : 'text-[#3B4D61] hover:text-[#0F2438] hover:bg-white'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Regulator Portal</span>
                </Link>
              )}

              {isStaff && (
                <>
                  <Link
                    href="/merchant"
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 min-h-[36px] ${
                      pathname === '/merchant'
                        ? 'bg-[#0B5D3B] text-white shadow-xs'
                        : 'text-[#3B4D61] hover:text-[#0F2438] hover:bg-white'
                    }`}
                  >
                    <Store className="w-3.5 h-3.5" />
                    <span>Store Portal</span>
                  </Link>
                  <Link
                    href="/counter"
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 min-h-[36px] ${
                      pathname === '/counter'
                        ? 'bg-[#0B5D3B] text-white shadow-xs'
                        : 'text-[#3B4D61] hover:text-[#0F2438] hover:bg-white'
                    }`}
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Counter Scanner</span>
                  </Link>
                </>
              )}

              <Link
                href="/"
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 min-h-[36px] ${
                  pathname === '/'
                    ? 'bg-[#0B5D3B] text-white shadow-xs'
                    : 'text-[#3B4D61] hover:text-[#0F2438] hover:bg-white'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Public Catalog</span>
              </Link>
            </nav>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {isCustomerOrGuest && onOpenHolds && (
            <button
              type="button"
              onClick={onOpenHolds}
              className="flex items-center gap-1.5 sm:gap-2 bg-[#0B5D3B] hover:bg-[#08482D] active:scale-[0.98] text-white font-semibold rounded-xl px-2.5 sm:px-4 py-2 text-xs sm:text-sm transition-all shadow-xs min-h-[44px]"
              title="View your reserved medicines and QR pickup pass"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>
                <span className="hidden sm:inline">My </span>Holds
              </span>
              {holdsCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[11px] font-bold font-mono tabular-nums bg-white text-[#0B5D3B] leading-none">
                  {holdsCount}
                </span>
              )}
            </button>
          )}

          {user ? (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 bg-[#F6F8F6] border border-[#E1E7E3] rounded-xl px-2.5 py-1.5 min-h-[44px]">
                <div className="w-7 h-7 rounded-full bg-[#ECF7F1] border border-[#BDE2CE] text-[#0B5D3B] flex items-center justify-center font-bold text-xs shrink-0">
                  {user.email[0].toUpperCase()}
                </div>
                <div className="hidden sm:block text-left">
                  <span className="block text-xs font-bold leading-tight text-[#0F2438] max-w-[120px] truncate">
                    {user.displayName || user.email.split('@')[0]}
                  </span>
                  <span className="block text-[11px] font-medium text-[#5A6B7C] leading-none mt-0.5">
                    {isRegulator
                      ? 'MoH Regulator'
                      : isStaff
                      ? 'Pharmacy Staff'
                      : `Reliability ${user.reliabilityScore ?? 100}/100`}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-1.5 bg-white hover:bg-red-50 border border-[#CBD5CE] hover:border-red-300 text-[#3B4D61] hover:text-red-700 rounded-xl px-3 py-2 text-xs font-semibold transition-colors min-h-[44px]"
                title="Sign out of current account"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="hidden xs:inline sm:inline">Sign Out</span>
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-1.5 bg-white hover:bg-[#F2F5F2] border border-[#CBD5CE] rounded-xl px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#0F2438] transition-colors min-h-[44px]"
            >
              <LogIn className="w-4 h-4 text-[#0B5D3B] shrink-0" />
              <span>Sign In</span>
            </Link>
          )}
        </div>
      </div>

      {/* Mobile Role Navigation Bar */}
      {(isStaff || isRegulator) && (
        <nav
          aria-label="Mobile role navigation"
          className="md:hidden flex items-center gap-1.5 px-3 py-2 bg-[#F6F8F6] border-t border-[#E1E7E3] overflow-x-auto scrollbar-none scroll-fade-x"
        >
          {isRegulator && (
            <Link
              href="/regulator"
              className={`flex-1 min-w-[110px] px-3 py-2 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 min-h-[42px] whitespace-nowrap ${
                pathname === '/regulator'
                  ? 'bg-[#0B5D3B] text-white shadow-xs'
                  : 'bg-white text-[#3B4D61] border border-[#E1E7E3]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Regulator</span>
            </Link>
          )}

          {isStaff && (
            <>
              <Link
                href="/merchant"
                className={`flex-1 min-w-[110px] px-3 py-2 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 min-h-[42px] whitespace-nowrap ${
                  pathname === '/merchant'
                    ? 'bg-[#0B5D3B] text-white shadow-xs'
                    : 'bg-white text-[#3B4D61] border border-[#E1E7E3]'
                }`}
              >
                <Store className="w-3.5 h-3.5 shrink-0" />
                <span>Store Portal</span>
              </Link>

              <Link
                href="/counter"
                className={`flex-1 min-w-[110px] px-3 py-2 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 min-h-[42px] whitespace-nowrap ${
                  pathname === '/counter'
                    ? 'bg-[#0B5D3B] text-white shadow-xs'
                    : 'bg-white text-[#3B4D61] border border-[#E1E7E3]'
                }`}
              >
                <QrCode className="w-3.5 h-3.5 shrink-0" />
                <span>QR Scanner</span>
              </Link>
            </>
          )}

          <Link
            href="/"
            className={`flex-1 min-w-[100px] px-3 py-2 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 min-h-[42px] whitespace-nowrap ${
              pathname === '/'
                ? 'bg-[#0B5D3B] text-white shadow-xs'
                : 'bg-white text-[#3B4D61] border border-[#E1E7E3]'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
            <span>Catalog</span>
          </Link>
        </nav>
      )}
    </header>
  );
}
