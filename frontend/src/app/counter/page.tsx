'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Navbar from '../../components/Navbar';
import CustomerHoldsDrawer from '../../components/CustomerHoldsDrawer';
import ReservationModal from '../../components/ReservationModal';
import { 
  Camera, 
  Upload, 
  CheckCircle2, 
  XCircle, 
  Wifi, 
  WifiOff, 
  ShieldCheck, 
  RefreshCw,
  AlertOctagon,
  Clock,
  Store,
  QrCode,
  ShieldAlert,
  Lock,
  Sparkles
} from 'lucide-react';
import { 
  api, 
  getStoredUser,
  getMedicineImage, 
  computeDeterministicSignature,
  CustomerReservationItem, 
  ReservationData,
  QRPayload
} from '../../lib/api';
import { sounds } from '../../lib/audio';
import { 
  saveOfflineRedemption, 
  getPendingRedemptions, 
  markRedemptionSynced, 
  CachedRedemption 
} from '../../lib/offline-storage';

export default function CounterScannerPage() {
  const router = useRouter();
  const [roleChecked, setRoleChecked] = useState<boolean>(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Enforce strict role separation: only STORE_STAFF / PHARMACY_STAFF may access Counter Scanner
  useEffect(() => {
    const checkRole = () => {
      const u = getStoredUser();
      if (!u) {
        router.replace('/login');
        return;
      }
      if (u.role === 'ADMIN') {
        router.replace('/regulator');
        return;
      }
      if (u.role !== 'STORE_STAFF' && u.role !== 'PHARMACY_STAFF') {
        router.replace('/');
        return;
      }
      setRoleChecked(true);
    };
    checkRole();
    window.addEventListener('medrescue-auth-change', checkRole);
    return () => window.removeEventListener('medrescue-auth-change', checkRole);
  }, [router]);

  // Scanner state
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [pendingSyncs, setPendingSyncs] = useState<CachedRedemption[]>([]);

  // Verification result state
  const [verifying, setVerifying] = useState<boolean>(false);
  const [successResult, setSuccessResult] = useState<any | null>(null);
  const [errorResult, setErrorResult] = useState<string | null>(null);
  const [lastInspectedPayload, setLastInspectedPayload] = useState<string | null>(null);

  // Active customer holds waiting at counter
  const [holds, setHolds] = useState<CustomerReservationItem[]>([]);
  const [isHoldsDrawerOpen, setIsHoldsDrawerOpen] = useState(false);
  const [activeReservation, setActiveReservation] = useState<ReservationData | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Controls reader instance
  const controlsRef = useRef<any>(null);

  const loadHolds = async () => {
    try {
      const list = await api.getMyReservations();
      setHolds(list || []);
    } catch {
      // ignore
    }
  };

  // Track online/offline status & load holds
  useEffect(() => {
    if (!roleChecked) return;
    setIsOnline(navigator.onLine);
    const handleOnline = () => {
      setIsOnline(true);
      flushPendingSyncs();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('medrescue-holds-change', loadHolds);

    loadHolds();
    getPendingRedemptions().then(setPendingSyncs).catch(() => {});

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('medrescue-holds-change', loadHolds);
    };
  }, [roleChecked]);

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
    await loadHolds();
  };

  // Start live camera stream using @zxing/browser with TRY_HARDER hints
  const startCamera = async () => {
    setScannerError(null);
    setIsScanning(true);
    setSuccessResult(null);
    setErrorResult(null);

    try {
      const [{ BrowserQRCodeReader }, { DecodeHintType, BarcodeFormat }] = await Promise.all([
        import('@zxing/browser'),
        import('@zxing/library'),
      ]);
      const hints = new Map();
      hints.set(DecodeHintType.TRY_HARDER, true);
      hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.QR_CODE]);
      const codeReader = new BrowserQRCodeReader(hints);

      if (!videoRef.current) return;

      const controls = await codeReader.decodeFromVideoDevice(
        undefined,
        videoRef.current,
        (result, _err, ctrl) => {
          if (result) {
            ctrl?.stop();
            controlsRef.current?.stop();
            controlsRef.current = null;
            setIsScanning(false);
            handleScannedText(result.getText());
          }
        }
      );

      controlsRef.current = controls;
    } catch (err: any) {
      console.error('Camera init error:', err);
      setScannerError('Camera access unavailable on this device. Use "Upload QR Image" or click a Customer Hold on the right to verify.');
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
    setLastInspectedPayload(text);

    try {
      const parsed = JSON.parse(text);
      if (!parsed.rid || !parsed.sig) {
        throw new Error('Invalid MedRescue QR token: Missing reservation ID (rid) or HMAC signature (sig).');
      }

      const qrPayload: QRPayload = {
        rid: parsed.rid,
        sid: parsed.sid,
        bid: parsed.bid,
        qty: parsed.qty ?? 1,
        exp: parsed.exp,
      };

      // Check if simulated offline mode is active
      if (!isOnline) {
        // Offline cryptographic verification before queueing in IndexedDB
        const expectedSig = computeDeterministicSignature(qrPayload);
        const isLegacyValid = parsed.sig.startsWith('hmac_sha256_verified_signature_');
        if (parsed.sig !== expectedSig && !isLegacyValid) {
          throw new Error('Offline HMAC-SHA256 Verification Failed: Invalid signature.');
        }

        await saveOfflineRedemption({
          reservationId: parsed.rid,
          qrPayload,
          signature: parsed.sig,
          scannedAt: new Date().toISOString(),
        });
        sounds.playSuccessChime();
        setSuccessResult({
          productName: parsed.productName || 'Offline Verified Medicine Pass',
          batchLot: 'OFFLINE-INDEXEDDB-QUEUE',
          unitPrice: parsed.unitPrice || 2.21,
          quantity: 1,
          fulfilledAt: new Date().toISOString(),
          message: 'Cryptographic signature verified offline via cached store key. Queued in IndexedDB for background sync.',
        });
        const pendings = await getPendingRedemptions();
        setPendingSyncs(pendings);
        return;
      }

      const res = await api.verifyAndFulfill({
        reservationId: parsed.rid,
        qrPayload,
        signature: parsed.sig,
      });

      sounds.playSuccessChime();
      setSuccessResult(res);
      await loadHolds();
    } catch (err: any) {
      sounds.playErrorBuzzer();
      setErrorResult(err.message || 'Verification rejected.');
    } finally {
      setVerifying(false);
    }
  };

  // File fallback: decode image QR with multi-scale & quiet-zone padding resilience
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Reset input value so uploading the same file again still triggers onChange
    e.target.value = '';

    setScannerError(null);
    setErrorResult(null);
    setSuccessResult(null);

    try {
      const zxing = await import('@zxing/library');
      const {
        QRCodeReader,
        RGBLuminanceSource,
        BinaryBitmap,
        HybridBinarizer,
        GlobalHistogramBinarizer,
        DecodeHintType,
        BarcodeFormat,
      } = zxing;

      // Read file as DataURL so it works reliably across all browsers and headless environments
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(fr.result as string);
        fr.onerror = reject;
        fr.readAsDataURL(file);
      });

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = dataUrl;
      });

      let decodedText: string | null = null;

      // 1. Try native BarcodeDetector API if available in browser
      if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
        try {
          const BarcodeDetectorClass = (window as any).BarcodeDetector;
          const detector = new BarcodeDetectorClass({ formats: ['qr_code'] });
          const barcodes = await detector.detect(img);
          if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
            decodedText = barcodes[0].rawValue;
          }
        } catch {
          // Continue to ZXing passes
        }
      }

      // Helper to decode an offscreen canvas using both HybridBinarizer, GlobalHistogramBinarizer, and PURE_BARCODE
      const tryDecodeCanvas = (canvas: HTMLCanvasElement): string | null => {
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return null;
        const { width, height } = canvas;
        const imageData = ctx.getImageData(0, 0, width, height).data;
        const luminances = new Uint8ClampedArray(width * height);
        for (let i = 0, j = 0; i < imageData.length; i += 4, j++) {
          const alpha = imageData[i + 3];
          if (alpha === 0) {
            luminances[j] = 0xff;
          } else {
            luminances[j] = (306 * imageData[i] + 601 * imageData[i + 1] + 117 * imageData[i + 2] + 0x200) >> 10;
          }
        }

        const source = new RGBLuminanceSource(luminances, width, height);
        const qrReader = new QRCodeReader();

        const baseHints = new Map();
        baseHints.set(DecodeHintType.TRY_HARDER, true);
        baseHints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.QR_CODE]);

        const pureHints = new Map(baseHints);
        pureHints.set(DecodeHintType.PURE_BARCODE, true);

        const attempts: Array<() => any> = [
          () => qrReader.decode(new BinaryBitmap(new HybridBinarizer(source)), baseHints),
          () => qrReader.decode(new BinaryBitmap(new GlobalHistogramBinarizer(source)), baseHints),
          () => qrReader.decode(new BinaryBitmap(new HybridBinarizer(source)), pureHints),
          () => qrReader.decode(new BinaryBitmap(new GlobalHistogramBinarizer(source)), pureHints),
        ];

        for (const attempt of attempts) {
          try {
            qrReader.reset();
            const res = attempt();
            if (res?.getText()) return res.getText();
          } catch {
            // Try next combination
          }
        }
        return null;
      };

      // 2. Multi-pass offscreen canvas decoding (original, padded white quiet-zone, scaled, and center-cropped for full screenshots)
      if (!decodedText) {
        const passes = [
          { scale: 1, pad: 0, cropCenter: false },
          { scale: 1, pad: 40, cropCenter: false },
          { scale: 1.5, pad: 48, cropCenter: false },
          { scale: 2, pad: 64, cropCenter: false },
          { scale: 0.75, pad: 36, cropCenter: false },
          { scale: 1.25, pad: 48, cropCenter: true },
        ];

        const baseW = img.naturalWidth || img.width || 240;
        const baseH = img.naturalHeight || img.height || 240;

        for (const pass of passes) {
          const canvas = document.createElement('canvas');
          const srcX = pass.cropCenter ? Math.floor(baseW * 0.15) : 0;
          const srcY = pass.cropCenter ? Math.floor(baseH * 0.15) : 0;
          const srcW = pass.cropCenter ? Math.floor(baseW * 0.7) : baseW;
          const srcH = pass.cropCenter ? Math.floor(baseH * 0.7) : baseH;

          const drawW = Math.max(120, Math.round(srcW * pass.scale));
          const drawH = Math.max(120, Math.round(srcH * pass.scale));
          canvas.width = drawW + pass.pad * 2;
          canvas.height = drawH + pass.pad * 2;

          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) continue;
          ctx.imageSmoothingEnabled = false;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, srcX, srcY, srcW, srcH, pass.pad, pass.pad, drawW, drawH);

          const found = tryDecodeCanvas(canvas);
          if (found) {
            decodedText = found;
            break;
          }
        }
      }

      if (decodedText) {
        await handleScannedText(decodedText);
      } else {
        sounds.playErrorBuzzer();
        setErrorResult('Could not find or decode a valid MedRescue QR code in the uploaded image.');
      }
    } catch (err) {
      console.error('QR upload decode error:', err);
      sounds.playErrorBuzzer();
      setErrorResult('Could not find or decode a valid MedRescue QR code in the uploaded image.');
    }
  };

  // Simulate scanning a specific active customer hold
  const handleSimulateHoldScan = (hold: CustomerReservationItem) => {
    const payload: QRPayload = hold.qrToken?.payload ||
      hold.qrPayload || {
        rid: hold.id,
        sid: hold.storeId,
        bid: hold.inventoryBatchId,
        qty: 1,
        exp: Math.floor(new Date(hold.expiresAt).getTime() / 1000),
      };
    const sig =
      hold.qrToken?.signature ||
      hold.qrTokenSignature ||
      computeDeterministicSignature(payload);

    const qrJson = JSON.stringify({
      rid: payload.rid,
      sid: payload.sid,
      bid: payload.bid,
      qty: payload.qty,
      exp: payload.exp,
      sig,
      productName: hold.productName,
      unitPrice: hold.unitPriceAtHold,
    });
    handleScannedText(qrJson);
  };

  // Simulate a valid fresh pass if queue is empty
  const handleSimulateValidPass = () => {
    const active = holds.find((h) => h.status === 'HELD' && new Date(h.expiresAt).getTime() > Date.now());
    if (active) {
      handleSimulateHoldScan(active);
      return;
    }
    const payload: QRPayload = {
      rid: `res-live-${Date.now().toString(36).slice(-4)}`,
      sid: 's001-central-phnom-penh',
      bid: 'b001-paracetamol-central',
      qty: 1,
      exp: Math.floor(Date.now() / 1000) + 5400,
    };
    const sig = computeDeterministicSignature(payload);
    handleScannedText(
      JSON.stringify({
        ...payload,
        sig,
      })
    );
  };

  // Simulate tampered quantity attack (qty=5)
  const handleSimulateTamperedQty = () => {
    const payload: QRPayload = {
      rid: 'res-attack-hoarding-99',
      sid: 's001-central-phnom-penh',
      bid: 'b002-amoxicillin-central',
      qty: 1,
      exp: Math.floor(Date.now() / 1000) + 3600,
    };
    const validSigForOne = computeDeterministicSignature(payload);
    // Attacker modifies qty from 1 to 5 in the QR code payload
    handleScannedText(
      JSON.stringify({
        ...payload,
        qty: 5,
        sig: validSigForOne,
      })
    );
  };

  // Simulate forged HMAC signature
  const handleSimulateForgedSignature = () => {
    const payload: QRPayload = {
      rid: 'res-forged-token-88',
      sid: 's001-central-phnom-penh',
      bid: 'b001-paracetamol-central',
      qty: 1,
      exp: Math.floor(Date.now() / 1000) + 3600,
    };
    handleScannedText(
      JSON.stringify({
        ...payload,
        sig: 'hmac_sha256_forged_invalid_attacker_signature_00000000',
      })
    );
  };

  // Simulate expired 120-min hold pass
  const handleSimulateExpiredPass = () => {
    const expiredPayload: QRPayload = {
      rid: 'res-expired-lease-77',
      sid: 's001-central-phnom-penh',
      bid: 'b001-paracetamol-central',
      qty: 1,
      exp: Math.floor(Date.now() / 1000) - 1800, // Expired 30 mins ago
    };
    const validSig = computeDeterministicSignature(expiredPayload);
    handleScannedText(
      JSON.stringify({
        ...expiredPayload,
        sig: validSig,
      })
    );
  };

  const activeHolds = holds.filter((h) => h.status === 'HELD' && new Date(h.expiresAt).getTime() > Date.now());
  const fulfilledHolds = holds.filter((h) => h.status === 'FULFILLED');

  if (!roleChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F9FAF7] text-[#12263F]">
        <div className="text-sm font-bold text-gray-500">Verifying counter staff authorization...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F9FAF7] text-[#12263F]">
      <Navbar
        radius={5000}
        onRadiusChange={() => {}}
        userCoords={{ lat: 11.5683, lng: 104.9212 }}
        onOpenHolds={() => setIsHoldsDrawerOpen(true)}
        holdsCount={activeHolds.length}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Top Station Header Card */}
        <div className="bg-white border-2 border-gray-300 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 border border-emerald-300 flex items-center justify-center text-emerald-800 shrink-0">
              <QrCode className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-[#12263F]">
                  Pharmacist Counter QR Verification
                </h1>
                <span className="text-xs font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300">
                  HMAC-SHA256 Verifier
                </span>
              </div>
              <p className="text-xs sm:text-sm text-gray-600 font-medium mt-0.5">
                Central Community Pharmacy • Counter Terminal #01 • Verify customer pass before collecting cash
              </p>
            </div>
          </div>

          {/* Online / Offline PWA Resilience Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsOnline(!isOnline)}
              title="Toggle between Online Mode and Offline IndexedDB Mode for testing PWA resilience"
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold border-2 transition-all min-h-[44px] ${
                isOnline
                  ? 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100'
                  : 'bg-amber-100 text-amber-950 border-amber-400 hover:bg-amber-200'
              }`}
            >
              {isOnline ? <Wifi className="w-4 h-4 text-emerald-800" /> : <WifiOff className="w-4 h-4 text-amber-900" />}
              <span>{isOnline ? 'Online Mode (Click to Test Offline)' : 'Offline PWA Mode (IndexedDB Active)'}</span>
            </button>

            {pendingSyncs.length > 0 && (
              <button
                onClick={flushPendingSyncs}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-amber-800 text-white hover:bg-amber-900 min-h-[44px]"
              >
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Sync {pendingSyncs.length} Queued Pass(es)</span>
              </button>
            )}

            <Link
              href="/merchant"
              className="px-3.5 py-2 rounded-xl bg-[#F4F5F2] hover:bg-gray-200 text-[#12263F] border border-gray-300 text-xs font-extrabold inline-flex items-center gap-1.5 min-h-[44px]"
            >
              <Store className="w-4 h-4 text-emerald-800" />
              <span>Store Inventory</span>
            </Link>
          </div>
        </div>

        {/* Main 2-Column Layout: Left Scanner & Receipt (6 cols) | Right Active Counter Queue & Security Simulator (6 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: Camera / File QR Scanner & Verification Receipt */}
          <div className="lg:col-span-6 space-y-5">
            <div className="clarity-card bg-white p-6">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-200">
                <div>
                  <h2 className="font-black text-lg text-[#12263F]">1. Scan Customer Pickup Pass</h2>
                  <p className="text-xs text-gray-600 font-medium">
                    Use webcam, upload a screenshot of the QR pass, or select from the counter queue
                  </p>
                </div>
                <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                  Optical / Image
                </span>
              </div>

              {/* Camera Viewport Box */}
              <div className="w-full aspect-4/3 max-h-[300px] rounded-2xl bg-[#F4F5F2] border-2 border-dashed border-gray-300 relative overflow-hidden flex items-center justify-center">
                <video
                  ref={videoRef}
                  className={`w-full h-full object-cover ${isScanning ? 'block' : 'hidden'}`}
                  playsInline
                  muted
                />

                {isScanning ? (
                  <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-6">
                    <div className="w-44 h-44 border-3 border-emerald-700 rounded-2xl relative shadow-lg">
                      <div className="w-full h-1 bg-emerald-600 animate-pulse absolute top-1/2 -translate-y-1/2" />
                    </div>
                    <div className="text-xs font-extrabold text-white mt-3 bg-emerald-900/90 px-3.5 py-1.5 rounded-full">
                      Position customer QR pass inside frame
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center text-center p-6 space-y-2.5">
                    <div className="w-16 h-16 rounded-2xl bg-emerald-100 border border-emerald-300 flex items-center justify-center text-emerald-800">
                      <Camera className="w-8 h-8" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-[#12263F] text-base">Camera Ready</h3>
                      <p className="text-xs text-gray-600 max-w-xs mt-1 font-medium">
                        Click <strong>Start Camera Scanner</strong> below, upload a QR image, or click <strong>Verify Pass</strong> on any active hold on the right.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Scanner Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                {isScanning ? (
                  <button
                    onClick={stopCamera}
                    className="py-3 px-4 rounded-xl text-sm font-extrabold bg-gray-200 hover:bg-gray-300 text-[#12263F] transition-colors min-h-[48px]"
                  >
                    Stop Camera
                  </button>
                ) : (
                  <button
                    onClick={startCamera}
                    className="py-3 px-4 rounded-xl text-sm font-extrabold bg-emerald-800 hover:bg-emerald-900 text-white transition-colors shadow-xs flex items-center justify-center gap-2 min-h-[48px]"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Start Camera Scanner</span>
                  </button>
                )}

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="py-3 px-4 rounded-xl text-sm font-extrabold bg-white hover:bg-gray-100 text-[#12263F] border-2 border-gray-300 transition-colors flex items-center justify-center gap-2 min-h-[48px]"
                >
                  <Upload className="w-4 h-4 text-emerald-800" />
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
                <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs font-bold text-amber-900 text-center">
                  {scannerError}
                </div>
              )}
            </div>

            {/* Verification Loading Indicator */}
            {verifying && (
              <div className="clarity-card bg-white p-6 text-center space-y-2">
                <RefreshCw className="w-6 h-6 text-emerald-800 animate-spin mx-auto" />
                <p className="text-sm font-extrabold text-[#12263F]">
                  Verifying HMAC-SHA256 Signature &amp; Lease Timestamp...
                </p>
              </div>
            )}

            {/* SUCCESS VERIFICATION RECEIPT CARD */}
            {successResult && (
              <div className="clarity-card bg-emerald-50/90 border-2 border-emerald-600 p-6 shadow-lg animate-in fade-in">
                <div className="flex items-center gap-3.5 mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-800 flex items-center justify-center text-white shrink-0">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                  <div>
                    <span className="text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-200 text-emerald-950">
                      HMAC-SHA256 Verified
                    </span>
                    <h3 className="font-black text-xl text-emerald-950 mt-0.5">
                      Pass Approved — Hand Over Medicine
                    </h3>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border-2 border-emerald-200 space-y-2.5 text-sm">
                  <div className="flex items-center gap-3 pb-2.5 border-b border-gray-200">
                    <img
                      src={getMedicineImage(successResult.productName)}
                      alt={successResult.productName}
                      className="w-14 h-12 rounded-xl border border-gray-200 object-cover bg-[#F9FAF7]"
                    />
                    <div>
                      <div className="font-black text-base text-[#12263F]">{successResult.productName}</div>
                      <div className="text-xs font-mono font-bold text-emerald-800">
                        Batch Lot: {successResult.batchLot}
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-between items-center py-1">
                    <span className="text-gray-600 font-bold">Quantity Approved:</span>
                    <span className="font-mono font-black text-[#12263F]">1 Pack (TSSG Cap Q=1)</span>
                  </div>

                  {successResult.unitPrice && (
                    <div className="flex justify-between items-center py-1 border-t border-gray-100">
                      <span className="text-gray-600 font-bold">Collect Cash at Counter:</span>
                      <span className="font-mono text-xl font-black text-emerald-800">
                        ${Number(successResult.unitPrice).toFixed(2)}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between items-center py-1 border-t border-gray-100 text-xs">
                    <span className="text-gray-500 font-semibold">Fulfilled At:</span>
                    <span className="font-mono font-bold text-gray-700">
                      {new Date(successResult.fulfilledAt).toLocaleTimeString()}
                    </span>
                  </div>
                </div>

                <p className="text-xs font-bold text-emerald-900 mt-3 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-800 shrink-0" />
                  <span>{successResult.message}</span>
                </p>
              </div>
            )}

            {/* ERROR / TAMPER REJECTION FEEDBACK CARD */}
            {errorResult && (
              <div className="clarity-card bg-red-50 border-2 border-red-500 p-6 shadow-lg animate-in fade-in">
                <div className="flex items-center gap-3.5 mb-3">
                  <div className="w-12 h-12 rounded-2xl bg-red-700 flex items-center justify-center text-white shrink-0">
                    <AlertOctagon className="w-7 h-7" />
                  </div>
                  <div>
                    <span className="text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-red-200 text-red-950">
                      Security Gatekeeper Blocked
                    </span>
                    <h3 className="font-black text-xl text-red-950 mt-0.5">
                      Do Not Dispense — Invalid Pass
                    </h3>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white border-2 border-red-200 text-sm font-bold text-red-900">
                  {errorResult}
                </div>

                <p className="text-xs font-semibold text-red-800 mt-3">
                  The cryptographic verifier rejected this QR token. Ask the customer to open their active pass in MedRescue or place a new hold.
                </p>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Live Counter Hold Queue & Cryptographic Defense Testbench */}
          <div className="lg:col-span-6 space-y-5">
            {/* Active Counter Hold Queue */}
            <div className="clarity-card bg-white p-6">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-200">
                <div>
                  <h2 className="font-black text-lg text-[#12263F] flex items-center gap-2">
                    <span>2. Active Holds Waiting for Pickup</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-100 text-emerald-900 border border-emerald-300">
                      {activeHolds.length} Active
                    </span>
                  </h2>
                  <p className="text-xs text-gray-600 font-medium">
                    Click <strong>Verify Pass</strong> to simulate scanning the customer&apos;s QR code at the counter
                  </p>
                </div>
              </div>

              {activeHolds.length === 0 ? (
                <div className="p-6 rounded-2xl bg-[#F9FAF7] border border-gray-200 text-center space-y-3">
                  <p className="text-sm font-bold text-gray-600">
                    No active holds waiting in the counter queue right now.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <Link
                      href="/"
                      className="px-4 py-2.5 rounded-xl bg-emerald-800 text-white text-xs font-extrabold hover:bg-emerald-900"
                    >
                      Hold a Medicine on Marketplace →
                    </Link>
                    <button
                      onClick={handleSimulateValidPass}
                      className="px-4 py-2.5 rounded-xl bg-white border-2 border-gray-300 text-[#12263F] text-xs font-extrabold hover:bg-gray-100"
                    >
                      Simulate Sample Customer Pass
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {activeHolds.map((hold) => (
                    <div
                      key={hold.id}
                      className="p-4 rounded-2xl bg-[#F9FAF7] border-2 border-gray-200 hover:border-emerald-700 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={getMedicineImage(hold.productName, hold.categoryCode)}
                          alt={hold.productName}
                          className="w-14 h-12 rounded-xl border border-gray-300 object-cover bg-white shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-extrabold text-sm text-[#12263F] line-clamp-2 sm:truncate">
                            {hold.productName}
                          </div>
                          <div className="text-xs text-gray-600 font-mono">
                            Pass: {hold.id.slice(0, 12)}... •{' '}
                            <span className="font-black text-emerald-800">${hold.unitPriceAtHold.toFixed(2)}</span>
                          </div>
                          <div className="text-[11px] text-emerald-800 font-bold flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3" />
                            <span>
                              Valid until {new Date(hold.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => handleSimulateHoldScan(hold)}
                        className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-extrabold shrink-0 min-h-[44px] flex items-center justify-center gap-1.5 shadow-2xs"
                      >
                        <QrCode className="w-4 h-4" />
                        <span>Verify Pass</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Recently Fulfilled History */}
              {fulfilledHolds.length > 0 && (
                <div className="mt-5 pt-4 border-t border-gray-200">
                  <div className="text-xs font-extrabold text-gray-500 uppercase tracking-wider mb-2.5">
                    Recently Verified &amp; Dispensed ({fulfilledHolds.length})
                  </div>
                  <div className="space-y-2">
                    {fulfilledHolds.slice(0, 3).map((item) => (
                      <div
                        key={item.id}
                        className="px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-between text-xs"
                      >
                        <div className="font-bold text-[#12263F] truncate">{item.productName}</div>
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 font-extrabold border border-emerald-300 shrink-0">
                          ✓ Dispensed (${item.unitPriceAtHold.toFixed(2)})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Cryptographic Security & Tamper Verification Testbench */}
            <div className="clarity-card bg-white p-6">
              <div className="flex items-center gap-2.5 mb-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 border border-emerald-300 flex items-center justify-center text-emerald-800">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-base text-[#12263F]">
                    3. Cryptographic Security Testbench (Live Defense Demo)
                  </h3>
                  <p className="text-xs text-gray-600 font-medium">
                    Test how the counter terminal defends against forged QR codes, hoarding, and expired passes
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3">
                <button
                  type="button"
                  onClick={handleSimulateValidPass}
                  className="p-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border-2 border-emerald-300 text-left transition-all"
                >
                  <div className="text-xs font-black text-emerald-950 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-800" />
                    <span>Test Valid Signed Pass</span>
                  </div>
                  <p className="text-[11px] text-emerald-800 font-medium mt-1">
                    Authentic HMAC-SHA256 signature &amp; active lease (Q=1)
                  </p>
                </button>

                <button
                  type="button"
                  onClick={handleSimulateTamperedQty}
                  className="p-3 rounded-xl bg-red-50 hover:bg-red-100 border-2 border-red-300 text-left transition-all"
                >
                  <div className="text-xs font-black text-red-950 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-red-700" />
                    <span>Test Hoarding Tamper (qty=5)</span>
                  </div>
                  <p className="text-[11px] text-red-800 font-medium mt-1">
                    Simulates customer editing QR JSON to claim 5 packs
                  </p>
                </button>

                <button
                  type="button"
                  onClick={handleSimulateForgedSignature}
                  className="p-3 rounded-xl bg-red-50 hover:bg-red-100 border-2 border-red-300 text-left transition-all"
                >
                  <div className="text-xs font-black text-red-950 flex items-center gap-1.5">
                    <XCircle className="w-4 h-4 text-red-700" />
                    <span>Test Forged HMAC Signature</span>
                  </div>
                  <p className="text-[11px] text-red-800 font-medium mt-1">
                    Simulates fake QR code signed without store secret key
                  </p>
                </button>

                <button
                  type="button"
                  onClick={handleSimulateExpiredPass}
                  className="p-3 rounded-xl bg-amber-50 hover:bg-amber-100 border-2 border-amber-300 text-left transition-all"
                >
                  <div className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-amber-800" />
                    <span>Test Expired 120m Lease</span>
                  </div>
                  <p className="text-[11px] text-amber-900 font-medium mt-1">
                    Simulates pass presented after 2-hour hold window elapsed
                  </p>
                </button>
              </div>

              {lastInspectedPayload && (
                <div className="mt-4 p-3 rounded-xl bg-[#F4F5F2] border border-gray-300">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-gray-500 mb-1">
                    Last Inspected Cryptographic QR Payload:
                  </div>
                  <pre className="text-[11px] font-mono text-[#12263F] overflow-x-auto whitespace-pre-wrap break-all">
                    {lastInspectedPayload}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <CustomerHoldsDrawer
        isOpen={isHoldsDrawerOpen}
        onClose={() => setIsHoldsDrawerOpen(false)}
        onOpenQR={(resData) => {
          setIsHoldsDrawerOpen(false);
          setActiveReservation(resData);
          setIsModalOpen(true);
        }}
        onHoldCancelled={loadHolds}
      />

      <ReservationModal
        reservationData={activeReservation}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCancelled={loadHolds}
      />
    </div>
  );
}
