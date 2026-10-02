'use client';

import React, { useEffect, useRef } from 'react';
import { ListingDealItem } from '../lib/api';
import { Compass, Locate } from 'lucide-react';

interface DiscoveryMapProps {
  deals: ListingDealItem[];
  userCoords: { lat: number; lng: number };
  radiusMeters: number;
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

  // Initialize Leaflet map instance
  useEffect(() => {
    let isMounted = true;

    async function initMap() {
      if (!mapContainerRef.current || mapInstanceRef.current) return;

      const L = (await import('leaflet')).default;

      if (!isMounted || !mapContainerRef.current) return;

      // Create map
      const map = L.map(mapContainerRef.current, {
        center: [userCoords.lat, userCoords.lng],
        zoom: 13,
        zoomControl: false,
      });

      // Add zoom control top-right
      L.control.zoom({ position: 'topright' }).addTo(map);

      // CartoDB Dark Matter / OpenStreetMap dark tiles
      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 19,
      }).addTo(map);

      // User location pulsating marker
      const userIcon = L.divIcon({
        className: 'user-marker-wrapper',
        html: '<div class="user-location-marker"></div>',
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });

      L.marker([userCoords.lat, userCoords.lng], { icon: userIcon })
        .addTo(map)
        .bindPopup('<div class="text-xs font-bold text-slate-900 py-1">📍 Your Location (Phnom Penh)</div>');

      // Search Radius circle
      const circle = L.circle([userCoords.lat, userCoords.lng], {
        radius: radiusMeters,
        color: '#0ea5e9',
        fillColor: '#0ea5e9',
        fillOpacity: 0.08,
        weight: 1.5,
        dashArray: '4, 8',
      }).addTo(map);

      circleLayerRef.current = circle;

      // Group for deal markers
      const markersLayer = L.layerGroup().addTo(map);
      markersLayerRef.current = markersLayer;
      mapInstanceRef.current = map;
    }

    initMap();

    return () => {
      isMounted = false;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Update circle radius when radius changes
  useEffect(() => {
    if (circleLayerRef.current) {
      circleLayerRef.current.setRadius(radiusMeters);
      circleLayerRef.current.setLatLng([userCoords.lat, userCoords.lng]);
    }
  }, [radiusMeters, userCoords]);

  // Update Deal Markers when deals change
  useEffect(() => {
    async function updateMarkers() {
      if (!mapInstanceRef.current || !markersLayerRef.current) return;
      const L = (await import('leaflet')).default;

      markersLayerRef.current.clearLayers();

      deals.forEach((deal) => {
        const { latitude, longitude } = deal.store;
        if (!latitude || !longitude) return;

        // Custom HTML Price Tag Marker
        const priceText = `$${deal.currentDiscountPrice.toFixed(2)}`;
        const markerHtml = `
          <div class="price-pill-marker" data-batch-id="${deal.batchId}">
            <span>🏷️</span>
            <span>${priceText}</span>
          </div>
        `;

        const customIcon = L.divIcon({
          className: 'medrescue-price-marker',
          html: markerHtml,
          iconSize: [60, 24],
          iconAnchor: [30, 12],
        });

        const marker = L.marker([latitude, longitude], { icon: customIcon });

        // Popup content with rich styling
        const popupContent = document.createElement('div');
        popupContent.className = 'text-slate-100 p-1 min-w-[200px]';
        popupContent.innerHTML = `
          <div class="text-[11px] font-bold text-cyan-400 uppercase tracking-wider mb-1">${deal.store.name}</div>
          <div class="font-bold text-sm text-slate-100 mb-1 leading-tight">${deal.productName}</div>
          <div class="text-xs text-slate-300 mb-2">
            <span class="text-emerald-400 font-mono font-bold">$${deal.currentDiscountPrice.toFixed(2)}</span>
            <span class="line-through text-slate-500 text-[11px] ml-1.5">$${deal.baseRetailPrice.toFixed(2)}</span>
            <span class="text-cyan-300 text-[10px] ml-1 font-semibold">(-${Math.round(deal.discountRate * 100)}%)</span>
          </div>
          <div class="flex items-center justify-between text-[11px] text-slate-400 mb-3">
            <span>⏱️ ${deal.daysToExpiry}d remaining</span>
            <span>📦 ${deal.availableStock} in stock</span>
          </div>
          <button 
            id="popup-btn-${deal.batchId}" 
            class="w-full py-1.5 px-3 rounded-lg text-xs font-bold bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors shadow-sm"
          >
            Hold 120m ($${deal.currentDiscountPrice.toFixed(2)})
          </button>
        `;

        marker.bindPopup(popupContent);

        marker.on('popupopen', () => {
          onSelectDeal(deal);
          const btn = document.getElementById(`popup-btn-${deal.batchId}`);
          if (btn) {
            btn.onclick = (e) => {
              e.preventDefault();
              onReserveDeal(deal.batchId);
            };
          }
        });

        marker.on('click', () => {
          onSelectDeal(deal);
        });

        markersLayerRef.current.addLayer(marker);
      });
    }

    updateMarkers();
  }, [deals, onSelectDeal, onReserveDeal]);

  // Recenter map handler
  const handleRecenter = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([userCoords.lat, userCoords.lng], 14, {
        duration: 1.2,
      });
    }
  };

  return (
    <div className="relative w-full h-full min-h-[400px] lg:min-h-full rounded-2xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-950">
      <div ref={mapContainerRef} className="w-full h-full" />

      {/* Recenter & Map Overlay Controls */}
      <div className="absolute bottom-4 right-4 z-20 flex flex-col gap-2">
        <button
          onClick={handleRecenter}
          title="Recenter on my location"
          className="p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-cyan-400 border border-slate-700/80 shadow-lg backdrop-blur-md transition-all active:scale-95"
        >
          <Locate className="w-5 h-5" />
        </button>
      </div>

      {/* Map Legend Pill */}
      <div className="absolute top-4 left-4 z-20 pointer-events-none">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/80 border border-slate-800/80 backdrop-blur-md text-[11px] text-slate-300 shadow-lg pointer-events-auto">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
            <span>You</span>
          </span>
          <span className="text-slate-600">•</span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-cyan-400" />
            <span>{deals.length} Active Deals</span>
          </span>
        </div>
      </div>
    </div>
  );
}
