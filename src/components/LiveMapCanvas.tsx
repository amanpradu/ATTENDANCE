import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Employee, GpsTrackPoint } from '../types/ops';
import { getCityDefaultCoords } from '../utils/geo';

interface LiveMapCanvasProps {
  employees: Employee[];
  selectedEmp: Employee | null;
  onSelectEmp?: (id: string) => void;
  showRoutes?: boolean;
  heightClass?: string;
  playbackPoint?: GpsTrackPoint | null;
  pickGeofenceMode?: boolean;
  onMapClick?: (lat: number, lng: number) => void;
  interactive?: boolean;
}

function getEmpLatLng(emp: Employee): [number, number] {
  if (typeof emp.lat === 'number' && Number.isFinite(emp.lat) && typeof emp.lng === 'number' && Number.isFinite(emp.lng)) {
    return [emp.lat, emp.lng];
  }
  const fallback = getCityDefaultCoords(emp.city || emp.territory, emp.id);
  return [fallback.lat, fallback.lng];
}

function getPinColor(emp: Employee): string {
  if (!emp.gpsEnabled || emp.status === 'geo-mismatch' || emp.geofenceStatus === 'outside') {
    return '#BA1A1A';
  }
  if (emp.status === 'on-leave') return '#96286E';
  if (emp.status === 'late') return '#B45309';
  return '#C2410C';
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function LiveMapCanvas({
  employees,
  selectedEmp,
  onSelectEmp,
  showRoutes = true,
  heightClass = 'h-[380px]',
  playbackPoint = null,
  pickGeofenceMode = false,
  onMapClick,
  interactive = true,
}: LiveMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const lastFocusedKeyRef = useRef<string>('');
  const onMapClickRef = useRef(onMapClick);
  const pickModeRef = useRef(pickGeofenceMode);

  onMapClickRef.current = onMapClick;
  pickModeRef.current = pickGeofenceMode;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initialCenter: [number, number] = selectedEmp
      ? getEmpLatLng(selectedEmp)
      : [28.6139, 77.209];

    const map = L.map(el, {
      center: initialCenter,
      zoom: 13,
      zoomControl: interactive,
      scrollWheelZoom: interactive,
      dragging: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    map.on('click', (evt: L.LeafletMouseEvent) => {
      if (pickModeRef.current && onMapClickRef.current) {
        onMapClickRef.current(
          Number(evt.latlng.lat.toFixed(6)),
          Number(evt.latlng.lng.toFixed(6))
        );
      }
    });

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, [interactive]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // 1. Draw selected employee geofence perimeter if configured
    if (
      selectedEmp &&
      typeof selectedEmp.geofenceLat === 'number' &&
      typeof selectedEmp.geofenceLng === 'number' &&
      Number.isFinite(selectedEmp.geofenceLat) &&
      Number.isFinite(selectedEmp.geofenceLng)
    ) {
      const radiusM = Math.max(50, selectedEmp.geofenceRadiusM || 300);
      const isOutside = selectedEmp.geofenceStatus === 'outside';
      const fenceColor = isOutside ? '#BA1A1A' : '#166534';

      L.circle([selectedEmp.geofenceLat, selectedEmp.geofenceLng], {
        radius: radiusM,
        color: fenceColor,
        weight: 2,
        dashArray: '6 4',
        fillColor: fenceColor,
        fillOpacity: 0.1,
      })
        .bindTooltip(
          `Geofence (${radiusM}m) · ${isOutside ? 'Outside Zone' : 'Inside Zone'}`,
          { direction: 'top' }
        )
        .addTo(group);

      // Small anchor dot at geofence center
      L.circleMarker([selectedEmp.geofenceLat, selectedEmp.geofenceLng], {
        radius: 4,
        color: fenceColor,
        fillColor: '#FFFFFF',
        fillOpacity: 1,
        weight: 2,
      }).addTo(group);
    }

    // 2. Draw recorded GPS breadcrumb route polylines
    if (showRoutes) {
      employees.forEach((emp) => {
        const trail = emp.gpsTrail ?? [];
        if (trail.length >= 2) {
          const isSelected = selectedEmp?.id === emp.id;
          const color = getPinColor(emp);
          const latLngs: [number, number][] = trail.map((pt) => [pt.lat, pt.lng]);

          L.polyline(latLngs, {
            color,
            weight: isSelected ? 4 : 2,
            opacity: isSelected ? 0.9 : 0.45,
          }).addTo(group);

          // Draw stop dots along selected employee's route
          if (isSelected) {
            trail.forEach((pt, idx) => {
              const isStart = idx === 0;
              const isEnd = idx === trail.length - 1;
              L.circleMarker([pt.lat, pt.lng], {
                radius: isStart || isEnd ? 5 : 3.5,
                color: '#FFFFFF',
                weight: 1.5,
                fillColor: isStart ? '#166534' : color,
                fillOpacity: 0.95,
              })
                .bindTooltip(
                  `#${idx + 1} · ${escapeHtml(pt.label || 'GPS Ping')} · ${escapeHtml(pt.timestamp)}${
                    pt.speedKmh ? ` · ${pt.speedKmh} km/h` : ''
                  }`,
                  { direction: 'top' }
                )
                .addTo(group);
            });
          }
        }
      });
    }

    // 3. Draw employee live pins
    employees.forEach((emp) => {
      const [lat, lng] = getEmpLatLng(emp);
      const isSelected = selectedEmp?.id === emp.id;
      const color = getPinColor(emp);
      const firstName = escapeHtml(emp.name.split(' ')[0] || emp.name);
      const initials = escapeHtml(emp.initials);
      const pulseRing = emp.isTrackingLive
        ? `<span style="position:absolute;inset:-5px;border-radius:9999px;border:2px solid ${color};opacity:0.45;"></span>`
        : '';

      const icon = L.divIcon({
        className: 'dreamz-map-pin',
        iconSize: [120, 34],
        iconAnchor: [16, 16],
        html: `<div style="display:flex;align-items:center;gap:6px;cursor:pointer;">
          <div style="position:relative;width:${isSelected ? 30 : 24}px;height:${
            isSelected ? 30 : 24
          }px;border-radius:9999px;background:${color};border:2.5px solid #FFFFFF;box-shadow:0 2px 6px rgba(27,20,16,0.3);display:flex;align-items:center;justify-content:center;color:#FFFFFF;font-size:10px;font-weight:700;font-family:Inter,sans-serif;">
            ${pulseRing}
            ${initials}
          </div>
          <span style="padding:2px 6px;border-radius:4px;background:rgba(255,255,255,0.95);border:1px solid #E5D9CF;color:#1B1410;font-size:11px;font-weight:600;white-space:nowrap;box-shadow:0 1px 3px rgba(0,0,0,0.12);">${firstName}</span>
        </div>`,
      });

      const marker = L.marker([lat, lng], {
        icon,
        zIndexOffset: isSelected ? 500 : 100,
      }).addTo(group);

      marker.bindTooltip(
        `${escapeHtml(emp.name)} · ${escapeHtml(emp.statusLabel)}${
          emp.isTrackingLive ? ' · Live GPS' : ''
        }`,
        { direction: 'top', offset: [0, -14] }
      );

      if (onSelectEmp) {
        marker.on('click', () => onSelectEmp(emp.id));
      }
    });

    // 4. Draw animated Route Playback marker if active
    if (playbackPoint) {
      const playbackIcon = L.divIcon({
        className: 'dreamz-playback-pin',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        html: `<div style="width:24px;height:24px;border-radius:9999px;background:#1B1410;border:3px solid #F59E0B;box-shadow:0 0 0 5px rgba(245,158,11,0.35);display:flex;align-items:center;justify-content:center;color:#FFFFFF;font-size:10px;font-weight:700;">▶</div>`,
      });
      L.marker([playbackPoint.lat, playbackPoint.lng], {
        icon: playbackIcon,
        zIndexOffset: 900,
      })
        .bindTooltip(
          `Playback: ${escapeHtml(playbackPoint.label || 'GPS Stop')} (${escapeHtml(playbackPoint.timestamp)})`,
          { permanent: false, direction: 'top' }
        )
        .addTo(group);
    }

    // Pan smoothly when selected employee or playback point changes
    if (playbackPoint) {
      map.panTo([playbackPoint.lat, playbackPoint.lng], { animate: true, duration: 0.4 });
    } else if (selectedEmp) {
      const [lat, lng] = getEmpLatLng(selectedEmp);
      const focusKey = `${selectedEmp.id}:${lat.toFixed(4)}:${lng.toFixed(4)}`;
      if (lastFocusedKeyRef.current !== focusKey) {
        lastFocusedKeyRef.current = focusKey;
        map.setView([lat, lng], Math.max(map.getZoom(), 13), { animate: true });
      }
    }
  }, [employees, selectedEmp, showRoutes, playbackPoint, onSelectEmp]);

  return (
    <div
      className={`relative w-full ${heightClass} ${
        pickGeofenceMode ? 'cursor-crosshair ring-2 ring-light-primary' : ''
      }`}
    >
      <div ref={containerRef} className="w-full h-full z-0" />
      {pickGeofenceMode && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[400] px-3 py-1.5 rounded-sm bg-light-primary text-light-on-primary font-label text-label-sm shadow-md pointer-events-none">
          Click anywhere on the map to set Geofence center
        </div>
      )}
    </div>
  );
}
