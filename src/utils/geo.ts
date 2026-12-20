export interface GeoCoords {
  lat: number;
  lng: number;
}

const CITY_COORDS: Record<string, GeoCoords> = {
  delhi: { lat: 28.6139, lng: 77.209 },
  'new delhi': { lat: 28.6139, lng: 77.209 },
  noida: { lat: 28.5355, lng: 77.391 },
  gurugram: { lat: 28.4595, lng: 77.0266 },
  gurgaon: { lat: 28.4595, lng: 77.0266 },
  faridabad: { lat: 28.4089, lng: 77.3178 },
  ghaziabad: { lat: 28.6692, lng: 77.4538 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  'navi mumbai': { lat: 19.033, lng: 73.0297 },
  thane: { lat: 19.2183, lng: 72.9781 },
  pune: { lat: 18.5204, lng: 73.8567 },
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  hyderabad: { lat: 17.385, lng: 78.4867 },
  chennai: { lat: 13.0827, lng: 80.2707 },
  kolkata: { lat: 22.5726, lng: 88.3639 },
  jaipur: { lat: 26.9124, lng: 75.7873 },
  ahmedabad: { lat: 23.0225, lng: 72.5714 },
  surat: { lat: 21.1702, lng: 72.8311 },
  lucknow: { lat: 26.8467, lng: 80.9462 },
  chandigarh: { lat: 30.7333, lng: 76.7794 },
  indore: { lat: 22.7196, lng: 75.8577 },
  bhopal: { lat: 23.2599, lng: 77.4126 },
  patna: { lat: 25.5941, lng: 85.1376 },
  kochi: { lat: 9.9312, lng: 76.2673 },
  nagpur: { lat: 21.1458, lng: 79.0882 },
  coimbatore: { lat: 11.0168, lng: 76.9558 },
  vadodara: { lat: 22.3072, lng: 73.1812 },
  visakhapatnam: { lat: 17.6868, lng: 83.2185 },
};

const DEFAULT_INDIA_CENTER: GeoCoords = { lat: 28.6139, lng: 77.209 };

export function getCityDefaultCoords(city?: string, seedId?: string): GeoCoords {
  const key = (city ?? '').trim().toLowerCase();
  const base =
    CITY_COORDS[key] ??
    Object.entries(CITY_COORDS).find(([k]) => key.includes(k) || k.includes(key))?.[1] ??
    DEFAULT_INDIA_CENTER;

  if (!seedId) return base;
  // Tiny deterministic offset (~200-600m) so multiple employees in the same city do not stack identically
  let hash = 0;
  for (let i = 0; i < seedId.length; i++) {
    hash = (hash * 31 + seedId.charCodeAt(i)) % 1000;
  }
  const latOff = ((hash % 20) - 10) * 0.0005;
  const lngOff = ((Math.floor(hash / 20) % 20) - 10) * 0.0005;
  return {
    lat: Number((base.lat + latOff).toFixed(6)),
    lng: Number((base.lng + lngOff).toFixed(6)),
  };
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  return Math.round(haversineKm(lat1, lng1, lat2, lng2) * 1000);
}

export function formatCoords(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(5)}° ${latDir}, ${Math.abs(lng).toFixed(5)}° ${lngDir}`;
}

export function isInsideGeofence(
  lat: number,
  lng: number,
  centerLat: number,
  centerLng: number,
  radiusM: number
): { inside: boolean; distanceM: number } {
  const distanceM = haversineMeters(lat, lng, centerLat, centerLng);
  return {
    inside: distanceM <= Math.max(25, radiusM),
    distanceM,
  };
}

export function getCurrentPositionAsync(
  timeoutMs = 12000
): Promise<{ lat: number; lng: number; accuracyM: number; speedKmh: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Browser Geolocation API is not supported on this device.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const speedMs = pos.coords.speed;
        resolve({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracyM: Math.round(pos.coords.accuracy || 0),
          speedKmh:
            typeof speedMs === 'number' && Number.isFinite(speedMs) && speedMs >= 0
              ? Number((speedMs * 3.6).toFixed(1))
              : 0,
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Location permission denied. Allow GPS access in your browser to continue.'));
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          reject(new Error('GPS signal unavailable. Check device location services.'));
        } else {
          reject(new Error('GPS request timed out. Move near a window or retry.'));
        }
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 10000,
      }
    );
  });
}

export async function readDeviceTelemetry(): Promise<{ battery: string; signal: string }> {
  let battery = 'Live';
  let signal = 'Online';

  try {
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{ level: number; charging: boolean }>;
      connection?: { effectiveType?: string };
    };
    if (typeof nav.getBattery === 'function') {
      const b = await nav.getBattery();
      if (b && Number.isFinite(b.level)) {
        battery = `${Math.round(b.level * 100)}%${b.charging ? '+' : ''}`;
      }
    }
    if (nav.connection?.effectiveType) {
      signal = nav.connection.effectiveType.toUpperCase();
    } else if (typeof navigator !== 'undefined' && navigator.onLine) {
      signal = '4G / Wi-Fi';
    }
  } catch {
    // Graceful fallback if Battery/Network APIs are restricted
  }

  return { battery, signal };
}
