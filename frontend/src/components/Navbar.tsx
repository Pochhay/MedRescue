'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { 
  PlusSquare, 
  MapPin, 
  ShoppingBag, 
  LogOut,
  LogIn,
  QrCode,
  Store,
  ShieldCheck
} from 'lucide-react';
import { api, getStoredToken, getStoredUser, UserProfile } from '../lib/api';

interface NavbarProps {
  radius?: number;
  onRadiusChange?: (r: number) => void;
  userCoords?: { lat: number; lng: number };
  onOpenHolds?: () => void;
  holdsCount?: number;
}

export default function Navbar({ onOpenHolds, holdsCount = 0 }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    const syncAuth = () => {
      const cached = getStoredUser();
      if (cached) {
        setUser(cached);
        return;
      }
      const token = getStoredToken();
      if (token) {
        api.getProfile()
          .then(setUser)
          .catch(() => setUser(null));
      } else {
        setUser(null);
      }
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
    <header className="sticky top-0 z-40 w-full bg-white border-b-2 border-gray-200 shadow-xs">
      {/* Main Header Row */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-2 sm:gap-3">
        {/* Brand Logo & Desktop Role-Based Navigation */}
        <div className="flex items-center gap-3 lg:gap-6 min-w-0">
          <Link href="/" className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-emerald-800 flex items-center justify-center text-white shadow-xs shrink-0">
              <PlusSquare className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.5]" />
            </div>
            <div>
              <span className="font-extrabold text-lg sm:text-2xl tracking-tight text-[#12263F] block leading-none">
                MedRescue
              </span>
              <span className="hidden sm:block text-[11px] text-emerald-800 font-bold tracking-wide mt-1">
                {isRegulator
                  ? 'MoH Regulatory Oversight'
                  : isStaff
                  ? 'Pharmacy Operations Portal'
                  : 'Clearance Medicines Near You'}
              </span>
            </div>
          </Link>

          {/* Desktop Role-Based Navigation Links (Only shown to Staff or Regulator roles) */}
          {(isStaff || isRegulator) && (
            <nav
              aria-label="Role navigation"
              className="hidden md:flex items-center gap-1.5 bg-[#F4F5F2] p-1 rounded-xl border border-gray-200"
            >
              {isRegulator && (
                <Link
                  href="/regulator"
                  className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition-all flex items-center gap-1.5 min-h-[38px] ${
                    pathname === '/regulator'
                      ? 'bg-emerald-800 text-white shadow-xs'
                      : 'text-[#12263F] hover:bg-white'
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
                    className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition-all flex items-center gap-1.5 min-h-[38px] ${
                      pathname === '/merchant'
                        ? 'bg-emerald-800 text-white shadow-xs'
                        : 'text-[#12263F] hover:bg-white'
                    }`}
                  >
                    <Store className="w-3.5 h-3.5" />
                    <span>Store Portal</span>
                  </Link>
                  <Link
                    href="/counter"
                    className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition-all flex items-center gap-1.5 min-h-[38px] ${
                      pathname === '/counter'
                        ? 'bg-emerald-800 text-white shadow-xs'
                        : 'text-[#12263F] hover:bg-white'
                    }`}
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Counter Scanner</span>
                  </Link>
                </>
              )}

              <Link
                href="/"
                className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition-all flex items-center gap-1.5 min-h-[38px] ${
                  pathname === '/'
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'text-[#12263F] hover:bg-white'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Public Catalog</span>
              </Link>
            </nav>
          )}
        </div>

        {/* Right Controls: My Holds (Customer), Manual Sign In / Sign Out */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Customer "My Holds" Button */}
          {isCustomerOrGuest && onOpenHolds && (
            <button
              onClick={onOpenHolds}
              className="flex items-center gap-1.5 sm:gap-2 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-xl px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm transition-all shadow-xs min-h-[44px]"
              title="View your reserved medicines and QR pickup pass"
            >
              <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <span>Holds</span>
              {holdsCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[11px] font-black bg-white text-emerald-900 leading-none">
                  {holdsCount}
                </span>
              )}
            </button>
          )}

          {/* Manual Sign In / Sign Out Control */}
          {user ? (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="flex items-center gap-2 bg-[#F9FAF7] border border-gray-300 rounded-xl px-2.5 py-1.5 min-h-[44px]">
                <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-900 flex items-center justify-center font-black text-xs shrink-0">
                  {user.email[0].toUpperCase()}
                </div>
                <div className="hidden sm:block text-left">
                  <span className="block text-xs font-extrabold leading-tight text-[#12263F] max-w-[120px] truncate">
                    {user.displayName || user.email.split('@')[0]}
                  </span>
                  <span className="block text-[10px] font-bold text-emerald-800 leading-none mt-0.5">
                    {isRegulator
                      ? 'Platform Regulator'
                      : isStaff
                      ? 'Pharmacy Staff'
                      : `Customer • ${user.reliabilityScore ?? 100}/100`}
                  </span>
                </div>
              </div>

              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 bg-white hover:bg-red-50 border-2 border-gray-300 hover:border-red-300 text-[#12263F] hover:text-red-700 rounded-xl px-2.5 sm:px-3.5 py-2 text-xs font-extrabold transition-colors min-h-[44px]"
                title="Sign out of current account"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-1.5 bg-white hover:bg-gray-100 border-2 border-gray-300 rounded-xl px-3 sm:px-4 py-2 text-xs sm:text-sm font-extrabold text-[#12263F] transition-colors min-h-[44px]"
            >
              <LogIn className="w-4 h-4 text-emerald-800 shrink-0" />
              <span>Sign In</span>
            </Link>
          )}
        </div>
      </div>

      {/* Mobile Role Navigation Bar (Visible on < md for Staff and Regulator roles) */}
      {(isStaff || isRegulator) && (
        <nav
          aria-label="Mobile role navigation"
          className="md:hidden flex items-center gap-1.5 px-3 py-2 bg-[#F4F5F2] border-t border-gray-200 overflow-x-auto scrollbar-none"
        >
          {isRegulator && (
            <Link
              href="/regulator"
              className={`flex-1 min-w-[110px] px-3 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 min-h-[42px] whitespace-nowrap ${
                pathname === '/regulator'
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'bg-white text-[#12263F] border border-gray-300'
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
                className={`flex-1 min-w-[110px] px-3 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 min-h-[42px] whitespace-nowrap ${
                  pathname === '/merchant'
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'bg-white text-[#12263F] border border-gray-300'
                }`}
              >
                <Store className="w-3.5 h-3.5 shrink-0" />
                <span>Store Portal</span>
              </Link>

              <Link
                href="/counter"
                className={`flex-1 min-w-[110px] px-3 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 min-h-[42px] whitespace-nowrap ${
                  pathname === '/counter'
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'bg-white text-[#12263F] border border-gray-300'
                }`}
              >
                <QrCode className="w-3.5 h-3.5 shrink-0" />
                <span>QR Scanner</span>
              </Link>
            </>
          )}

          <Link
            href="/"
            className={`flex-1 min-w-[100px] px-3 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 min-h-[42px] whitespace-nowrap ${
              pathname === '/'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'bg-white text-[#12263F] border border-gray-300'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
            <span>Deals</span>
          </Link>
        </nav>
      )}
    </header>
  );
}
