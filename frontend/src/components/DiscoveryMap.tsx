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
        color: '#0D5C3A',
        fillColor: '#0D5C3A',
        fillOpacity: 0.08,
        weight: 2,
        dashArray: '6, 8',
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

        // Popup content with clean Clarity Care styling
        const savings = (deal.baseRetailPrice - deal.currentDiscountPrice).toFixed(2);
        const popupContent = document.createElement('div');
        popupContent.className = 'text-[#12263F] p-1 min-w-[210px]';
        popupContent.innerHTML = `
          <div class="text-[11px] font-black text-emerald-800 uppercase tracking-wide mb-1">${deal.store.name}</div>
          <div class="font-extrabold text-sm text-[#12263F] mb-1 leading-tight">${deal.productName}</div>
          <div class="flex items-baseline gap-2 mb-2">
            <span class="text-emerald-800 font-mono font-black text-base">$${deal.currentDiscountPrice.toFixed(2)}</span>
            <span class="line-through text-gray-400 text-xs">$${deal.baseRetailPrice.toFixed(2)}</span>
            <span class="text-xs font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">Save $${savings}</span>
          </div>
          <div class="text-[11px] font-semibold text-gray-500 mb-2">
            ${deal.availableStock} packs in stock
          </div>
          <button 
            id="popup-btn-${deal.batchId}" 
            class="w-full py-2.5 px-3 rounded-xl text-xs font-extrabold bg-[#0D5C3A] hover:bg-[#065F46] text-white transition-colors shadow-xs min-h-[44px]"
          >
            Hold for Pickup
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
    <div className="relative w-full h-full min-h-[400px] lg:min-h-full rounded-2xl overflow-hidden border-2 border-gray-300 shadow-sm bg-gray-50">
      <div ref={mapContainerRef} className="w-full h-full" />

      {/* Recenter & Map Overlay Controls */}
      <div className="absolute bottom-4 right-4 z-20 flex flex-col gap-2">
        <button
          onClick={handleRecenter}
          title="Recenter on my location"
          className="p-3 rounded-xl bg-white hover:bg-gray-50 text-gray-700 border-2 border-gray-300 shadow-md transition-all active:scale-95"
        >
          <Locate className="w-5 h-5 text-emerald-800" />
        </button>
      </div>

      {/* Map Legend Pill */}
      <div className="absolute top-4 left-4 z-20 pointer-events-none">
        <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/95 border-2 border-gray-300 backdrop-blur-md text-xs font-bold text-[#12263F] shadow-sm pointer-events-auto">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-800" />
            <span>You</span>
          </span>
          <span className="text-gray-300">•</span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
            <span>{deals.length} Medicines</span>
          </span>
        </div>
      </div>
    </div>
  );
}
