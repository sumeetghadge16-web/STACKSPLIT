import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Info } from 'lucide-react';

// Use a clean inline SVG marker icon so Leaflet works reliably in Vite production builds
// without broken default PNG icon paths.
const pinIcon = L.divIcon({
  className: 'stacksplit-map-pin',
  html: `
    <div style="
      width: 30px;
      height: 30px;
      border-radius: 9999px 9999px 9999px 0;
      background: #1d4ed8;
      border: 3px solid #ffffff;
      box-shadow: 0 4px 10px rgba(15, 23, 42, 0.35);
      transform: rotate(-45deg);
      display: flex;
      align-items: center;
      justify-content: center;
    ">
      <div style="width: 8px; height: 8px; background: #ffffff; border-radius: 9999px;"></div>
    </div>
  `,
  iconSize: [30, 30],
  iconAnchor: [15, 30],
  popupAnchor: [0, -30],
});

/**
 * Interactive Leaflet + OpenStreetMap Delivery Address Map (Feature 3).
 * Supports interactive click-to-pin selection in booking forms as well as
 * read-only pin preview on booking confirmation screens.
 */
export default function DeliveryMap({
  latitude = 19.0473,
  longitude = 73.0699,
  addressLabel = 'Selected delivery location',
  fallbackNotice = '',
  interactive = true,
  heightClass = 'h-64',
  onLocationChange,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [latitude, longitude],
      zoom: 14,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([latitude, longitude], {
      icon: pinIcon,
      draggable: interactive,
    }).addTo(map);

    marker.bindPopup(addressLabel);

    if (interactive) {
      map.on('click', (event) => {
        const { lat, lng } = event.latlng;
        marker.setLatLng([lat, lng]);
        onLocationChange?.(Number(lat.toFixed(6)), Number(lng.toFixed(6)));
      });

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onLocationChange?.(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
      });
    }

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    if (typeof latitude === 'number' && typeof longitude === 'number') {
      markerRef.current.setLatLng([latitude, longitude]);
      markerRef.current.setPopupContent(addressLabel || 'Delivery Pin');
      mapRef.current.setView([latitude, longitude], mapRef.current.getZoom(), {
        animate: true,
      });
    }
  }, [latitude, longitude, addressLabel]);

  return (
    <div className="space-y-2">
      <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shadow-sm">
        <div ref={containerRef} className={`w-full ${heightClass}`} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <MapPin className="w-3.5 h-3.5 text-civic-600" />
          Coordinates: {Number(latitude).toFixed(5)}, {Number(longitude).toFixed(5)}
        </span>
        {interactive && (
          <span className="text-slate-500">
            Click anywhere on the map or drag the blue pin to adjust your delivery spot.
          </span>
        )}
      </div>

      {fallbackNotice && (
        <div className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <span>{fallbackNotice}</span>
        </div>
      )}
    </div>
  );
}
