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
  KeyRound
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
        setSuccessMessage('Account registered! Redirecting to marketplace...');
        setTimeout(() => router.push('/'), 700);
      } else {
        const res = await api.login(email.trim(), password);
        setCurrentUser(res.user);
        const dest = getRoleDestination(res.user?.role);
        setSuccessMessage(`Signed in as ${res.user?.email}. Redirecting...`);
        setTimeout(() => router.push(dest), 600);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Authentication failed. Please verify your email and password.');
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
    setSuccessMessage('You have been signed out. Enter credentials below to sign in.');
  };

  return (
    <div className="min-h-screen bg-[#F9FAF7] flex flex-col justify-between text-[#12263F] font-sans">
      {/* Top Header */}
      <header className="border-b-2 border-gray-200 bg-white py-4 px-6 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-800 flex items-center justify-center text-white shadow-xs">
            <ShieldCheck className="w-6 h-6 stroke-[2.5]" />
          </div>
          <div>
            <span className="font-black text-lg tracking-tight text-[#12263F]">
              MedRescue
            </span>
            <span className="text-xs text-gray-500 font-medium block -mt-0.5">Medicine Clearance Authentication</span>
          </div>
        </Link>

        <Link
          href="/"
          className="text-sm font-extrabold text-emerald-800 hover:text-emerald-950 transition-colors min-h-[44px] py-2 px-3 inline-flex items-center gap-1.5"
        >
          <ShoppingBag className="w-4 h-4" />
          Back to Marketplace
        </Link>
      </header>

      {/* Main Container */}
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="bg-white border-2 border-gray-300 rounded-3xl p-6 sm:p-8 shadow-sm relative overflow-hidden">
            {errorMessage && (
              <div className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5 animate-in fade-in duration-200">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed font-semibold">{errorMessage}</span>
              </div>
            )}

            {successMessage && (
              <div className="mb-5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2.5 animate-in fade-in duration-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed font-semibold">{successMessage}</span>
              </div>
            )}

            {checkingAuth ? (
              <div className="text-center py-12 space-y-3">
                <div className="w-8 h-8 border-2 border-emerald-800 border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-xs text-gray-500 font-medium">Checking account session...</p>
              </div>
            ) : currentUser ? (
              <div className="text-center py-2 space-y-5">
                <div className="w-16 h-16 rounded-full bg-emerald-50 border-2 border-emerald-200 flex items-center justify-center mx-auto text-emerald-800">
                  <User className="w-8 h-8" />
                </div>

                <div>
                  <h1 className="text-xl font-black text-[#12263F]">Active Session</h1>
                  <p className="text-xs text-gray-600 mt-1 font-mono font-bold">{currentUser.email}</p>
                </div>

                <div className="p-4 rounded-2xl bg-[#F9FAF7] border-2 border-gray-200 text-left space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-500 font-bold">Account Role:</span>
                    <span className="font-extrabold text-emerald-900 uppercase px-2.5 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-[10px]">
                      {currentUser.role === 'ADMIN'
                        ? 'Platform Regulator (MoH)'
                        : currentUser.role === 'STORE_STAFF' || currentUser.role === 'PHARMACY_STAFF'
                        ? 'Pharmacy Store Staff'
                        : 'Customer'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-500 font-bold">Reliability Score:</span>
                    <span className="font-mono font-black text-emerald-800">
                      {currentUser.reliabilityScore ?? 100} / 100
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5 pt-2">
                  <Link
                    href={getRoleDestination(currentUser.role)}
                    className="w-full py-3.5 px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-xs transition-colors min-h-[48px]"
                  >
                    <span>
                      {currentUser.role === 'ADMIN'
                        ? 'Go to Regulator Portal'
                        : currentUser.role === 'STORE_STAFF' || currentUser.role === 'PHARMACY_STAFF'
                        ? 'Go to Store Portal'
                        : 'Go to Medicine Marketplace'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>

                  <button
                    onClick={handleSignOut}
                    className="w-full py-3 px-4 rounded-xl bg-white hover:bg-red-50 hover:text-red-700 text-[#12263F] font-extrabold text-xs border-2 border-gray-300 hover:border-red-300 flex items-center justify-center gap-2 transition-colors min-h-[48px]"
                  >
                    <LogOut className="w-4 h-4 text-red-600" />
                    <span>Sign Out of This Account</span>
                  </button>
                </div>
              </div>
            ) : (
              <div>
                {/* Mode Selector */}
                <div role="tablist" className="flex border-b-2 border-gray-200 mb-6 pb-2">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'LOGIN'}
                    onClick={() => {
                      setMode('LOGIN');
                      setErrorMessage(null);
                    }}
                    className={`flex-1 min-h-[44px] flex items-center justify-center pt-2 pb-2 text-sm font-extrabold transition-all border-b-2 ${
                      mode === 'LOGIN'
                        ? 'border-emerald-800 text-emerald-800'
                        : 'border-transparent text-gray-500 hover:text-gray-900'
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
                    className={`flex-1 min-h-[44px] flex items-center justify-center pt-2 pb-2 text-sm font-extrabold transition-all border-b-2 ${
                      mode === 'REGISTER'
                        ? 'border-emerald-800 text-emerald-800'
                        : 'border-transparent text-gray-500 hover:text-gray-900'
                    }`}
                  >
                    Create Account
                  </button>
                </div>

                <div className="mb-5 text-center">
                  <h1 className="text-xl font-black text-[#12263F]">
                    {mode === 'LOGIN' ? 'Sign In to MedRescue' : 'Create Customer Account'}
                  </h1>
                  <p className="text-xs text-gray-500 mt-1 font-medium">
                    {mode === 'LOGIN'
                      ? 'Sign in with your Customer, Pharmacy Staff, or Regulator credentials'
                      : 'Register a customer account to reserve near-expiry medicines'}
                  </p>
                </div>

                <form onSubmit={handleAuthSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="login-email" className="block text-xs font-bold text-gray-700 mb-1.5">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-3.5" />
                      <input
                        id="login-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@domain.com"
                        className="w-full bg-[#F9FAF7] border-2 border-gray-300 rounded-xl pl-9 pr-3.5 py-2.5 text-sm text-[#12263F] font-semibold placeholder:text-gray-400 focus:outline-none focus:border-emerald-800 focus:bg-white transition-all min-h-[48px]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="login-password" className="block text-xs font-bold text-gray-700 mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3.5" />
                      <input
                        id="login-password"
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full bg-[#F9FAF7] border-2 border-gray-300 rounded-xl pl-9 pr-3.5 py-2.5 text-sm text-[#12263F] font-semibold placeholder:text-gray-400 focus:outline-none focus:border-emerald-800 focus:bg-white transition-all font-mono min-h-[48px]"
                      />
                    </div>
                    {mode === 'REGISTER' && (
                      <p className="text-xs text-gray-500 mt-1">
                        Must contain at least 8 characters, 1 uppercase, 1 lowercase, 1 number.
                      </p>
                    )}
                  </div>

                  {mode === 'REGISTER' && (
                    <div>
                      <label htmlFor="login-confirm-password" className="block text-xs font-bold text-gray-700 mb-1.5">
                        Confirm Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3.5" />
                        <input
                          id="login-confirm-password"
                          type="password"
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="••••••••••••"
                          className="w-full bg-[#F9FAF7] border-2 border-gray-300 rounded-xl pl-9 pr-3.5 py-2.5 text-sm text-[#12263F] font-semibold placeholder:text-gray-400 focus:outline-none focus:border-emerald-800 focus:bg-white transition-all font-mono min-h-[48px]"
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-xs transition-all disabled:opacity-50 mt-2 min-h-[48px]"
                  >
                    {loading ? (
                      'Signing In...'
                    ) : mode === 'LOGIN' ? (
                      <>
                        <span>Sign In</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    ) : (
                      <>
                        <span>Create Account</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                {/* Demo Credentials Reference (Fills inputs so user manually clicks Sign In) */}
                <div className="mt-6 pt-5 border-t-2 border-gray-200">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] uppercase font-extrabold tracking-wider text-gray-500 flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-emerald-800" />
                      <span>Demo Credentials Reference</span>
                    </span>
                    <span className="text-[10px] text-gray-500 font-mono">Pass: Password@123456</span>
                  </div>
                  <p className="text-[11px] text-gray-500 mb-2.5">
                    Click any role below to fill the email &amp; password fields, then press <strong>Sign In</strong>:
                  </p>

                  <div className="space-y-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => fillCredentials('sopheap.customer@gmail.com')}
                      className="w-full px-3 py-2 rounded-xl bg-[#F9FAF7] hover:bg-emerald-50 border border-gray-200 hover:border-emerald-300 flex items-center justify-between text-left transition-colors"
                    >
                      <div>
                        <span className="font-extrabold text-[#12263F]">Customer Account</span>
                        <span className="block font-mono text-[11px] text-gray-600">sopheap.customer@gmail.com</span>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">
                        Marketplace
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => fillCredentials('staff.store1@medrescue.app')}
                      className="w-full px-3 py-2 rounded-xl bg-[#F9FAF7] hover:bg-emerald-50 border border-gray-200 hover:border-emerald-300 flex items-center justify-between text-left transition-colors"
                    >
                      <div>
                        <span className="font-extrabold text-[#12263F]">Pharmacy Store Staff</span>
                        <span className="block font-mono text-[11px] text-gray-600">staff.store1@medrescue.app</span>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">
                        Store &amp; Scanner
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => fillCredentials('admin@medrescue.app')}
                      className="w-full px-3 py-2 rounded-xl bg-[#F9FAF7] hover:bg-emerald-50 border border-gray-200 hover:border-emerald-300 flex items-center justify-between text-left transition-colors"
                    >
                      <div>
                        <span className="font-extrabold text-[#12263F]">Platform Regulator (MoH)</span>
                        <span className="block font-mono text-[11px] text-gray-600">admin@medrescue.app</span>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">
                        Regulator Portal
                      </span>
                    </button>
                  </div>
                </div>

                <div className="mt-4 p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs flex items-center gap-2.5">
                  <Store className="w-4 h-4 text-emerald-800 shrink-0" />
                  <div className="text-[11px] text-gray-600 font-medium">
                    Pharmacies require Ministry of Health license verification to list medicines.
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="py-4 text-center text-xs text-gray-500 border-t-2 border-gray-200 bg-white">
        MedRescue • Verified Near-Expiry Medicine Clearance Marketplace
      </footer>
    </div>
  );
}
