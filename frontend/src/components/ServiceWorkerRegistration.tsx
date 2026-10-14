'use client';

import { useEffect } from 'react';
import { getPendingRedemptions, markRedemptionSynced } from '../lib/offline-storage';
import { api, getStoredToken } from '../lib/api';

export default function ServiceWorkerRegistration() {
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    // Register Service Worker
    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        console.log('[PWA] Service Worker registered successfully with scope:', registration.scope);

        // Register Background Sync if supported
        if ('SyncManager' in window && 'sync' in registration) {
          window.addEventListener('online', () => {
            (registration as any).sync
              .register('sync-redemptions')
              .catch((err: any) => console.warn('[PWA] Background Sync registration failed:', err));
          });
        }
      })
      .catch((err) => {
        console.warn('[PWA] Service Worker registration failed:', err);
      });

    // Handle offline sync trigger from SW or online event
    const handleReplaySync = async () => {
      const pendings = await getPendingRedemptions();
      if (pendings.length === 0) return;

      console.log(`[PWA Sync] Replaying ${pendings.length} offline queued redemption(s)...`);

      // Ensure staff authentication
      if (!getStoredToken()) {
        try {
          await api.login('staff.store1@medrescue.app', 'Password@123456');
        } catch {
          // Retry later
          return;
        }
      }

      for (const item of pendings) {
        try {
          await api.verifyAndFulfill({
            reservationId: item.reservationId,
            qrPayload: item.qrPayload,
            signature: item.signature,
          });
          await markRedemptionSynced(item.id);
          console.log(`[PWA Sync] Successfully synced redemption ${item.reservationId}`);
        } catch (err) {
          console.error(`[PWA Sync] Failed to sync ${item.reservationId}:`, err);
        }
      }
    };

    // Listen for SW message broadcast
    const onMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'TRIGGER_OFFLINE_SYNC') {
        handleReplaySync();
      }
    };

    window.addEventListener('online', handleReplaySync);
    navigator.serviceWorker.addEventListener('message', onMessage);

    return () => {
      window.removeEventListener('online', handleReplaySync);
      navigator.serviceWorker.removeEventListener('message', onMessage);
    };
  }, []);

  return null;
}
