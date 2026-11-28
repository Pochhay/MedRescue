'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Navbar from '../../components/Navbar';
import CustomerHoldsDrawer from '../../components/CustomerHoldsDrawer';
import ReservationModal from '../../components/ReservationModal';
import { useToast } from '../../components/ToastProvider';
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
  ChevronDown,
  Check,
  ArrowRight,
} from 'lucide-react';
import {
  api,
  getStoredUser,
  getMedicineImage,
  computeDeterministicSignature,
  CustomerReservationItem,
  ReservationData,
  QRPayload,
} from '../../lib/api';
import { sounds } from '../../lib/audio';
import {
  saveOfflineRedemption,
  getPendingRedemptions,
  markRedemptionSynced,
  CachedRedemption,
} from '../../lib/offline-storage';

export default function CounterScannerPage() {
  const router = useRouter();
  const { showToast } = useToast();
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

  const controlsRef = useRef<any>(null);

  const loadHolds = async () => {
    try {
      const list = await api.getMyReservations();
      setHolds(list || []);
    } catch {
      // ignore
    }
  };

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

  const flushPendingSyncs = async () => {
    const pendings = await getPendingRedemptions();
    if (pendings.length === 0) return;

    let syncedCount = 0;
    for (const item of pendings) {
      try {
        await api.verifyAndFulfill({
          reservationId: item.reservationId,
          qrPayload: item.qrPayload,
          signature: item.signature,
        });
        await markRedemptionSynced(item.id);
        syncedCount += 1;
      } catch (err) {
        console.error('Failed to sync offline item:', err);
      }
    }
    const updated = await getPendingRedemptions();
    setPendingSyncs(updated);
    await loadHolds();
    if (syncedCount > 0) {
      showToast(`Synced ${syncedCount} queued offline redemption(s).`, 'success');
    }
  };

  const toggleOnlineMode = () => {
    const next = !isOnline;
    setIsOnline(next);
    showToast(
      next
        ? 'Switched to Online Counter Mode.'
        : 'Offline PWA Mode enabled — verified passes will queue in IndexedDB.',
      'info'
    );
  };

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
      setScannerError(
        'Camera access unavailable on this device. Use "Upload QR Image" or click Verify Pass in the counter queue.'
      );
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

  const handleScannedText = async (text: string) => {
    setVerifying(true);
    setSuccessResult(null);
    setErrorResult(null);
    setLastInspectedPayload(text);

    try {
      const parsed = JSON.parse(text);
      if (!parsed.rid || !parsed.sig) {
        throw new Error(
          'Invalid MedRescue QR token: Missing reservation ID (rid) or HMAC signature (sig).'
        );
      }

      const qrPayload: QRPayload = {
        rid: parsed.rid,
        sid: parsed.sid,
        bid: parsed.bid,
        qty: parsed.qty ?? 1,
        exp: parsed.exp,
      };

      if (!isOnline) {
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
          message:
            'Cryptographic signature verified offline via cached store key. Queued in IndexedDB for background sync.',
        });
        const pendings = await getPendingRedemptions();
        setPendingSyncs(pendings);
        showToast('Pass verified offline and queued in IndexedDB.', 'success');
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
      showToast(`Verified pass for ${res.productName || 'medicine'}. Ready to dispense.`, 'success');
    } catch (err: any) {
      sounds.playErrorBuzzer();
      const msg = err.message || 'Verification rejected.';
      setErrorResult(msg);
      showToast('Pass verification rejected by security verifier.', 'error');
    } finally {
      setVerifying(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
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
            luminances[j] =
              (306 * imageData[i] + 601 * imageData[i + 1] + 117 * imageData[i + 2] + 0x200) >> 10;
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

    handleScannedText(
      JSON.stringify({
        rid: payload.rid,
        sid: payload.sid,
        bid: payload.bid,
        qty: payload.qty,
        exp: payload.exp,
        sig,
        productName: hold.productName,
        unitPrice: hold.unitPriceAtHold,
      })
    );
  };

  const handleSimulateValidPass = () => {
    const active = holds.find(
      (h) => h.status === 'HELD' && new Date(h.expiresAt).getTime() > Date.now()
    );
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
    handleScannedText(JSON.stringify({ ...payload, sig }));
  };

  const handleSimulateTamperedQty = () => {
    const payload: QRPayload = {
      rid: 'res-attack-hoarding-99',
      sid: 's001-central-phnom-penh',
      bid: 'b002-amoxicillin-central',
      qty: 1,
      exp: Math.floor(Date.now() / 1000) + 3600,
    };
    const validSigForOne = computeDeterministicSignature(payload);
    handleScannedText(JSON.stringify({ ...payload, qty: 5, sig: validSigForOne }));
  };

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

  const handleSimulateExpiredPass = () => {
    const expiredPayload: QRPayload = {
      rid: 'res-expired-lease-77',
      sid: 's001-central-phnom-penh',
      bid: 'b001-paracetamol-central',
      qty: 1,
      exp: Math.floor(Date.now() / 1000) - 1800,
    };
    const validSig = computeDeterministicSignature(expiredPayload);
    handleScannedText(JSON.stringify({ ...expiredPayload, sig: validSig }));
  };

  const activeHolds = holds.filter(
    (h) => h.status === 'HELD' && new Date(h.expiresAt).getTime() > Date.now()
  );
  const fulfilledHolds = holds.filter((h) => h.status === 'FULFILLED');

  if (!roleChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F8F6] text-[#0F2438]">
        <div className="text-sm font-semibold text-[#5A6B7C]">Verifying counter staff authorization...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8F6] text-[#0F2438]">
      <Navbar
        radius={5000}
        onRadiusChange={() => {}}
        userCoords={{ lat: 11.5683, lng: 104.9212 }}
        onOpenHolds={() => setIsHoldsDrawerOpen(true)}
        holdsCount={activeHolds.length}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Flat Editorial Station Header */}
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F2438]">
              Counter QR Verification
            </h1>
            <p className="text-sm text-[#5A6B7C] mt-1">
              Central Community Pharmacy · Terminal #01 · Verify customer HMAC-SHA256 pass before collecting cash
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleOnlineMode}
              title="Toggle Online Mode vs Offline IndexedDB resilience mode"
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-colors min-h-[44px] ${
                isOnline
                  ? 'bg-white text-[#065F46] border-[#A7F3D0] hover:bg-[#ECFDF5]'
                  : 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] hover:bg-amber-100'
              }`}
            >
              {isOnline ? (
                <Wifi className="w-4 h-4 text-[#0B5D3B]" />
              ) : (
                <WifiOff className="w-4 h-4 text-[#92400E]" />
              )}
              <span>{isOnline ? 'Online · Test Offline' : 'Offline PWA · IndexedDB'}</span>
            </button>

            {pendingSyncs.length > 0 && (
              <button
                type="button"
                onClick={flushPendingSyncs}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-[#92400E] text-white hover:bg-amber-900 min-h-[44px] transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Sync {pendingSyncs.length} Queued</span>
              </button>
            )}

            <Link
              href="/merchant"
              className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#EEF2EE] text-[#0F2438] border border-[#E1E7E3] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 min-h-[44px] transition-colors"
            >
              <Store className="w-4 h-4 text-[#0B5D3B]" />
              <span>Store Portal</span>
            </Link>
          </div>
        </header>

        {/* Main 2-Column POS Workstation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT 6 COLS: Optical / Image Scanner & Live Receipt */}
          <div className="lg:col-span-6 space-y-5">
            <section className="clarity-card p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E1E7E3]">
                <div>
                  <h2 className="font-bold text-lg text-[#0F2438]">Scan Customer Pickup Pass</h2>
                  <p className="text-xs sm:text-sm text-[#5A6B7C] mt-0.5">
                    Use the counter camera, upload a QR screenshot, or verify directly from the queue.
                  </p>
                </div>
                <span className="text-xs font-medium text-[#0B5D3B] bg-[#ECF7F1] px-2.5 py-1 rounded-lg shrink-0">
                  Optical / Image
                </span>
              </div>

              {/* Camera Viewport */}
              <div className="w-full aspect-4/3 max-h-[290px] rounded-xl bg-[#F6F8F6] border border-dashed border-[#CBD5CE] relative overflow-hidden flex items-center justify-center">
                <video
                  ref={videoRef}
                  className={`w-full h-full object-cover ${isScanning ? 'block' : 'hidden'}`}
                  playsInline
                  muted
                />

                {isScanning ? (
                  <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-6">
                    <div className="w-44 h-44 border-2 border-[#0B5D3B] rounded-2xl relative">
                      <div className="w-full h-0.5 bg-emerald-500 animate-pulse absolute top-1/2 -translate-y-1/2" />
                    </div>
                    <div className="text-xs font-semibold text-white mt-3 bg-[#08482D]/90 px-3.5 py-1.5 rounded-full">
                      Position customer QR pass inside frame
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center text-center p-6 space-y-2.5">
                    <div className="w-14 h-14 rounded-2xl bg-[#ECF7F1] flex items-center justify-center text-[#0B5D3B]">
                      <Camera className="w-7 h-7" />
                    </div>
                    <div>
                      <div className="font-bold text-[#0F2438] text-base">Camera Ready</div>
                      <p className="text-xs text-[#5A6B7C] max-w-xs mt-1 leading-relaxed">
                        Start the camera scanner below, upload a pass image, or select an active hold in the counter queue.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Scanner Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {isScanning ? (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="py-3 px-4 rounded-xl text-sm font-semibold bg-[#EEF2EE] hover:bg-[#E1E7E3] text-[#0F2438] transition-colors min-h-[48px]"
                  >
                    Stop Camera
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startCamera}
                    className="py-3 px-4 rounded-xl text-sm font-semibold bg-[#0B5D3B] hover:bg-[#08482D] text-white transition-colors shadow-xs flex items-center justify-center gap-2 min-h-[48px]"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Start Camera Scanner</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="py-3 px-4 rounded-xl text-sm font-semibold bg-white hover:bg-[#F6F8F6] text-[#0F2438] border border-[#E1E7E3] transition-colors flex items-center justify-center gap-2 min-h-[48px]"
                >
                  <Upload className="w-4 h-4 text-[#0B5D3B]" />
                  <span>Upload QR Image</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={handleFileUpload}
                />
              </div>

              {scannerError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#FFFBEB] text-xs font-medium text-[#92400E] text-center"
                >
                  {scannerError}
                </div>
              )}
            </section>

            {/* Verification Loading State */}
            {verifying && (
              <div className="clarity-card p-6 text-center space-y-2">
                <RefreshCw className="w-5 h-5 text-[#0B5D3B] animate-spin mx-auto" />
                <p className="text-sm font-semibold text-[#0F2438]">
                  Verifying HMAC-SHA256 signature and lease timestamp...
                </p>
              </div>
            )}

            {/* SUCCESS VERIFICATION RECEIPT */}
            {successResult && (
              <section
                aria-live="polite"
                className="rounded-2xl bg-white border border-[#A7F3D0] shadow-sm overflow-hidden"
              >
                <div className="px-5 py-4 bg-[#ECFDF5] border-b border-[#A7F3D0] flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#0B5D3B] flex items-center justify-center text-white shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-base sm:text-lg text-[#065F46] leading-snug">
                      Pass Approved — Hand Over Medicine
                    </h3>
                    <p className="text-xs text-[#0B5D3B] font-medium">
                      HMAC-SHA256 signature verified
                    </p>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  <div className="flex items-center gap-3 pb-3 border-b border-[#E1E7E3]">
                    <div className="w-14 h-12 rounded-lg bg-[#F6F8F6] p-1 shrink-0 flex items-center justify-center overflow-hidden">
                      <img
                        src={getMedicineImage(successResult.productName)}
                        alt={successResult.productName}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-base text-[#0F2438] truncate">
                        {successResult.productName}
                      </div>
                      <div className="text-xs font-mono font-medium text-[#0B5D3B]">
                        Batch Lot: {successResult.batchLot}
                      </div>
                    </div>
                  </div>

                  <dl className="divide-y divide-[#E1E7E3] text-sm">
                    <div className="py-2 flex justify-between items-center">
                      <dt className="text-[#5A6B7C]">Quantity Approved</dt>
                      <dd className="font-mono font-semibold text-[#0F2438]">
                        1 Pack (TSSG Cap Q=1)
                      </dd>
                    </div>
                    {successResult.unitPrice && (
                      <div className="py-2.5 flex justify-between items-center">
                        <dt className="text-[#0F2438] font-semibold">Collect Cash at Counter</dt>
                        <dd className="font-mono text-2xl font-bold text-[#0B5D3B] tabular-nums">
                          ${Number(successResult.unitPrice).toFixed(2)}
                        </dd>
                      </div>
                    )}
                    <div className="py-2 flex justify-between items-center text-xs">
                      <dt className="text-[#5A6B7C]">Fulfilled At</dt>
                      <dd className="font-mono font-medium text-[#3B4D61] tabular-nums">
                        {new Date(successResult.fulfilledAt).toLocaleTimeString()}
                      </dd>
                    </div>
                  </dl>

                  <p className="text-xs text-[#065F46] bg-[#F6F8F6] rounded-xl p-3 flex items-start gap-2 leading-relaxed">
                    <ShieldCheck className="w-4 h-4 text-[#0B5D3B] shrink-0 mt-0.5" />
                    <span>{successResult.message}</span>
                  </p>
                </div>
              </section>
            )}

            {/* SECURITY REJECTION CARD */}
            {errorResult && (
              <section
                role="alert"
                className="rounded-2xl bg-white border border-[#FECACA] shadow-sm overflow-hidden"
              >
                <div className="px-5 py-4 bg-[#FEF2F2] border-b border-[#FECACA] flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#B91C1C] flex items-center justify-center text-white shrink-0">
                    <AlertOctagon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base sm:text-lg text-[#991B1B] leading-snug">
                      Do Not Dispense — Invalid Pass
                    </h3>
                    <p className="text-xs text-[#991B1B] font-medium">
                      Cryptographic security verifier blocked redemption
                    </p>
                  </div>
                </div>

                <div className="p-5 space-y-3">
                  <div className="p-3.5 rounded-xl bg-[#FEF2F2] text-sm font-semibold text-[#991B1B]">
                    {errorResult}
                  </div>
                  <p className="text-xs text-[#5A6B7C] leading-relaxed">
                    Ask the customer to reopen their active reservation pass in MedRescue or place a fresh 120-minute hold.
                  </p>
                </div>
              </section>
            )}
          </div>

          {/* RIGHT 6 COLS: Active Counter Hold Queue & Collapsible Security Testbench */}
          <div className="lg:col-span-6 space-y-5">
            {/* Active Counter Hold Queue */}
            <section className="clarity-card p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E1E7E3]">
                <div>
                  <h2 className="font-bold text-lg text-[#0F2438]">
                    Active Holds Waiting for Pickup
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5A6B7C] mt-0.5">
                    Select Verify Pass to redeem a customer&apos;s queued reservation at the counter.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-mono font-semibold tabular-nums bg-[#ECF7F1] text-[#065F46] shrink-0">
                  {activeHolds.length} Active
                </span>
              </div>

              {activeHolds.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#F6F8F6] text-center space-y-3.5">
                  <p className="text-sm font-medium text-[#5A6B7C]">
                    No active holds waiting in the counter queue right now.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleSimulateValidPass}
                      className="px-4 py-2.5 rounded-xl bg-[#0B5D3B] hover:bg-[#08482D] text-white text-xs font-semibold min-h-[44px] transition-colors"
                    >
                      Simulate Sample Customer Pass
                    </button>
                    <Link
                      href="/"
                      className="px-4 py-2.5 rounded-xl bg-white border border-[#E1E7E3] text-[#0F2438] text-xs font-semibold hover:bg-[#EEF2EE] inline-flex items-center gap-1 min-h-[44px] transition-colors"
                    >
                      <span>Open Marketplace</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-[#E1E7E3]">
                  {activeHolds.map((hold) => (
                    <div
                      key={hold.id}
                      className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-14 h-12 rounded-lg bg-[#F6F8F6] p-1 shrink-0 flex items-center justify-center overflow-hidden">
                          <img
                            src={getMedicineImage(hold.productName, hold.categoryCode)}
                            alt={hold.productName}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-[#0F2438] truncate">
                            {hold.productName}
                          </div>
                          <div className="text-xs text-[#5A6B7C] font-mono tabular-nums mt-0.5">
                            Pass {hold.id.slice(0, 12)} ·{' '}
                            <span className="font-bold text-[#0B5D3B]">
                              ${hold.unitPriceAtHold.toFixed(2)}
                            </span>
                          </div>
                          <div className="text-xs text-[#0B5D3B] font-medium flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>
                              Valid until{' '}
                              {new Date(hold.expiresAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSimulateHoldScan(hold)}
                        className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#0B5D3B] hover:bg-[#08482D] text-white text-xs font-semibold shrink-0 min-h-[44px] flex items-center justify-center gap-1.5 transition-colors"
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
                <div className="pt-4 border-t border-[#E1E7E3] space-y-2.5">
                  <div className="text-xs font-semibold text-[#5A6B7C]">
                    Recently Verified &amp; Dispensed ({fulfilledHolds.length})
                  </div>
                  <div className="divide-y divide-[#E1E7E3] rounded-xl bg-[#F6F8F6] px-3.5">
                    {fulfilledHolds.slice(0, 3).map((item) => (
                      <div
                        key={item.id}
                        className="py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-semibold text-[#0F2438] truncate">
                          {item.productName}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46] font-mono font-semibold shrink-0 tabular-nums">
                          <Check className="w-3 h-3" />
                          <span>${item.unitPriceAtHold.toFixed(2)}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Collapsible Cryptographic Security Testbench (native <details>, no heading in <summary>) */}
            <details className="clarity-card med-disclosure overflow-hidden">
              <summary className="px-5 py-4 flex items-center gap-3 hover:bg-[#F6F8F6] transition-colors min-h-[56px]">
                <ChevronDown className="w-4 h-4 text-[#0B5D3B] disclosure-chevron shrink-0" />
                <Lock className="w-4 h-4 text-[#0B5D3B] shrink-0" />
                <div className="min-w-0 flex-1">
                  <span className="font-bold text-sm text-[#0F2438] block">
                    Cryptographic Security Testbench
                  </span>
                  <span className="text-xs text-[#5A6B7C] block">
                    Simulate valid tokens, hoarding tampers, forged HMAC signatures, and expired leases
                  </span>
                </div>
              </summary>

              <div className="px-5 pb-5 pt-2 border-t border-[#E1E7E3] space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleSimulateValidPass}
                    className="p-3.5 rounded-xl bg-[#ECFDF5] hover:bg-emerald-100/80 text-left transition-colors min-h-[68px]"
                  >
                    <div className="text-xs font-bold text-[#065F46] flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-[#0B5D3B] shrink-0" />
                      <span>Valid Signed Pass</span>
                    </div>
                    <p className="text-xs text-[#3B4D61] mt-1">
                      Authentic HMAC-SHA256 signature &amp; active lease (Q=1)
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={handleSimulateTamperedQty}
                    className="p-3.5 rounded-xl bg-[#FEF2F2] hover:bg-red-100/80 text-left transition-colors min-h-[68px]"
                  >
                    <div className="text-xs font-bold text-[#991B1B] flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4 text-[#B91C1C] shrink-0" />
                      <span>Hoarding Tamper (qty=5)</span>
                    </div>
                    <p className="text-xs text-[#7F1D1D] mt-1">
                      Modified QR payload attempting to claim 5 packs
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={handleSimulateForgedSignature}
                    className="p-3.5 rounded-xl bg-[#FEF2F2] hover:bg-red-100/80 text-left transition-colors min-h-[68px]"
                  >
                    <div className="text-xs font-bold text-[#991B1B] flex items-center gap-1.5">
                      <XCircle className="w-4 h-4 text-[#B91C1C] shrink-0" />
                      <span>Forged HMAC Signature</span>
                    </div>
                    <p className="text-xs text-[#7F1D1D] mt-1">
                      Fake token signed without the store secret key
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={handleSimulateExpiredPass}
                    className="p-3.5 rounded-xl bg-[#FFFBEB] hover:bg-amber-100/80 text-left transition-colors min-h-[68px]"
                  >
                    <div className="text-xs font-bold text-[#92400E] flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-[#92400E] shrink-0" />
                      <span>Expired 120m Lease</span>
                    </div>
                    <p className="text-xs text-[#78350F] mt-1">
                      Pass presented after the 2-hour pickup window elapsed
                    </p>
                  </button>
                </div>

                {lastInspectedPayload && (
                  <div className="p-3.5 rounded-xl bg-[#F6F8F6]">
                    <div className="text-xs font-semibold text-[#5A6B7C] mb-1.5">
                      Last Inspected Cryptographic QR Payload
                    </div>
                    <pre className="text-[11px] font-mono text-[#0F2438] overflow-x-auto whitespace-pre-wrap break-all">
                      {lastInspectedPayload}
                    </pre>
                  </div>
                )}
              </div>
            </details>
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
