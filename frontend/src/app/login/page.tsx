'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  Lock,
  Mail,
  User,
  ArrowRight,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Store,
  ShoppingBag,
  KeyRound,
  Eye,
  EyeOff,
  Clock,
  QrCode,
  PlusSquare,
} from 'lucide-react';
import { api, getStoredToken, UserProfile } from '../../lib/api';

function getRoleDestination(role?: string): string {
  if (role === 'ADMIN') return '/regulator';
  if (role === 'STORE_STAFF' || role === 'PHARMACY_STAFF') return '/merchant';
  return '/';
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [checkingAuth, setCheckingAuth] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const checkSession = async () => {
    setCheckingAuth(true);
    const token = getStoredToken();
    if (token) {
      try {
        const profile = await api.getProfile();
        setCurrentUser(profile);
      } catch {
        api.logout();
        setCurrentUser(null);
      }
    } else {
      setCurrentUser(null);
    }
    setCheckingAuth(false);
  };

  useEffect(() => {
    checkSession();
  }, []);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      if (mode === 'REGISTER') {
        if (password !== confirmPassword) {
          throw new Error('Passwords do not match.');
        }
        if (
          password.length < 8 ||
          !/[A-Z]/.test(password) ||
          !/[a-z]/.test(password) ||
          !/[0-9]/.test(password)
        ) {
          throw new Error(
            'Password must be at least 8 characters with an uppercase letter, lowercase letter, and number.'
          );
        }
        const res = await api.register(email.trim(), password);
        setCurrentUser(res.user);
        setSuccessMessage('Account created. Redirecting to marketplace...');
        setTimeout(() => router.push('/'), 600);
      } else {
        const res = await api.login(email.trim(), password);
        setCurrentUser(res.user);
        const dest = getRoleDestination(res.user?.role);
        setSuccessMessage(`Signed in as ${res.user?.email}. Redirecting...`);
        setTimeout(() => router.push(dest), 500);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Authentication failed. Please check your email and password.');
    } finally {
      setLoading(false);
    }
  };

  const fillCredentials = (demoEmail: string) => {
    setMode('LOGIN');
    setErrorMessage(null);
    setSuccessMessage(null);
    setEmail(demoEmail);
    setPassword('Password@123456');
  };

  const handleSignOut = () => {
    api.logout();
    setCurrentUser(null);
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setSuccessMessage('You have been signed out.');
  };

  return (
    <div className="min-h-screen bg-[#F6F8F6] flex flex-col justify-between text-[#0F2438] font-sans">
      {/* Minimal Header */}
      <header className="border-b border-[#E1E7E3] bg-white/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0B5D3B] flex items-center justify-center text-white shadow-xs">
              <PlusSquare className="w-5 h-5 stroke-[2.25]" />
            </div>
            <div>
              <span className="font-extrabold text-lg tracking-tight text-[#0F2438] block leading-none">
                MedRescue
              </span>
              <span className="text-[11px] text-[#5A6B7C] font-medium block mt-0.5">
                Verified Clearance Access
              </span>
            </div>
          </Link>

          <Link
            href="/"
            className="text-xs sm:text-sm font-semibold text-[#0B5D3B] hover:text-[#08482D] transition-colors min-h-[44px] py-2 px-3 inline-flex items-center gap-1.5 rounded-xl hover:bg-[#ECF7F1]"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Back to Catalog</span>
          </Link>
        </div>
      </header>

      {/* Main Balanced Two-Column Layout on Desktop, Clean Card on Mobile */}
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Left Clinical Trust Panel (Desktop) */}
          <aside className="hidden lg:flex lg:col-span-5 rounded-3xl bg-[#0B5D3B] text-white p-8 flex-col justify-between shadow-lg">
            <div className="space-y-4">
              <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6 text-emerald-200" />
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight leading-snug">
                Safe, affordable medicines from licensed Phnom Penh pharmacies.
              </h1>
              <p className="text-sm text-emerald-100/90 leading-relaxed">
                Every batch listed on MedRescue passes Ministry of Health regulatory verification and algorithmic shelf-life gatekeeping.
              </p>
            </div>

            <div className="space-y-4 pt-6 border-t border-white/15 text-xs">
              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white">120-Minute Free Counter Hold</div>
                  <div className="text-emerald-100/80 mt-0.5">
                    Reserve 1 pack with zero online payment and inspect the sealed box before paying cash.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <QrCode className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white">HMAC-SHA256 Counter Verification</div>
                  <div className="text-emerald-100/80 mt-0.5">
                    Signed QR pickup passes verify reliably at pharmacy counters, even offline.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Store className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white">Role-Scoped Portals</div>
                  <div className="text-emerald-100/80 mt-0.5">
                    Dedicated workspaces for Patients, Pharmacy Staff, and MoH Regulators.
                  </div>
                </div>
              </div>
            </div>
          </aside>

          {/* Right Auth Form Card */}
          <div className="lg:col-span-7 bg-white border border-[#E1E7E3] rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col justify-center">
            {errorMessage && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-[#991B1B] text-xs flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
                <span className="leading-relaxed font-semibold">{errorMessage}</span>
              </div>
            )}

            {successMessage && (
              <div
                role="status"
                className="mb-5 p-3.5 rounded-xl bg-[#ECF7F1] border border-[#BDE2CE] text-[#08482D] text-xs flex items-start gap-2.5"
              >
                <CheckCircle2 className="w-4 h-4 text-[#0B5D3B] shrink-0 mt-0.5" />
                <span className="leading-relaxed font-semibold">{successMessage}</span>
              </div>
            )}

            {checkingAuth ? (
              <div className="text-center py-12 space-y-3">
                <div className="w-7 h-7 border-2 border-[#0B5D3B] border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-xs text-[#5A6B7C] font-medium">Checking session...</p>
              </div>
            ) : currentUser ? (
              <div className="text-center py-2 space-y-5">
                <div className="w-14 h-14 rounded-2xl bg-[#ECF7F1] text-[#0B5D3B] flex items-center justify-center mx-auto">
                  <User className="w-7 h-7" />
                </div>

                <div>
                  <h2 className="text-xl font-bold text-[#0F2438]">Active Session</h2>
                  <p className="text-xs text-[#5A6B7C] mt-1 font-mono font-semibold">{currentUser.email}</p>
                </div>

                <div className="p-4 rounded-2xl bg-[#F6F8F6] text-left space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#5A6B7C] font-medium">Account Role</span>
                    <span className="font-semibold text-[#0B5D3B] px-2.5 py-0.5 rounded-md bg-[#ECF7F1]">
                      {currentUser.role === 'ADMIN'
                        ? 'MoH Regulator'
                        : currentUser.role === 'STORE_STAFF' || currentUser.role === 'PHARMACY_STAFF'
                        ? 'Pharmacy Staff'
                        : 'Customer'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#5A6B7C] font-medium">Reliability Score</span>
                    <span className="font-mono tabular-nums font-bold text-[#0F2438]">
                      {currentUser.reliabilityScore ?? 100} / 100
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5 pt-1">
                  <Link
                    href={getRoleDestination(currentUser.role)}
                    className="w-full py-3 px-4 rounded-xl bg-[#0B5D3B] hover:bg-[#08482D] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-xs transition-colors min-h-[48px]"
                  >
                    <span>
                      {currentUser.role === 'ADMIN'
                        ? 'Open Regulator Portal'
                        : currentUser.role === 'STORE_STAFF' || currentUser.role === 'PHARMACY_STAFF'
                        ? 'Open Store Portal'
                        : 'Browse Medicine Catalog'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>

                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full py-3 px-4 rounded-xl bg-white hover:bg-red-50 hover:text-[#B91C1C] text-[#3B4D61] font-semibold text-xs border border-[#CBD5CE] hover:border-red-300 flex items-center justify-center gap-2 transition-colors min-h-[46px]"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            ) : (
              <div>
                {/* Segmented Mode Tabs */}
                <div role="tablist" className="grid grid-cols-2 p-1 rounded-xl bg-[#F2F5F2] mb-6">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'LOGIN'}
                    onClick={() => {
                      setMode('LOGIN');
                      setErrorMessage(null);
                    }}
                    className={`min-h-[42px] rounded-lg text-sm font-semibold transition-all ${
                      mode === 'LOGIN'
                        ? 'bg-white text-[#0F2438] shadow-xs'
                        : 'text-[#5A6B7C] hover:text-[#0F2438]'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'REGISTER'}
                    onClick={() => {
                      setMode('REGISTER');
                      setErrorMessage(null);
                    }}
                    className={`min-h-[42px] rounded-lg text-sm font-semibold transition-all ${
                      mode === 'REGISTER'
                        ? 'bg-white text-[#0F2438] shadow-xs'
                        : 'text-[#5A6B7C] hover:text-[#0F2438]'
                    }`}
                  >
                    Create Account
                  </button>
                </div>

                <div className="mb-5">
                  <h2 className="text-xl font-bold text-[#0F2438]">
                    {mode === 'LOGIN' ? 'Sign in to your account' : 'Create a customer account'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5A6B7C] mt-1">
                    {mode === 'LOGIN'
                      ? 'Enter your credentials for Customer, Pharmacy Staff, or Regulator access.'
                      : 'Reserve near-expiry medicines nearby with free 2-hour counter holds.'}
                  </p>
                </div>

                <form onSubmit={handleAuthSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="login-email" className="block text-xs font-semibold text-[#3B4D61] mb-1.5">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#5A6B7C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@domain.com"
                        className="w-full bg-[#F6F8F6] border border-[#CBD5CE] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-[#0F2438] font-medium placeholder:text-[#5A6B7C] focus:outline-none focus:border-[#0B5D3B] focus:bg-white transition-colors min-h-[46px]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="login-password" className="block text-xs font-semibold text-[#3B4D61] mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#5A6B7C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'LOGIN' ? 'current-password' : 'new-password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full bg-[#F6F8F6] border border-[#CBD5CE] rounded-xl pl-10 pr-11 py-2.5 text-sm text-[#0F2438] font-medium placeholder:text-[#5A6B7C] focus:outline-none focus:border-[#0B5D3B] focus:bg-white transition-colors min-h-[46px]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg text-[#5A6B7C] hover:text-[#0F2438] hover:bg-[#E9EEEB] transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {mode === 'REGISTER' && (
                      <p className="text-xs text-[#5A6B7C] mt-1.5">
                        Minimum 8 characters with uppercase, lowercase, and a number.
                      </p>
                    )}
                  </div>

                  {mode === 'REGISTER' && (
                    <div>
                      <label htmlFor="login-confirm-password" className="block text-xs font-semibold text-[#3B4D61] mb-1.5">
                        Confirm Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#5A6B7C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="login-confirm-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Confirm your password"
                          className="w-full bg-[#F6F8F6] border border-[#CBD5CE] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-[#0F2438] font-medium placeholder:text-[#5A6B7C] focus:outline-none focus:border-[#0B5D3B] focus:bg-white transition-colors min-h-[46px]"
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 px-4 rounded-xl bg-[#0B5D3B] hover:bg-[#08482D] active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-xs transition-all disabled:opacity-50 min-h-[48px]"
                  >
                    {loading ? (
                      <span>{mode === 'LOGIN' ? 'Signing In...' : 'Creating Account...'}</span>
                    ) : (
                      <>
                        <span>{mode === 'LOGIN' ? 'Sign In' : 'Create Account'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                {/* Compact Quick-Fill Demo Accounts */}
                <div className="mt-6 pt-5 border-t border-[#EDF1EE]">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-xs font-semibold text-[#3B4D61] flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-[#0B5D3B]" />
                      <span>Quick-fill test accounts</span>
                    </span>
                    <span className="text-[11px] text-[#5A6B7C] font-mono">Password@123456</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => fillCredentials('sopheap.customer@gmail.com')}
                      className="px-3 py-2.5 rounded-xl bg-[#F6F8F6] hover:bg-[#ECF7F1] border border-[#E1E7E3] hover:border-[#BDE2CE] text-left transition-colors min-h-[44px]"
                    >
                      <span className="font-semibold text-[#0F2438] block">Customer</span>
                      <span className="text-[11px] text-[#5A6B7C] block truncate">Marketplace</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => fillCredentials('staff.store1@medrescue.app')}
                      className="px-3 py-2.5 rounded-xl bg-[#F6F8F6] hover:bg-[#ECF7F1] border border-[#E1E7E3] hover:border-[#BDE2CE] text-left transition-colors min-h-[44px]"
                    >
                      <span className="font-semibold text-[#0F2438] block">Store Staff</span>
                      <span className="text-[11px] text-[#5A6B7C] block truncate">Inventory &amp; POS</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => fillCredentials('admin@medrescue.app')}
                      className="px-3 py-2.5 rounded-xl bg-[#F6F8F6] hover:bg-[#ECF7F1] border border-[#E1E7E3] hover:border-[#BDE2CE] text-left transition-colors min-h-[44px]"
                    >
                      <span className="font-semibold text-[#0F2438] block">MoH Regulator</span>
                      <span className="text-[11px] text-[#5A6B7C] block truncate">Oversight Portal</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="py-4 text-center text-xs text-[#5A6B7C] border-t border-[#E1E7E3] bg-white">
        MedRescue · Verified Near-Expiry Pharmaceutical Clearance
      </footer>
    </div>
  );
}
