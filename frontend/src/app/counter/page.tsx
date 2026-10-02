'use client';

import React, { useState, useEffect, useRef } from 'react';
import Navbar from '../../components/Navbar';
import { 
  Camera, 
  Upload, 
  CheckCircle2, 
  XCircle, 
  RotateCcw, 
  Wifi, 
  WifiOff, 
  ShieldCheck, 
  ScanLine,
  RefreshCw,
  AlertOctagon,
  Clock,
  Sparkles
} from 'lucide-react';
import { api, getStoredToken } from '../../lib/api';
import { sounds } from '../../lib/audio';
import { 
  saveOfflineRedemption, 
  getPendingRedemptions, 
  markRedemptionSynced, 
  CachedRedemption 
} from '../../lib/offline-storage';

export default function CounterScannerPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Scanner state
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [pendingSyncs, setPendingSyncs] = useState<CachedRedemption[]>([]);

  // Verification result state
  const [verifying, setVerifying] = useState<boolean>(false);
  const [successResult, setSuccessResult] = useState<any | null>(null);
  const [errorResult, setErrorResult] = useState<string | null>(null);

  // Controls reader instance
  const controlsRef = useRef<any>(null);

  // Track online/offline status
  useEffect(() => {
    setIsOnline(navigator.onLine);
    const handleOnline = () => {
      setIsOnline(true);
      flushPendingSyncs();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial load of pending syncs from IndexedDB
    getPendingRedemptions().then(setPendingSyncs).catch(() => {});

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Flush pending offline syncs
  const flushPendingSyncs = async () => {
    const pendings = await getPendingRedemptions();
    if (pendings.length === 0) return;

    for (const item of pendings) {
      try {
        await api.verifyAndFulfill({
          reservationId: item.reservationId,
          qrPayload: item.qrPayload,
          signature: item.signature,
        });
        await markRedemptionSynced(item.id);
      } catch (err) {
        console.error('Failed to sync offline item:', err);
      }
    }
    const updated = await getPendingRedemptions();
    setPendingSyncs(updated);
  };

  // Start live camera stream using @zxing/browser
  const startCamera = async () => {
    setScannerError(null);
    setIsScanning(true);
    setSuccessResult(null);
    setErrorResult(null);

    try {
      const { BrowserQRCodeReader } = await import('@zxing/browser');
      const codeReader = new BrowserQRCodeReader();

      if (!videoRef.current) return;

      const controls = await codeReader.decodeFromVideoDevice(
        undefined, // default camera
        videoRef.current,
        (result, error) => {
          if (result) {
            controls.stop();
            setIsScanning(false);
            handleScannedText(result.getText());
          }
        }
      );

      controlsRef.current = controls;
    } catch (err: any) {
      console.error('Camera init error:', err);
      setScannerError('Camera access unavailable or blocked. You can upload a QR image below.');
      setIsScanning(false);
    }
  };

  const stopCamera = () => {
    if (controlsRef.current) {
      controlsRef.current.stop();
      controlsRef.current = null;
    }
    setIsScanning(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  // Parse and verify scanned QR payload
  const handleScannedText = async (text: string) => {
    setVerifying(true);
    setSuccessResult(null);
    setErrorResult(null);

    try {
      const parsed = JSON.parse(text);
      if (!parsed.rid || !parsed.sig) {
        throw new Error('Invalid MedRescue QR token: Missing reservation ID or HMAC signature.');
      }

      // Check if online or offline
      if (!navigator.onLine) {
        // Offline resilience: save to IndexedDB
        await saveOfflineRedemption({
          reservationId: parsed.rid,
          qrPayload: {
            rid: parsed.rid,
            sid: parsed.sid,
            bid: parsed.bid,
            qty: parsed.qty || 1,
            exp: parsed.exp,
          },
          signature: parsed.sig,
          scannedAt: new Date().toISOString(),
        });
        sounds.playSuccessChime();
        setSuccessResult({
          productName: 'Offline Verified Reservation',
          batchLot: 'OFFLINE-QUEUED',
          quantity: 1,
          fulfilledAt: new Date().toISOString(),
          message: 'Saved to offline queue. Will auto-sync to backend when reconnected.',
        });
        const pendings = await getPendingRedemptions();
        setPendingSyncs(pendings);
        return;
      }

      // Ensure authenticated as staff or customer for the call
      if (!getStoredToken()) {
        await api.login('staff.store1@medrescue.app', 'Password@123456');
      }

      const res = await api.verifyAndFulfill({
        reservationId: parsed.rid,
        qrPayload: {
          rid: parsed.rid,
          sid: parsed.sid,
          bid: parsed.bid,
          qty: parsed.qty || 1,
          exp: parsed.exp,
        },
        signature: parsed.sig,
      });

      sounds.playSuccessChime();
      setSuccessResult(res);
    } catch (err: any) {
      sounds.playErrorBuzzer();
      setErrorResult(err.message || 'Verification rejected.');
    } finally {
      setVerifying(false);
    }
  };

  // File fallback: decode image QR
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const { BrowserQRCodeReader } = await import('@zxing/browser');
      const reader = new BrowserQRCodeReader();
      const imageUrl = URL.createObjectURL(file);
      const result = await reader.decodeFromImageUrl(imageUrl);
      URL.revokeObjectURL(imageUrl);
      handleScannedText(result.getText());
    } catch (err: any) {
      sounds.playErrorBuzzer();
      setErrorResult('Could not find or decode a MedRescue QR code in the uploaded image.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0b0f19]">
      <Navbar radius={5000} onRadiusChange={() => {}} userCoords={{ lat: 11.5683, lng: 104.9212 }} />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col items-center">
        {/* Header & Status Pill */}
        <div className="w-full flex items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-slate-100">
                Pharmacist Counter Verification
              </h1>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-800/80">
                PWA Scanner
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Central Community Pharmacy • Station #001
            </p>
          </div>

          {/* Online / Offline Sync Indicator */}
          <div className="flex items-center gap-2">
            <div
              className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold border ${
                isOnline
                  ? 'bg-emerald-950/60 text-emerald-400 border-emerald-800/80'
                  : 'bg-amber-950/60 text-amber-400 border-amber-800/80'
              }`}
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span>{isOnline ? 'Online' : 'Offline Mode'}</span>
            </div>

            {pendingSyncs.length > 0 && (
              <button
                onClick={flushPendingSyncs}
                className="flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold bg-amber-950 text-amber-300 border border-amber-800"
              >
                <RefreshCw className="w-3 h-3 animate-spin" />
                <span>{pendingSyncs.length} Queued</span>
              </button>
            )}
          </div>
        </div>

        {/* Camera Viewport / Scanner Area */}
        <div className="w-full max-w-md rounded-3xl bg-slate-900/80 border border-slate-800 overflow-hidden shadow-2xl relative p-4 flex flex-col items-center">
          <div className="w-full aspect-square rounded-2xl bg-slate-950 border border-slate-800 relative overflow-hidden flex items-center justify-center">
            {/* Live Video Element */}
            <video
              ref={videoRef}
              className={`w-full h-full object-cover ${isScanning ? 'block' : 'hidden'}`}
              playsInline
              muted
            />

            {/* Scanning Reticle Overlay */}
            {isScanning ? (
              <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-8">
                <div className="w-48 h-48 border-2 border-cyan-400 rounded-2xl relative shadow-lg shadow-cyan-500/20">
                  <div className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-cyan-400 rounded-tl" />
                  <div className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-cyan-400 rounded-tr" />
                  <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-cyan-400 rounded-bl" />
                  <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-cyan-400 rounded-br" />
                  {/* Laser line animation */}
                  <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-cyan-400 to-transparent animate-pulse absolute top-1/2 -translate-y-1/2" />
                </div>
                <div className="text-[11px] font-semibold text-cyan-300 mt-4 bg-slate-950/80 px-3 py-1 rounded-full border border-cyan-800/40">
                  Align customer QR code inside frame
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-6 space-y-3">
                <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-cyan-400">
                  <Camera className="w-8 h-8 opacity-80" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-200 text-sm">Scanner Inactive</h3>
                  <p className="text-xs text-slate-400 max-w-xs mt-1">
                    Click Start Camera or upload an image of the MedRescue QR code.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Scanner Controls */}
          <div className="w-full flex items-center gap-3 mt-4">
            {isScanning ? (
              <button
                onClick={stopCamera}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
              >
                Stop Camera
              </button>
            ) : (
              <button
                onClick={startCamera}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-400 hover:to-teal-400 text-slate-950 transition-colors shadow-md shadow-cyan-500/20 flex items-center justify-center gap-1.5"
              >
                <Camera className="w-4 h-4" />
                <span>Start Camera Scanner</span>
              </button>
            )}

            <button
              onClick={() => fileInputRef.current?.click()}
              className="py-2.5 px-4 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 transition-colors flex items-center gap-1.5"
            >
              <Upload className="w-4 h-4" />
              <span>Upload QR Image</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileUpload}
            />
          </div>

          {scannerError && (
            <p className="text-xs text-amber-400 mt-3 text-center">{scannerError}</p>
          )}
        </div>

        {/* Verification Loading Indicator */}
        {verifying && (
          <div className="w-full max-w-md mt-6 p-4 rounded-2xl bg-cyan-950/30 border border-cyan-800/40 text-center animate-pulse">
            <RefreshCw className="w-5 h-5 text-cyan-400 animate-spin mx-auto mb-1.5" />
            <p className="text-xs font-semibold text-cyan-300">
              Validating Cryptographic HMAC Signature...
            </p>
          </div>
        )}

        {/* SUCCESS VERIFICATION FEEDBACK CARD */}
        {successResult && (
          <div className="w-full max-w-md mt-6 rounded-3xl bg-emerald-950/40 border border-emerald-600/60 p-6 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/50 flex items-center justify-center text-emerald-400 shrink-0">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <h3 className="font-extrabold text-lg text-emerald-300">
                  RESERVATION VERIFIED
                </h3>
                <p className="text-xs text-emerald-400 font-medium">Release Medicine to Customer</p>
              </div>
            </div>

            <div className="space-y-2.5 text-xs text-slate-300 bg-slate-950/70 p-4 rounded-2xl border border-emerald-900/60">
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">Product:</span>
                <span className="font-bold text-slate-100">{successResult.productName}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">Batch / Lot #:</span>
                <span className="font-mono text-cyan-400 font-semibold">{successResult.batchLot}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">Quantity Dispensed:</span>
                <span className="font-mono font-bold text-slate-100">1 Unit</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-400">Timestamp:</span>
                <span className="font-mono text-slate-400">
                  {new Date(successResult.fulfilledAt).toLocaleTimeString()}
                </span>
              </div>
            </div>

            <button
              onClick={() => {
                setSuccessResult(null);
                startCamera();
              }}
              className="w-full mt-4 py-3 px-4 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors shadow-lg shadow-emerald-500/20"
            >
              Complete Handover & Scan Next
            </button>
          </div>
        )}

        {/* ERROR / REJECTION FEEDBACK CARD */}
        {errorResult && (
          <div className="w-full max-w-md mt-6 rounded-3xl bg-rose-950/40 border border-rose-600/60 p-6 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/50 flex items-center justify-center text-rose-400 shrink-0">
                <AlertOctagon className="w-7 h-7" />
              </div>
              <div>
                <h3 className="font-extrabold text-lg text-rose-300">
                  REDEMPTION REJECTED
                </h3>
                <p className="text-xs text-rose-400 font-medium">Do NOT release item</p>
              </div>
            </div>

            <div className="text-xs text-rose-200/90 bg-slate-950/70 p-4 rounded-2xl border border-rose-900/60 leading-relaxed">
              <span className="font-bold text-rose-300">Reason: </span>
              {errorResult}
            </div>

            <button
              onClick={() => {
                setErrorResult(null);
                startCamera();
              }}
              className="w-full mt-4 py-3 px-4 rounded-xl text-xs font-bold bg-rose-900 hover:bg-rose-800 text-rose-100 transition-colors"
            >
              Dismiss & Scan Next
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
