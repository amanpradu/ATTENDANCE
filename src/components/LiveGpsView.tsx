import { useEffect, useMemo, useState } from 'react';
import {
  BatteryMedium,
  BellRing,
  Crosshair,
  MapPin,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Route,
  ScanFace,
  ShieldAlert,
  ShieldCheck,
  Signal,
  Trash2,
} from 'lucide-react';
import type { Employee } from '../types/ops';
import { formatCoords, haversineKm } from '../utils/geo';
import { LiveMapCanvas } from './LiveMapCanvas';

interface LiveGpsViewProps {
  employees: Employee[];
  selectedEmpId: string;
  onSelectEmp: (id: string) => void;
  onPingGpsPrompt: (emp: Employee) => void;
  onOpenTaskModal: () => void;
  onSaveGeofence: (empId: string, lat: number | null, lng: number | null, radiusM: number) => void;
}

export function LiveGpsView({
  employees,
  selectedEmpId,
  onSelectEmp,
  onPingGpsPrompt,
  onOpenTaskModal,
  onSaveGeofence,
}: LiveGpsViewProps) {
  const [cityFilter, setCityFilter] = useState<string>('All');
  const [showRoutes, setShowRoutes] = useState(true);

  // Route playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackIdx, setPlaybackIdx] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<1 | 2 | 4>(1);

  // Geofence editor state
  const [pickGeofenceMode, setPickGeofenceMode] = useState(false);
  const [fenceLatDraft, setFenceLatDraft] = useState('');
  const [fenceLngDraft, setFenceLngDraft] = useState('');
  const [fenceRadiusDraft, setFenceRadiusDraft] = useState('300');

  const cities = useMemo(() => {
    const unique = new Set<string>();
    employees.forEach((emp) => {
      const label = (emp.city || emp.territory || '').trim();
      if (label) unique.add(label);
    });
    return ['All', ...Array.from(unique)];
  }, [employees]);

  const visible = employees.filter((emp) => {
    if (cityFilter === 'All') return true;
    const label = (emp.city || emp.territory || '').trim();
    return label === cityFilter;
  });

  const selected = employees.find((e) => e.id === selectedEmpId) ?? employees[0];
  const trail = selected?.gpsTrail ?? [];

  // Reset playback and sync geofence form when selected employee changes
  useEffect(() => {
    setIsPlaying(false);
    setPlaybackIdx(0);
    setPickGeofenceMode(false);
    if (!selected) return;
    setFenceLatDraft(
      typeof selected.geofenceLat === 'number' && Number.isFinite(selected.geofenceLat)
        ? String(selected.geofenceLat)
        : ''
    );
    setFenceLngDraft(
      typeof selected.geofenceLng === 'number' && Number.isFinite(selected.geofenceLng)
        ? String(selected.geofenceLng)
        : ''
    );
    setFenceRadiusDraft(String(selected.geofenceRadiusM || 300));
  }, [selected?.id, selected?.geofenceLat, selected?.geofenceLng, selected?.geofenceRadiusM]);

  // Animate playback timer
  useEffect(() => {
    if (!isPlaying || trail.length < 2) return;
    const intervalMs = Math.round(1200 / playbackSpeed);
    const timer = window.setInterval(() => {
      setPlaybackIdx((prev) => {
        if (prev >= trail.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, playbackSpeed, trail.length]);

  const playbackPoint =
    trail.length > 0 && (isPlaying || playbackIdx > 0)
      ? trail[Math.min(playbackIdx, trail.length - 1)]
      : null;

  const playbackCumulativeKm = useMemo(() => {
    if (trail.length < 2 || playbackIdx <= 0) return 0;
    let total = 0;
    const end = Math.min(playbackIdx, trail.length - 1);
    for (let i = 1; i <= end; i++) {
      total += haversineKm(trail[i - 1].lat, trail[i - 1].lng, trail[i].lat, trail[i].lng);
    }
    return total;
  }, [trail, playbackIdx]);

  if (!selected) {
    return (
      <div className="rounded-md bg-light-surface-container-lowest border border-dashed border-light-outline-variant p-12 text-center">
        <h2 className="font-headline text-headline-md text-light-on-surface">No Live GPS Pins Yet</h2>
        <p className="font-body text-body-md text-light-on-surface-variant mt-1">
          Add field employees from the Employees section to view live GPS pins, geofence zones, and route playback.
        </p>
      </div>
    );
  }

  const handleMapPickGeofence = (lat: number, lng: number) => {
    setFenceLatDraft(String(lat));
    setFenceLngDraft(String(lng));
    setPickGeofenceMode(false);
    const radius = Math.max(50, Math.min(5000, Number.parseInt(fenceRadiusDraft || '300', 10) || 300));
    onSaveGeofence(selected.id, lat, lng, radius);
  };

  const handleApplyGeofence = () => {
    const lat = Number.parseFloat(fenceLatDraft);
    const lng = Number.parseFloat(fenceLngDraft);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const radius = Math.max(50, Math.min(5000, Number.parseInt(fenceRadiusDraft || '300', 10) || 300));
    onSaveGeofence(selected.id, Number(lat.toFixed(6)), Number(lng.toFixed(6)), radius);
  };

  const handleUseCurrentRepGpsForGeofence = () => {
    if (typeof selected.lat !== 'number' || typeof selected.lng !== 'number') return;
    const radius = Math.max(50, Math.min(5000, Number.parseInt(fenceRadiusDraft || '300', 10) || 300));
    setFenceLatDraft(String(selected.lat));
    setFenceLngDraft(String(selected.lng));
    onSaveGeofence(selected.id, selected.lat, selected.lng, radius);
  };

  const hasGeofence =
    typeof selected.geofenceLat === 'number' &&
    typeof selected.geofenceLng === 'number' &&
    Number.isFinite(selected.geofenceLat) &&
    Number.isFinite(selected.geofenceLng);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Interactive Fleet Map + Route Playback */}
      <section className="xl:col-span-8 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Live Field GPS Map &amp; Route Playback
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Real-time employee pins, geofence perimeters, and recorded GPS breadcrumb replay.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPickGeofenceMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border font-label text-label-sm whitespace-nowrap ${
                pickGeofenceMode
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{pickGeofenceMode ? 'Cancel Map Pick' : 'Pick Geofence on Map'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRoutes((prev) => !prev)}
              className={`px-3 py-1.5 rounded-sm border font-label text-label-sm whitespace-nowrap ${
                showRoutes
                  ? 'bg-light-secondary-container border-light-secondary/40 text-light-on-secondary-container'
                  : 'bg-light-surface border-light-outline-variant text-light-on-surface-variant'
              }`}
            >
              {showRoutes ? 'Hide Routes' : 'Show Routes'}
            </button>
          </div>
        </div>

        {/* Dynamic City Filter */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter city">
          {cities.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCityFilter(c)}
              className={`px-2.5 py-1 rounded-sm font-label text-label-sm ${
                cityFilter === c
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {/* Real Interactive Leaflet Map */}
        <div className="rounded-md border border-light-outline-variant overflow-hidden">
          <LiveMapCanvas
            employees={visible}
            selectedEmp={selected}
            onSelectEmp={onSelectEmp}
            showRoutes={showRoutes}
            heightClass="h-[420px]"
            playbackPoint={playbackPoint}
            pickGeofenceMode={pickGeofenceMode}
            onMapClick={handleMapPickGeofence}
          />
        </div>

        {/* Route Playback Controller */}
        <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-title text-title-md text-light-on-surface">
                Route Playback · {selected.name}
              </h3>
              <p className="font-label text-label-sm text-light-on-surface-variant">
                {trail.length >= 2
                  ? `${trail.length} recorded GPS points today · Scrub or play back exact movement`
                  : trail.length === 1
                    ? '1 GPS point logged so far — capture more live GPS pings to animate route playback.'
                    : 'No live GPS points logged yet. Start Live GPS Tracking or Punch-In from Check-In.'}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={trail.length < 2}
                onClick={() => {
                  if (playbackIdx >= trail.length - 1) setPlaybackIdx(0);
                  setIsPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-light-primary text-light-on-primary font-label text-label-sm hover:opacity-90 disabled:opacity-45"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Play Route'}</span>
              </button>
              <button
                type="button"
                disabled={trail.length === 0}
                onClick={() => {
                  setIsPlaying(false);
                  setPlaybackIdx(0);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-sm hover:bg-light-surface-container disabled:opacity-45"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
              {([1, 2, 4] as const).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  disabled={trail.length < 2}
                  onClick={() => setPlaybackSpeed(spd)}
                  className={`px-2 py-1.5 rounded-sm font-mono text-mono-sm border disabled:opacity-45 ${
                    playbackSpeed === spd
                      ? 'bg-light-secondary text-light-on-secondary border-light-secondary'
                      : 'bg-light-surface border-light-outline-variant text-light-on-surface-variant'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          {trail.length > 0 && (
            <div className="flex flex-col gap-2">
              <input
                type="range"
                min={0}
                max={Math.max(0, trail.length - 1)}
                value={Math.min(playbackIdx, trail.length - 1)}
                onChange={(e) => {
                  setIsPlaying(false);
                  setPlaybackIdx(Number(e.target.value));
                }}
                aria-label="Route playback timeline"
                className="w-full accent-light-primary"
              />
              {trail[Math.min(playbackIdx, trail.length - 1)] && (
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-mono-sm text-light-on-surface">
                  <span>
                    Stop #{Math.min(playbackIdx, trail.length - 1) + 1}/{trail.length} ·{' '}
                    {trail[Math.min(playbackIdx, trail.length - 1)].label || 'GPS Ping'} (
                    {trail[Math.min(playbackIdx, trail.length - 1)].timestamp})
                  </span>
                  <span className="tabular-nums text-light-on-surface-variant">
                    {formatCoords(
                      trail[Math.min(playbackIdx, trail.length - 1)].lat,
                      trail[Math.min(playbackIdx, trail.length - 1)].lng
                    )}{' '}
                    · {playbackCumulativeKm.toFixed(2)} km
                    {trail[Math.min(playbackIdx, trail.length - 1)].speedKmh
                      ? ` · ${trail[Math.min(playbackIdx, trail.length - 1)].speedKmh} km/h`
                      : ''}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Rep Legend Strip */}
        <div className="flex flex-wrap items-center gap-4 text-label-sm font-label text-light-on-surface-variant">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-light-primary" /> On Duty
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-warning" /> Late Check-In
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-light-secondary" /> On Leave
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-light-error" /> Outside Geofence / GPS Off
          </span>
        </div>
      </section>

      {/* Right Rail: Telemetry, Geofence Manager & Activity Timeline */}
      <aside className="xl:col-span-4 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
        <div className="border-b border-light-outline-variant pb-3 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="font-label text-label-sm text-light-secondary block mb-0.5">
              Selected Rep Telemetry
            </span>
            <h3 className="font-headline text-headline-md text-light-on-surface truncate">
              {selected.name}
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant truncate">
              {selected.role}
            </p>
          </div>
          {selected.isTrackingLive && selected.gpsEnabled && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-success-container text-on-success-container font-label text-label-sm shrink-0">
              <Radio className="w-3 h-3" aria-hidden="true" />
              <span>Live</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant block">
              Distance Today
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-mono-md text-light-on-surface tabular-nums mt-0.5">
              <Route className="w-3.5 h-3.5 text-light-secondary" />
              {selected.distanceKm.toFixed(2)} km
            </span>
          </div>
          <div className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant block">
              Battery &amp; Signal
            </span>
            <span className="inline-flex items-center gap-2 font-mono text-mono-md text-light-on-surface tabular-nums mt-0.5">
              <BatteryMedium className="w-3.5 h-3.5 text-success" />
              {selected.battery}
              <Signal className="w-3.5 h-3.5 text-light-secondary" />
              {selected.signal}
            </span>
          </div>
        </div>

        {/* Biometric & Punch Status */}
        <div className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface-variant">
              <ScanFace className="w-3.5 h-3.5 text-light-secondary" aria-hidden="true" />
              <span>Face Verification &amp; Shift</span>
            </span>
            <span
              className={`px-2 py-0.5 rounded-sm font-label text-label-sm ${
                selected.faceEnrolled
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-warning-container text-on-warning-container'
              }`}
            >
              {selected.faceEnrolled
                ? selected.lastFaceMatchScore
                  ? `${selected.lastFaceMatchScore}% Match`
                  : 'Face Enrolled'
                : 'Not Enrolled'}
            </span>
          </div>
          <p className="font-mono text-mono-sm text-light-on-surface tabular-nums">
            {selected.punchStatus === 'punched-in'
              ? `Punched In at ${selected.punchInTime || selected.checkinDetail}`
              : selected.punchStatus === 'punched-out'
                ? `In ${selected.punchInTime || '—'} · Out ${selected.punchOutTime || '—'}`
                : selected.checkinLine}
          </p>
          <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            {selected.gpsEnabled ? selected.coords : 'GPS Disabled · App Locked'}
            {selected.gpsAccuracyM ? ` (±${selected.gpsAccuracyM}m)` : ''}
          </p>
        </div>

        {/* Geofence Manager */}
        <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-3.5 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-title text-title-md text-light-on-surface">
              {selected.geofenceStatus === 'outside' ? (
                <ShieldAlert className="w-4 h-4 text-light-error" aria-hidden="true" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-success" aria-hidden="true" />
              )}
              <span>Geofence Perimeter</span>
            </span>
            <span
              className={`px-2 py-0.5 rounded-sm font-label text-label-sm ${
                selected.geofenceStatus === 'outside'
                  ? 'bg-light-error-container text-light-on-error-container'
                  : selected.geofenceStatus === 'inside'
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-light-surface-container text-light-on-surface-variant'
              }`}
            >
              {selected.geofenceStatus === 'outside'
                ? 'Outside Zone'
                : selected.geofenceStatus === 'inside'
                  ? 'Inside Zone'
                  : 'Not Set'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">Center Lat</span>
              <input
                type="number"
                step="0.0001"
                value={fenceLatDraft}
                onChange={(e) => setFenceLatDraft(e.target.value)}
                placeholder="28.6139"
                className="px-2 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">Center Lng</span>
              <input
                type="number"
                step="0.0001"
                value={fenceLngDraft}
                onChange={(e) => setFenceLngDraft(e.target.value)}
                placeholder="77.2090"
                className="px-2 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm tabular-nums"
              />
            </label>
          </div>

          <label className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Radius: {fenceRadiusDraft} meters
            </span>
            <input
              type="range"
              min={100}
              max={2000}
              step={50}
              value={fenceRadiusDraft}
              onChange={(e) => setFenceRadiusDraft(e.target.value)}
              className="w-full accent-light-primary"
            />
          </label>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={handleApplyGeofence}
              disabled={!fenceLatDraft || !fenceLngDraft}
              className="flex-1 px-2.5 py-1.5 rounded-sm bg-light-primary text-light-on-primary font-label text-label-sm hover:opacity-90 disabled:opacity-45 whitespace-nowrap"
            >
              Save Geofence
            </button>
            <button
              type="button"
              onClick={handleUseCurrentRepGpsForGeofence}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-sm hover:bg-light-surface-container whitespace-nowrap"
            >
              <MapPin className="w-3.5 h-3.5 text-light-secondary" aria-hidden="true" />
              <span>Use Rep GPS</span>
            </button>
            {hasGeofence && (
              <button
                type="button"
                onClick={() => onSaveGeofence(selected.id, null, null, 300)}
                title="Clear geofence"
                className="px-2 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-error hover:bg-light-error-container"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onPingGpsPrompt(selected)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low whitespace-nowrap"
          >
            <BellRing className="w-4 h-4 text-light-error" aria-hidden="true" />
            <span>Ping GPS Prompt</span>
          </button>
          <button
            type="button"
            onClick={onOpenTaskModal}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-90 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Assign Task</span>
          </button>
        </div>

        {/* Recorded GPS Route Stops */}
        {trail.length > 0 && (
          <div className="border-t border-light-outline-variant pt-3 flex flex-col gap-2">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Recorded GPS Trail ({trail.length} stops)
            </span>
            <div className="max-h-40 overflow-y-auto flex flex-col divide-y divide-light-outline-variant pr-1">
              {[...trail].reverse().map((pt, revIdx) => {
                const origIdx = trail.length - 1 - revIdx;
                return (
                  <button
                    key={`${pt.timestamp}-${origIdx}`}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setPlaybackIdx(origIdx);
                    }}
                    className={`py-1.5 px-1.5 text-left rounded-sm hover:bg-light-surface-container-low flex items-center justify-between gap-2 ${
                      playbackIdx === origIdx && playbackPoint ? 'bg-light-primary-container/50' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-label text-label-sm text-light-on-surface truncate">
                        {pt.label || 'GPS Ping'}
                      </p>
                      <p className="font-mono text-mono-sm text-light-on-surface-variant truncate tabular-nums">
                        {formatCoords(pt.lat, pt.lng)}
                      </p>
                    </div>
                    <span className="font-mono text-mono-sm text-light-secondary shrink-0 tabular-nums">
                      {pt.timestamp}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* All Field Reps Switcher */}
        <div className="border-t border-light-outline-variant pt-3 flex flex-col gap-2">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            All Field Reps ({employees.length})
          </span>
          <div className="flex flex-col divide-y divide-light-outline-variant">
            {employees.map((emp) => (
              <button
                key={emp.id}
                type="button"
                onClick={() => onSelectEmp(emp.id)}
                className={`py-2 px-2 -mx-2 rounded-sm flex items-center justify-between text-left hover:bg-light-surface-container-low ${
                  emp.id === selected.id ? 'bg-light-primary-container/50' : ''
                }`}
              >
                <div className="min-w-0">
                  <p className="font-label text-label-md text-light-on-surface truncate flex items-center gap-1.5">
                    <span>{emp.name}</span>
                    {emp.isTrackingLive && (
                      <span className="w-2 h-2 rounded-full bg-success shrink-0" title="Live GPS active" />
                    )}
                  </p>
                  <p className="font-label text-label-sm text-light-on-surface-variant truncate">
                    {emp.city || emp.territory} · {emp.statusLabel}
                  </p>
                </div>
                <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums shrink-0">
                  {emp.distanceKm.toFixed(2)} km
                </span>
              </button>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
