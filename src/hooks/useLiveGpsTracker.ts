import { useCallback, useEffect, useRef, useState } from 'react';
import type { GpsTrackPoint } from '../types/ops';
import {
  getCurrentPositionAsync,
  haversineMeters,
  readDeviceTelemetry,
} from '../utils/geo';

interface UseLiveGpsTrackerOptions {
  empId: string | undefined;
  gpsEnabled: boolean;
  onRecordPoint: (
    empId: string,
    point: GpsTrackPoint,
    battery?: string,
    signal?: string
  ) => void;
  onSetTrackingLive: (empId: string, active: boolean) => void;
}

export function useLiveGpsTracker({
  empId,
  gpsEnabled,
  onRecordPoint,
  onSetTrackingLive,
}: UseLiveGpsTrackerOptions) {
  const watchIdRef = useRef<number | null>(null);
  const lastRecordedRef = useRef<{ lat: number; lng: number; timeMs: number } | null>(null);

  const [isTracking, setIsTracking] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [lastFix, setLastFix] = useState<{
    lat: number;
    lng: number;
    accuracyM: number;
    speedKmh: number;
  } | null>(null);

  const stopTracking = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsTracking(false);
    if (empId) {
      onSetTrackingLive(empId, false);
    }
  }, [empId, onSetTrackingLive]);

  // Stop active watch if employee changes or GPS guardrail is disabled
  useEffect(() => {
    if (!gpsEnabled || !empId) {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setIsTracking(false);
    }
  }, [empId, gpsEnabled]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, []);

  const captureSingleLocation = useCallback(
    async (label = 'Live GPS Ping') => {
      if (!empId || !gpsEnabled) {
        setGpsError('Enable Device GPS first before capturing location.');
        return null;
      }
      setGpsError(null);
      setCapturing(true);
      try {
        const [pos, telemetry] = await Promise.all([
          getCurrentPositionAsync(12000),
          readDeviceTelemetry(),
        ]);
        const nowTime = new Date().toTimeString().slice(0, 5);
        const point: GpsTrackPoint = {
          lat: pos.lat,
          lng: pos.lng,
          timestamp: nowTime,
          accuracyM: pos.accuracyM,
          speedKmh: pos.speedKmh,
          label,
        };
        setLastFix(pos);
        lastRecordedRef.current = { lat: pos.lat, lng: pos.lng, timeMs: Date.now() };
        onRecordPoint(empId, point, telemetry.battery, telemetry.signal);
        return { ...pos, battery: telemetry.battery, signal: telemetry.signal };
      } catch (err) {
        setGpsError(err instanceof Error ? err.message : 'Unable to capture live GPS location.');
        return null;
      } finally {
        setCapturing(false);
      }
    },
    [empId, gpsEnabled, onRecordPoint]
  );

  const startTracking = useCallback(() => {
    if (!empId || !gpsEnabled) {
      setGpsError('Enable Device GPS before starting live tracking.');
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError('Geolocation is not supported in this browser.');
      return;
    }
    if (watchIdRef.current !== null) return;

    setGpsError(null);
    setIsTracking(true);
    onSetTrackingLive(empId, true);

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const accuracyM = Math.round(pos.coords.accuracy || 0);
        const speedMs = pos.coords.speed;
        const speedKmh =
          typeof speedMs === 'number' && Number.isFinite(speedMs) && speedMs >= 0
            ? Number((speedMs * 3.6).toFixed(1))
            : 0;

        setLastFix({ lat, lng, accuracyM, speedKmh });

        const nowMs = Date.now();
        const prev = lastRecordedRef.current;
        const elapsedMs = prev ? nowMs - prev.timeMs : Infinity;
        const movedM = prev ? haversineMeters(prev.lat, prev.lng, lat, lng) : Infinity;

        // Throttle Firestore + state updates to >= 15s OR >= 25m moved
        if (elapsedMs < 15000 && movedM < 25) {
          return;
        }

        lastRecordedRef.current = { lat, lng, timeMs: nowMs };
        const nowTime = new Date().toTimeString().slice(0, 5);
        void readDeviceTelemetry().then((telemetry) => {
          onRecordPoint(
            empId,
            {
              lat,
              lng,
              timestamp: nowTime,
              accuracyM,
              speedKmh,
              label: 'Live Track Ping',
            },
            telemetry.battery,
            telemetry.signal
          );
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError('Location permission denied. Allow GPS access in your browser.');
          stopTracking();
        } else {
          setGpsError('Waiting for stronger GPS signal...');
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 8000,
        timeout: 15000,
      }
    );
  }, [empId, gpsEnabled, onRecordPoint, onSetTrackingLive, stopTracking]);

  return {
    isTracking,
    capturing,
    gpsError,
    lastFix,
    captureSingleLocation,
    startTracking,
    stopTracking,
  };
}
