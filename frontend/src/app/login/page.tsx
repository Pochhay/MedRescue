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
  Sparkles,
  ShoppingBag
} from 'lucide-react';
import { api, getStoredToken, UserProfile } from '../../lib/api';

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

  // Check current auth status on mount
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
        if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
          throw new Error('Password must be at least 8 characters with at least one uppercase letter, one lowercase letter, and one number.');
        }
        const res = await api.register(email.trim(), password);
        setCurrentUser(res.user);
        setSuccessMessage('Account registered successfully! Welcome to MedRescue.');
        setTimeout(() => router.push('/'), 1200);
      } else {
        const res = await api.login(email.trim(), password);
        setCurrentUser(res.user);
        setSuccessMessage('Signed in successfully.');
        setTimeout(() => router.push('/'), 1000);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Authentication failed. Please verify your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = async (userEmail: string) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await api.login(userEmail, 'Password@123456');
      setCurrentUser(res.user);
      setSuccessMessage(`Signed in as ${userEmail}`);
      setTimeout(() => router.push('/'), 800);
    } catch (err: any) {
      setErrorMessage(err.message || 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = () => {
    api.logout();
    setCurrentUser(null);
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setSuccessMessage('You have been signed out successfully.');
  };

  return (
    <div className="min-h-screen bg-white flex flex-col justify-between text-gray-900 font-sans selection:bg-sky-100 selection:text-sky-900">
      {/* Top Header */}
      <header className="border-b border-gray-200 bg-white/95 backdrop-blur-md py-4 px-6 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-lg bg-sky-600 flex items-center justify-center text-white shadow-xs group-hover:bg-sky-700 transition-colors">
            <ShieldCheck className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <span className="font-extrabold text-base tracking-tight text-gray-900">
              MedRescue
            </span>
            <span className="text-[11px] text-gray-500 block -mt-0.5">Medicine Clearance Marketplace</span>
          </div>
        </Link>

        <Link
          href="/"
          className="text-xs font-semibold text-gray-600 hover:text-sky-600 transition-colors flex items-center gap-1.5"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          Back to Deals
        </Link>
      </header>

      {/* Main Container */}
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          {/* Card Container */}
          <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 shadow-lg relative overflow-hidden">
            {/* Error & Success Alerts */}
            {errorMessage && (
              <div className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5 animate-in fade-in duration-200">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{errorMessage}</span>
              </div>
            )}

            {successMessage && (
              <div className="mb-5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2.5 animate-in fade-in duration-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{successMessage}</span>
              </div>
            )}

            {/* View A: Already Logged In */}
            {currentUser ? (
              <div className="text-center py-2 space-y-6">
                <div className="w-16 h-16 rounded-full bg-sky-50 border border-sky-100 flex items-center justify-center mx-auto text-sky-600">
                  <User className="w-8 h-8" />
                </div>

                <div>
                  <h1 className="text-xl font-extrabold text-gray-900">Active Account Session</h1>
                  <p className="text-xs text-gray-500 mt-1 font-mono">{currentUser.email}</p>
                </div>

                {/* Persona Details Badge */}
                <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 text-left space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-500 font-medium">Account Role:</span>
                    <span className="font-semibold text-sky-700 uppercase px-2 py-0.5 rounded bg-sky-50 border border-sky-200 text-[10px]">
                      {currentUser.role}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-500 font-medium">Reliability Rating:</span>
                    <span className="font-mono font-bold text-emerald-700">
                      {currentUser.reliabilityScore} / 100
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-500 font-medium">Hold Allowance:</span>
                    <span className="text-gray-800 font-semibold">120 Minutes (Quantity: 1)</span>
                  </div>
                </div>

                {/* Actions */}
                <div className="space-y-2.5 pt-2">
                  <Link
                    href="/"
                    className="w-full py-3 px-4 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors min-h-[44px]"
                  >
                    Go to Clearance Deals
                    <ArrowRight className="w-4 h-4" />
                  </Link>

                  <button
                    onClick={handleSignOut}
                    className="w-full py-2.5 px-4 rounded-lg bg-white hover:bg-red-50 hover:text-red-700 text-gray-700 font-medium text-xs border border-gray-200 hover:border-red-200 flex items-center justify-center gap-2 transition-colors min-h-[44px]"
                  >
                    <LogOut className="w-4 h-4 text-red-500" />
                    Sign Out of Account
                  </button>
                </div>
              </div>
            ) : (
              /* View B: Login or Register Form */
              <div>
                {/* Mode Selector */}
                <div className="flex border-b border-gray-200 mb-6 pb-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('LOGIN');
                      setErrorMessage(null);
                    }}
                    className={`flex-1 pb-2 text-xs font-bold transition-all border-b-2 ${
                      mode === 'LOGIN'
                        ? 'border-sky-600 text-sky-700'
                        : 'border-transparent text-gray-500 hover:text-gray-900'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('REGISTER');
                      setErrorMessage(null);
                    }}
                    className={`flex-1 pb-2 text-xs font-bold transition-all border-b-2 ${
                      mode === 'REGISTER'
                        ? 'border-sky-600 text-sky-700'
                        : 'border-transparent text-gray-500 hover:text-gray-900'
                    }`}
                  >
                    Create Customer Account
                  </button>
                </div>

                <div className="mb-5 text-center">
                  <h1 className="text-xl font-extrabold text-gray-900">
                    {mode === 'LOGIN' ? 'Welcome Back' : 'Create Customer Account'}
                  </h1>
                  <p className="text-xs text-gray-500 mt-1">
                    {mode === 'LOGIN'
                      ? 'Sign in to access 120-minute medicine holds'
                      : 'Register as a customer to browse and reserve clearance medicines'}
                  </p>
                </div>

                {/* Form */}
                <form onSubmit={handleAuthSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-3.5" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@domain.com"
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg pl-9 pr-3.5 py-2.5 text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white transition-all min-h-[44px]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3.5" />
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg pl-9 pr-3.5 py-2.5 text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white transition-all font-mono min-h-[44px]"
                      />
                    </div>
                    {mode === 'REGISTER' && (
                      <p className="text-[11px] text-gray-500 mt-1">
                        Must contain at least 8 characters, 1 uppercase, 1 lowercase, 1 number.
                      </p>
                    )}
                  </div>

                  {mode === 'REGISTER' && (
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1.5">
                        Confirm Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3.5" />
                        <input
                          type="password"
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="••••••••••••"
                          className="w-full bg-gray-50 border border-gray-200 rounded-lg pl-9 pr-3.5 py-2.5 text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white transition-all font-mono min-h-[44px]"
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 px-4 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-xs transition-all disabled:opacity-50 mt-2 min-h-[44px]"
                  >
                    {loading ? (
                      'Processing...'
                    ) : mode === 'LOGIN' ? (
                      <>
                        Sign In to Customer Account
                        <ArrowRight className="w-4 h-4" />
                      </>
                    ) : (
                      <>
                        Complete Customer Registration
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                {/* Quick Demo Switcher */}
                <div className="mt-6 pt-5 border-t border-gray-200">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-gray-500 flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-sky-600" />
                      Quick Demo Switcher
                    </span>
                    <span className="text-[10px] text-gray-400">1-Click Sign In</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickLogin('sopheap.customer@gmail.com')}
                      className="p-2 rounded-lg bg-gray-50 hover:bg-gray-100 border border-gray-200 text-left transition-all group"
                    >
                      <div className="text-[11px] font-semibold text-gray-800 group-hover:text-sky-600">
                        Sopheap
                      </div>
                      <div className="text-[10px] text-emerald-700 font-mono">100 Score (Customer)</div>
                    </button>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickLogin('vichea.customer@gmail.com')}
                      className="p-2 rounded-lg bg-gray-50 hover:bg-gray-100 border border-gray-200 text-left transition-all group"
                    >
                      <div className="text-[11px] font-semibold text-gray-800 group-hover:text-amber-600">
                        Vichea
                      </div>
                      <div className="text-[10px] text-amber-700 font-mono">50 Score (Penalized)</div>
                    </button>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickLogin('staff.store1@medrescue.app')}
                      className="p-2 rounded-lg bg-gray-50 hover:bg-gray-100 border border-gray-200 text-left transition-all group"
                    >
                      <div className="text-[11px] font-semibold text-gray-800 group-hover:text-sky-600">
                        Central Pharmacy
                      </div>
                      <div className="text-[10px] text-gray-500 font-mono">Store Staff (#001)</div>
                    </button>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickLogin('admin@medrescue.app')}
                      className="p-2 rounded-lg bg-gray-50 hover:bg-gray-100 border border-gray-200 text-left transition-all group"
                    >
                      <div className="text-[11px] font-semibold text-gray-800 group-hover:text-purple-600">
                        Platform Admin
                      </div>
                      <div className="text-[10px] text-purple-700 font-mono">Auditor & Verifier</div>
                    </button>
                  </div>
                </div>

                {/* Regulatory Notice */}
                <div className="mt-6 p-3.5 rounded-xl bg-gray-50 border border-gray-200 text-xs flex items-start gap-3">
                  <Store className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
                  <div className="text-[11px] text-gray-600 leading-relaxed">
                    <span className="font-semibold text-gray-800 block mb-0.5">
                      Pharmacy Store Onboarding Notice:
                    </span>
                    Under Ministry of Health regulations, pharmacies cannot self-register with an open customer form. Retail stores require a verified legal license, GPS coordinates, and administrative approval before listing clearance batches.
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-4 text-center text-xs text-gray-500 border-t border-gray-200 bg-white">
        MedRescue Near-Expiry Medicine Clearance Marketplace
      </footer>
    </div>
  );
}
