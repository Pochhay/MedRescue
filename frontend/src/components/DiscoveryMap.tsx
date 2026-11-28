'use client';

import React, { useEffect, useRef } from 'react';
import { ListingDealItem, getDefaultBrandName } from '../lib/api';
import { Locate } from 'lucide-react';

interface DiscoveryMapProps {
  deals: ListingDealItem[];
  userCoords: { lat: number; lng: number };
  radiusMeters?: number;
  onSelectDeal: (deal: ListingDealItem) => void;
  onReserveDeal: (batchId: string) => void;
}

export default function DiscoveryMap({
  deals,
  userCoords,
  radiusMeters,
  onSelectDeal,
  onReserveDeal,
}: DiscoveryMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersLayerRef = useRef<any>(null);
  const circleLayerRef = useRef<any>(null);

  const onSelectDealRef = useRef(onSelectDeal);
  const onReserveDealRef = useRef(onReserveDeal);

  useEffect(() => {
    onSelectDealRef.current = onSelectDeal;
    onReserveDealRef.current = onReserveDeal;
  });

  // Initialize Leaflet map instance
  useEffect(() => {
    let isMounted = true;

    async function initMap() {
      if (!mapContainerRef.current || mapInstanceRef.current) return;

      const L = (await import('leaflet')).default;

      if (!isMounted || !mapContainerRef.current) return;

      const targetStore = deals.length === 1 ? deals[0].store : null;
      const initialCenter: [number, number] = targetStore
        ? [targetStore.latitude, targetStore.longitude]
        : [userCoords.lat, userCoords.lng];

      // Create map
      const map = L.map(mapContainerRef.current, {
        center: initialCenter,
        zoom: targetStore ? 15 : 13,
        zoomControl: false,
      });

      // Add zoom control top-right
      L.control.zoom({ position: 'topright' }).addTo(map);

      // Standard OpenStreetMap tiles - 100% Open-Source & No API key needed
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      // User location pulsating marker
      const userIcon = L.divIcon({
        className: 'user-marker-wrapper',
        html: '<div class="user-location-marker"></div>',
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      });

      L.marker([userCoords.lat, userCoords.lng], { icon: userIcon })
        .addTo(map)
        .bindPopup('<div class="text-xs font-semibold text-gray-900 py-1">Your Location</div>');

      // Optional radius circle (single-deal route line is managed inside markersLayer by updateMarkers)
      if (!targetStore && radiusMeters && radiusMeters > 0) {
        const circle = L.circle([userCoords.lat, userCoords.lng], {
          radius: radiusMeters,
          color: '#0D5C3A',
          fillColor: '#0D5C3A',
          fillOpacity: 0.08,
          weight: 2,
          dashArray: '6, 8',
        }).addTo(map);
        circleLayerRef.current = circle;
      }

      // Group for deal markers
      const markersLayer = L.layerGroup().addTo(map);
      markersLayerRef.current = markersLayer;
      mapInstanceRef.current = map;

      updateMarkers();

      // Ensure tiles render properly when container resizes or opens inside modal
      setTimeout(() => {
        map.invalidateSize();
      }, 150);
    }

    initMap();

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && mapContainerRef.current) {
      resizeObserver = new ResizeObserver(() => {
        if (mapInstanceRef.current) {
          mapInstanceRef.current.invalidateSize();
        }
      });
      resizeObserver.observe(mapContainerRef.current);
    }

    return () => {
      isMounted = false;
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Update circle radius when radius changes
  useEffect(() => {
    if (circleLayerRef.current && radiusMeters) {
      circleLayerRef.current.setRadius(radiusMeters);
      circleLayerRef.current.setLatLng([userCoords.lat, userCoords.lng]);
    }
  }, [radiusMeters, userCoords]);

  // Update Deal Markers when deals change
  async function updateMarkers() {
    if (!mapInstanceRef.current || !markersLayerRef.current) return;
    const L = (await import('leaflet')).default;

    markersLayerRef.current.clearLayers();

    if (deals.length === 1 && deals[0].store?.latitude && deals[0].store?.longitude) {
      const target = deals[0].store;
      mapInstanceRef.current.setView([target.latitude, target.longitude], 15, { animate: false });
      L.polyline(
        [
          [userCoords.lat, userCoords.lng],
          [target.latitude, target.longitude],
        ],
        {
          color: '#0D5C3A',
          weight: 2.5,
          dashArray: '6, 8',
          opacity: 0.75,
        }
      ).addTo(markersLayerRef.current);
      setTimeout(() => {
        if (mapInstanceRef.current) {
          mapInstanceRef.current.invalidateSize();
        }
      }, 100);
    }

    deals.forEach((deal) => {
      const { latitude, longitude } = deal.store;
      if (!latitude || !longitude) return;

      // Custom HTML Price Tag Marker (strictly sanitized numeric price & escaped attribute)
      const priceText = `$${Number(deal.currentDiscountPrice || 0).toFixed(2)}`;
      const safeBatchId = String(deal.batchId || '').replace(/[^a-zA-Z0-9_-]/g, '');
      const markerHtml = `
        <div class="price-pill-marker" data-batch-id="${safeBatchId}">
          <span>${priceText}</span>
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'medrescue-price-marker',
        html: markerHtml,
        iconSize: [64, 44],
        iconAnchor: [32, 22],
      });

      const marker = L.marker([latitude, longitude], { icon: customIcon });

      // Build popup DOM nodes safely with textContent to prevent Stored/DOM XSS
      const savings = Math.max(0, deal.baseRetailPrice - deal.currentDiscountPrice).toFixed(2);
      const isUnavailable = deal.availableStock === 0 || deal.daysToExpiry <= 0;
      const buttonText = deal.daysToExpiry <= 0 ? 'Expired' : deal.availableStock === 0 ? 'Out of Stock' : 'Hold for Pickup';
      const buttonClasses = isUnavailable
        ? 'w-full py-2.5 px-3 rounded-xl text-xs font-extrabold bg-gray-200 text-gray-500 cursor-not-allowed min-h-[44px]'
        : 'w-full py-2.5 px-3 rounded-xl text-xs font-extrabold bg-[#0D5C3A] hover:bg-[#065F46] text-white transition-colors shadow-xs min-h-[44px]';

      const brand = deal.brandName || getDefaultBrandName(deal.productName);
      const popupContent = document.createElement('div');
      popupContent.className = 'text-[#12263F] p-1 min-w-[210px]';

      const storeEl = document.createElement('div');
      storeEl.className = 'text-[11px] font-black text-emerald-800 uppercase tracking-wide mb-0.5';
      storeEl.textContent = deal.store.name;

      const brandEl = document.createElement('div');
      brandEl.className = 'text-[10px] font-extrabold text-gray-600 mb-0.5';
      brandEl.textContent = `Brand: ${brand}`;

      const nameEl = document.createElement('div');
      nameEl.className = 'font-extrabold text-sm text-[#12263F] mb-1 leading-tight';
      nameEl.textContent = deal.productName;

      const priceRow = document.createElement('div');
      priceRow.className = 'flex items-baseline gap-2 mb-2';

      const discPriceEl = document.createElement('span');
      discPriceEl.className = 'text-emerald-800 font-mono font-black text-base';
      discPriceEl.textContent = `$${deal.currentDiscountPrice.toFixed(2)}`;

      const basePriceEl = document.createElement('span');
      basePriceEl.className = 'line-through text-gray-400 text-xs';
      basePriceEl.textContent = `$${deal.baseRetailPrice.toFixed(2)}`;

      const savingsEl = document.createElement('span');
      savingsEl.className = 'text-xs font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded';
      savingsEl.textContent = `Save $${savings}`;

      priceRow.append(discPriceEl, basePriceEl, savingsEl);

      const stockEl = document.createElement('div');
      stockEl.className = 'text-[11px] font-semibold text-gray-500 mb-2';
      stockEl.textContent = `${deal.availableStock} packs in stock`;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = `popup-btn-${safeBatchId}`;
      btn.className = buttonClasses;
      btn.disabled = isUnavailable;
      btn.textContent = buttonText;

      popupContent.append(storeEl, brandEl, nameEl, priceRow, stockEl, btn);

      L.DomEvent.disableClickPropagation(popupContent);
      if (!isUnavailable) {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          onReserveDealRef.current(deal.batchId);
        });
      }

      marker.bindPopup(popupContent);

      marker.on('popupopen', () => {
        onSelectDealRef.current(deal);
      });

      marker.on('click', () => {
        onSelectDealRef.current(deal);
      });

      markersLayerRef.current.addLayer(marker);
      if (deals.length === 1) {
        setTimeout(() => {
          marker.openPopup();
        }, 200);
      }
    });
  }

  useEffect(() => {
    updateMarkers();
  }, [deals]);

  // Recenter map handler
  const handleRecenter = () => {
    if (mapInstanceRef.current) {
      const target = deals.length === 1 ? deals[0].store : null;
      mapInstanceRef.current.flyTo(
        target ? [target.latitude, target.longitude] : [userCoords.lat, userCoords.lng],
        target ? 15 : 14,
        { duration: 1.0 }
      );
    }
  };

  return (
    <div className="relative w-full h-full min-h-[280px] sm:min-h-[340px] rounded-2xl overflow-hidden border border-[#E1E7E3] shadow-2xs bg-[#EEF2EE]">
      <div ref={mapContainerRef} className="w-full h-full" />

      {/* Recenter Control — Offset above Leaflet attribution */}
      <div className="absolute bottom-8 right-3 z-20 flex flex-col gap-2">
        <button
          type="button"
          onClick={handleRecenter}
          title="Recenter map"
          aria-label="Recenter map"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2.5 rounded-xl bg-white hover:bg-[#F6F8F6] text-[#0F2438] border border-[#CBD5CE] shadow-md transition-all active:scale-95"
        >
          <Locate className="w-5 h-5 text-[#0B5D3B]" />
        </button>
      </div>

      {/* Map Legend Pill — Anchored bottom-left cleanly above Leaflet attribution */}
      <div className="absolute bottom-8 left-3 z-20 pointer-events-none max-w-[calc(100%-80px)]">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/95 border border-[#CBD5CE] backdrop-blur-xs text-[11px] font-semibold text-[#0F2438] shadow-sm pointer-events-auto truncate">
          <span className="flex items-center gap-1.5 shrink-0">
            <span className="w-2 h-2 rounded-full bg-[#0B5D3B]" />
            <span>You</span>
          </span>
          <span className="text-[#CBD5CE]" aria-hidden="true">·</span>
          <span className="flex items-center gap-1.5 min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
            <span className="truncate">{deals.length === 1 ? deals[0].store.name : `${deals.length} Medicines`}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
