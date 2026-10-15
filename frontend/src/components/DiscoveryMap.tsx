'use client';

import React, { useEffect, useRef } from 'react';
import { ListingDealItem } from '../lib/api';
import { Locate } from 'lucide-react';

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

  // Initialize Leaflet map instance with CartoDB Positron Light Tiles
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

      // CartoDB Positron - Clean Light OpenStreetMap tiles
      L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
        subdomains: 'abcd',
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
        .bindPopup('<div class="text-xs font-semibold text-gray-900 py-1">Your Location (Phnom Penh)</div>');

      // Search Radius circle
      const circle = L.circle([userCoords.lat, userCoords.lng], {
        radius: radiusMeters,
        color: '#0284C7',
        fillColor: '#0284C7',
        fillOpacity: 0.06,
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

        // Custom HTML Price Tag Marker (Zero Emojis, clean light pill)
        const priceText = `$${deal.currentDiscountPrice.toFixed(2)}`;
        const markerHtml = `
          <div class="price-pill-marker" data-batch-id="${deal.batchId}">
            <span>${priceText}</span>
          </div>
        `;

        const customIcon = L.divIcon({
          className: 'medrescue-price-marker',
          html: markerHtml,
          iconSize: [56, 24],
          iconAnchor: [28, 12],
        });

        const marker = L.marker([latitude, longitude], { icon: customIcon });

        // Popup content with clean light styling (Zero Emojis)
        const popupContent = document.createElement('div');
        popupContent.className = 'text-gray-900 p-1 min-w-[210px]';
        popupContent.innerHTML = `
          <div class="text-[11px] font-bold text-sky-700 uppercase tracking-wider mb-1">${deal.store.name}</div>
          <div class="font-bold text-sm text-gray-900 mb-1 leading-tight">${deal.productName}</div>
          <div class="text-xs text-gray-600 mb-2">
            <span class="text-gray-900 font-mono font-bold">$${deal.currentDiscountPrice.toFixed(2)}</span>
            <span class="line-through text-gray-400 text-[11px] ml-1.5">$${deal.baseRetailPrice.toFixed(2)}</span>
            <span class="text-sky-700 text-[11px] ml-1 font-semibold">(-${Math.round(deal.discountRate * 100)}%)</span>
          </div>
          <div class="flex items-center justify-between text-[11px] text-gray-500 mb-3 pt-1 border-t border-gray-100">
            <span>${deal.daysToExpiry}d remaining</span>
            <span>${deal.availableStock} in stock</span>
          </div>
          <button 
            id="popup-btn-${deal.batchId}" 
            class="w-full py-2 px-3 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white transition-colors shadow-xs"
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
    <div className="relative w-full h-full min-h-[400px] lg:min-h-full rounded-xl overflow-hidden border border-gray-200 shadow-xs bg-gray-50">
      <div ref={mapContainerRef} className="w-full h-full" />

      {/* Recenter & Map Overlay Controls */}
      <div className="absolute bottom-4 right-4 z-20 flex flex-col gap-2">
        <button
          onClick={handleRecenter}
          title="Recenter on my location"
          className="p-2.5 rounded-lg bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 shadow-md transition-all active:scale-95"
        >
          <Locate className="w-4 h-4 text-sky-600" />
        </button>
      </div>

      {/* Map Legend Pill */}
      <div className="absolute top-4 left-4 z-20 pointer-events-none">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/95 border border-gray-200 backdrop-blur-md text-xs text-gray-700 shadow-xs pointer-events-auto">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-sky-600" />
            <span>You</span>
          </span>
          <span className="text-gray-300">•</span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>{deals.length} Active Deals</span>
          </span>
        </div>
      </div>
    </div>
  );
}
