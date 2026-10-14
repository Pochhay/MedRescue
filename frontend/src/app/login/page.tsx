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
  Info,
  Sparkles,
  KeyRound,
  ShoppingBag,
  Clock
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
    <div className="min-h-screen bg-[#0b0f19] flex flex-col justify-between text-slate-100 font-sans selection:bg-cyan-500/30 selection:text-cyan-200">
      {/* Top Header */}
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md py-4 px-6 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-600 via-teal-500 to-emerald-400 flex items-center justify-center shadow-lg shadow-cyan-500/20 group-hover:scale-105 transition-transform">
            <ShieldCheck className="w-5 h-5 text-slate-950 stroke-[2.5]" />
          </div>
          <div>
            <span className="font-extrabold text-base tracking-tight bg-gradient-to-r from-cyan-400 via-teal-300 to-emerald-400 bg-clip-text text-transparent">
              MedRescue
            </span>
            <span className="text-[10px] text-slate-400 block -mt-0.5">BOPIS Clearance Platform</span>
          </div>
        </Link>

        <Link
          href="/"
          className="text-xs font-semibold text-slate-400 hover:text-cyan-400 transition-colors flex items-center gap-1.5"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          Back to Deals
        </Link>
      </header>

      {/* Main Container */}
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          {/* Card Container */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-xl relative overflow-hidden">
            <div className="absolute -top-24 -right-24 w-48 h-48 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

            {/* Error & Success Alerts */}
            {errorMessage && (
              <div className="mb-5 p-3 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-300 text-xs flex items-start gap-2.5 animate-in fade-in duration-200">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{errorMessage}</span>
              </div>
            )}

            {successMessage && (
              <div className="mb-5 p-3 rounded-xl bg-emerald-950/60 border border-emerald-800/80 text-emerald-300 text-xs flex items-start gap-2.5 animate-in fade-in duration-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{successMessage}</span>
              </div>
            )}

            {/* View A: Already Logged In (Sign Out Screen) */}
            {currentUser ? (
              <div className="text-center py-2 space-y-6">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-cyan-500/20 to-emerald-500/20 border border-cyan-500/30 flex items-center justify-center mx-auto text-cyan-400 shadow-inner">
                  <User className="w-8 h-8" />
                </div>

                <div>
                  <h1 className="text-xl font-extrabold text-slate-100">Active Session</h1>
                  <p className="text-xs text-slate-400 mt-1 font-mono">{currentUser.email}</p>
                </div>

                {/* Persona Details Badge */}
                <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800/80 text-left space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 font-medium">Account Role:</span>
                    <span className="font-bold text-cyan-300 uppercase px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-800/50 text-[10px]">
                      {currentUser.role}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 font-medium">Reliability Rating:</span>
                    <span className="font-mono font-bold text-emerald-400">
                      {currentUser.reliabilityScore} / 100
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 font-medium">Hold Allowance:</span>
                    <span className="text-slate-200 font-semibold">120 Minutes (Q = 1)</span>
                  </div>
                </div>

                {/* Actions */}
                <div className="space-y-2.5 pt-2">
                  <Link
                    href="/"
                    className="w-full py-3 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20 transition-all hover:scale-[1.01]"
                  >
                    Go to Clearance Marketplace
                    <ArrowRight className="w-4 h-4" />
                  </Link>

                  <button
                    onClick={handleSignOut}
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-800/80 hover:bg-rose-950/60 hover:text-rose-300 text-slate-300 font-semibold text-xs border border-slate-700/80 hover:border-rose-800/60 flex items-center justify-center gap-2 transition-colors"
                  >
                    <LogOut className="w-4 h-4 text-rose-400" />
                    Sign Out of Account
                  </button>
                </div>
              </div>
            ) : (
              /* View B: Login or Register Form */
              <div>
                {/* Mode Selector */}
                <div className="flex border-b border-slate-800 mb-6 pb-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('LOGIN');
                      setErrorMessage(null);
                    }}
                    className={`flex-1 pb-2 text-xs font-bold transition-all border-b-2 ${
                      mode === 'LOGIN'
                        ? 'border-cyan-400 text-cyan-400'
                        : 'border-transparent text-slate-400 hover:text-slate-200'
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
                        ? 'border-cyan-400 text-cyan-400'
                        : 'border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Create Customer Account
                  </button>
                </div>

                <div className="mb-5 text-center">
                  <h1 className="text-xl font-extrabold text-slate-100">
                    {mode === 'LOGIN' ? 'Welcome Back' : 'Create Customer Account'}
                  </h1>
                  <p className="text-xs text-slate-400 mt-1">
                    {mode === 'LOGIN'
                      ? 'Sign in to access 120-minute BOPIS clearance holds'
                      : 'Register as a customer to browse and hold near-expiry medicines'}
                  </p>
                </div>

                {/* Form */}
                <form onSubmit={handleAuthSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@domain.com"
                        className="w-full bg-slate-950/80 border border-slate-800 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all font-sans"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full bg-slate-950/80 border border-slate-800 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all font-mono"
                      />
                    </div>
                    {mode === 'REGISTER' && (
                      <p className="text-[10px] text-slate-500 mt-1">
                        Must contain at least 8 characters, 1 uppercase, 1 lowercase, 1 number.
                      </p>
                    )}
                  </div>

                  {mode === 'REGISTER' && (
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Confirm Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                        <input
                          type="password"
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="••••••••••••"
                          className="w-full bg-slate-950/80 border border-slate-800 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all font-mono"
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20 transition-all hover:scale-[1.01] disabled:opacity-50 mt-2"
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

                {/* Quick Demo Personas (1-Click Switcher for defense) */}
                <div className="mt-6 pt-5 border-t border-slate-800/80">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-cyan-400" />
                      Quick Demo Switcher
                    </span>
                    <span className="text-[10px] text-slate-500">1-Click Sign In</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickLogin('sopheap.customer@gmail.com')}
                      className="p-2 rounded-xl bg-slate-950/80 hover:bg-slate-800 border border-slate-800/80 hover:border-cyan-500/50 text-left transition-all group"
                    >
                      <div className="text-[11px] font-semibold text-slate-200 group-hover:text-cyan-400">
                        Sopheap
                      </div>
                      <div className="text-[9px] text-emerald-400 font-mono">100 Score (Customer)</div>
                    </button>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickLogin('vichea.customer@gmail.com')}
                      className="p-2 rounded-xl bg-slate-950/80 hover:bg-slate-800 border border-slate-800/80 hover:border-amber-500/50 text-left transition-all group"
                    >
                      <div className="text-[11px] font-semibold text-slate-200 group-hover:text-amber-400">
                        Vichea
                      </div>
                      <div className="text-[9px] text-amber-400 font-mono">50 Score (Penalized)</div>
                    </button>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickLogin('staff.store1@medrescue.app')}
                      className="p-2 rounded-xl bg-slate-950/80 hover:bg-slate-800 border border-slate-800/80 hover:border-emerald-500/50 text-left transition-all group"
                    >
                      <div className="text-[11px] font-semibold text-slate-200 group-hover:text-emerald-400">
                        Central Pharmacy
                      </div>
                      <div className="text-[9px] text-emerald-400 font-mono">Store Staff (#001)</div>
                    </button>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickLogin('admin@medrescue.app')}
                      className="p-2 rounded-xl bg-slate-950/80 hover:bg-slate-800 border border-slate-800/80 hover:border-purple-500/50 text-left transition-all group"
                    >
                      <div className="text-[11px] font-semibold text-slate-200 group-hover:text-purple-400">
                        Platform Admin
                      </div>
                      <div className="text-[9px] text-purple-400 font-mono">Auditor & Verifier</div>
                    </button>
                  </div>
                </div>

                {/* Regulatory Callout: Store Account Policy */}
                <div className="mt-6 p-3.5 rounded-2xl bg-cyan-950/20 border border-cyan-800/30 text-xs flex items-start gap-3">
                  <Store className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
                  <div className="text-[11px] text-slate-400 leading-relaxed">
                    <span className="font-semibold text-slate-200 block mb-0.5">
                      Pharmacy Store Onboarding Notice:
                    </span>
                    Under Ministry of Health regulations, pharmacies cannot self-register with an open customer form. Retail stores require a verified legal license (`LIC-KH-PP-xxx`), physical GPS coordinates, and administrative approval before listing clearance batches.
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-4 text-center text-xs text-slate-500 border-t border-slate-900">
        MedRescue Algorithmic Pharmaceutical Waste Mitigation Platform • Capstone 2026
      </footer>
    </div>
  );
}
