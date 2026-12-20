import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Crosshair,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  MapPinOff,
  Radio,
  ScanFace,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useLiveGpsTracker } from '../hooks/useLiveGpsTracker';
import type { Employee, GpsTrackPoint } from '../types/ops';
import { getLocalFaceThumb } from '../utils/faceRecognition';
import { formatCurrency } from '../utils/format';
import { FaceVerificationModal } from './FaceVerificationModal';

export interface CheckInSubmissionPayload {
  empId: string;
  action: 'punch-in' | 'punch-out';
  startKm: number | null;
  endKm: number | null;
  time: string;
  photoName?: string;
  faceVerified: boolean;
  faceMatchScore?: number;
  lat?: number;
  lng?: number;
  accuracyM?: number;
  battery?: string;
  signal?: string;
}

interface CheckInViewProps {
  employees: Employee[];
  selectedEmpId: string;
  onSelectEmp: (id: string) => void;
  onToggleGps: (empId: string, enabled: boolean) => void;
  onEnrollFace: (empId: string, descriptor: number[]) => void;
  onRecordGpsPoint: (
    empId: string,
    point: GpsTrackPoint,
    battery?: string,
    signal?: string
  ) => void;
  onSetTrackingLive: (empId: string, active: boolean) => void;
  onSubmitCheckIn: (payload: CheckInSubmissionPayload) => void;
  onSubmitPastAttendance: (payload: {
    empId: string;
    date: string;
    window: string;
    reason: string;
  }) => void;
}

export function CheckInView({
  employees,
  selectedEmpId,
  onSelectEmp,
  onToggleGps,
  onEnrollFace,
  onRecordGpsPoint,
  onSetTrackingLive,
  onSubmitCheckIn,
  onSubmitPastAttendance,
}: CheckInViewProps) {
  const emp = employees.find((e) => e.id === selectedEmpId) ?? employees[0];
  const isOffice = emp?.category === 'Office / Hub Staff';

  const [verifiedScore, setVerifiedScore] = useState<number | null>(null);
  const [faceModalMode, setFaceModalMode] = useState<'enroll' | 'verify' | null>(null);
  const [punchAction, setPunchAction] = useState<'punch-in' | 'punch-out'>(
    emp?.punchStatus === 'punched-in' ? 'punch-out' : 'punch-in'
  );
  const [startKm, setStartKm] = useState<string>(emp?.odometerStart ? String(emp.odometerStart) : '0');
  const [endKm, setEndKm] = useState<string>(emp?.odometerEnd ? String(emp.odometerEnd) : '0');
  const [checkinTime, setCheckinTime] = useState(() => new Date().toTimeString().slice(0, 5));
  const [photoName, setPhotoName] = useState<string | undefined>(undefined);

  const [pastDate, setPastDate] = useState('2026-12-19');
  const [pastWindow, setPastWindow] = useState('08:50 – 17:55');
  const [pastReason, setPastReason] = useState('');

  const {
    isTracking,
    capturing,
    gpsError,
    lastFix,
    captureSingleLocation,
    startTracking,
    stopTracking,
  } = useLiveGpsTracker({
    empId: emp?.id,
    gpsEnabled: Boolean(emp?.gpsEnabled),
    onRecordPoint: onRecordGpsPoint,
    onSetTrackingLive,
  });

  useEffect(() => {
    if (!emp) return;
    setVerifiedScore(null);
    setPunchAction(emp.punchStatus === 'punched-in' ? 'punch-out' : 'punch-in');
    setStartKm(emp.odometerStart != null ? String(emp.odometerStart) : '0');
    setEndKm(emp.odometerEnd != null ? String(emp.odometerEnd) : '0');
    setPhotoName(undefined);
  }, [emp?.id, emp?.odometerStart, emp?.odometerEnd, emp?.punchStatus]);

  if (!emp) {
    return (
      <div className="rounded-md bg-light-surface-container-lowest border border-dashed border-light-outline-variant p-12 text-center">
        <h2 className="font-headline text-headline-md text-light-on-surface">No Employees Added Yet</h2>
        <p className="font-body text-body-md text-light-on-surface-variant mt-1">
          Add an employee from Admin Overview first to use real camera face verification, live GPS tracking, and odometer logging.
        </p>
      </div>
    );
  }

  const parsedStart = Number.parseFloat(startKm || '0');
  const parsedEnd = Number.parseFloat(endKm || '0');
  const tripKm = !isOffice && parsedEnd >= parsedStart ? parsedEnd - parsedStart : 0;
  const tripAllowance = tripKm * emp.rate;
  const enrolledThumb = getLocalFaceThumb(emp.id);
  const canSubmit = emp.gpsEnabled && verifiedScore !== null;

  const handleCheckInSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    // Capture a fresh GPS fix automatically on punch if none captured yet
    let fix = lastFix
      ? { ...lastFix, battery: undefined as string | undefined, signal: undefined as string | undefined }
      : null;
    if (!fix) {
      const captured = await captureSingleLocation(
        punchAction === 'punch-in' ? 'Punch-In GPS' : 'Punch-Out GPS'
      );
      if (captured) {
        fix = captured;
      }
    }

    onSubmitCheckIn({
      empId: emp.id,
      action: punchAction,
      startKm: isOffice ? null : parsedStart,
      endKm: isOffice ? null : parsedEnd,
      time: checkinTime,
      photoName,
      faceVerified: true,
      faceMatchScore: verifiedScore,
      lat: fix?.lat ?? emp.lat,
      lng: fix?.lng ?? emp.lng,
      accuracyM: fix?.accuracyM ?? emp.gpsAccuracyM,
      battery: fix?.battery,
      signal: fix?.signal,
    });

    if (punchAction === 'punch-in' && !isTracking) {
      startTracking();
    } else if (punchAction === 'punch-out' && isTracking) {
      stopTracking();
    }
    setVerifiedScore(null);
  };

  const handlePastSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!pastReason.trim()) return;
    const formattedDate = new Date(`${pastDate}T12:00:00`).toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    onSubmitPastAttendance({
      empId: emp.id,
      date: formattedDate,
      window: pastWindow.trim(),
      reason: pastReason.trim(),
    });
    setPastReason('');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Main Check-In, Face Verification & Live GPS Card */}
      <section className="xl:col-span-7 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-light-outline-variant pb-4">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Face-Verified Punch &amp; Live GPS Tracking
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Live camera biometric check, anti-spoofing liveness verification, real GPS capture, and mileage conveyance.
            </p>
          </div>
          <label className="flex flex-col gap-1 shrink-0">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Active Employee
            </span>
            <select
              value={emp.id}
              onChange={(e) => onSelectEmp(e.target.value)}
              className="px-3 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            >
              {employees.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.city || item.territory})
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Device GPS Guardrail + Live Tracking Bar */}
        <div
          className={`p-4 rounded-md border flex flex-col gap-3 ${
            emp.gpsEnabled
              ? 'bg-success-container border-success/40 text-on-success-container'
              : 'bg-light-error-container border-light-error text-light-on-error-container'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {emp.gpsEnabled ? (
                <MapPin className="w-5 h-5 text-success shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <MapPinOff className="w-5 h-5 text-light-error shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div>
                <p className="font-title text-title-md flex flex-wrap items-center gap-2">
                  <span>
                    {emp.gpsEnabled
                      ? `Device GPS Enabled · ${emp.coords}`
                      : 'Employee App Locked · Device GPS Disabled'}
                  </span>
                  {isTracking && emp.gpsEnabled && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-light-surface-container-lowest text-success font-label text-label-sm">
                      <Radio className="w-3 h-3" aria-hidden="true" />
                      <span>Tracking Live</span>
                    </span>
                  )}
                </p>
                <p className="font-body text-body-md opacity-90">
                  {emp.gpsEnabled
                    ? emp.geofenceStatus === 'outside'
                      ? `Warning: Outside configured ${emp.geofenceRadiusM || 300}m geofence perimeter.`
                      : emp.geofenceStatus === 'inside'
                        ? `Verified inside configured ${emp.geofenceRadiusM || 300}m geofence perimeter.`
                        : `Real-time GPS active for ${emp.city || emp.territory}.`
                    : 'Disabling GPS triggers an immediate Admin Alert Banner and locks check-in.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onToggleGps(emp.id, !emp.gpsEnabled)}
              className={`px-3.5 py-2 rounded-sm font-label text-label-md whitespace-nowrap shrink-0 ${
                emp.gpsEnabled
                  ? 'bg-light-surface-container-lowest border border-success/40 text-on-success-container hover:opacity-90'
                  : 'bg-light-error text-light-on-primary hover:opacity-90'
              }`}
            >
              {emp.gpsEnabled ? 'Simulate GPS Off' : 'Re-Enable Device GPS'}
            </button>
          </div>

          {emp.gpsEnabled && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-success/20">
              <button
                type="button"
                disabled={capturing}
                onClick={() => void captureSingleLocation('Manual GPS Ping')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-light-surface-container-lowest border border-success/40 text-on-success-container font-label text-label-sm hover:opacity-90 disabled:opacity-50"
              >
                <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{capturing ? 'Locating GPS...' : 'Capture Live GPS Location'}</span>
              </button>
              <button
                type="button"
                onClick={isTracking ? stopTracking : startTracking}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm font-label text-label-sm ${
                  isTracking
                    ? 'bg-light-error text-light-on-primary hover:opacity-90'
                    : 'bg-light-primary text-light-on-primary hover:opacity-90'
                }`}
              >
                <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isTracking ? 'Stop Live Route Tracking' : 'Start Live Route Tracking'}</span>
              </button>
              {emp.geofenceStatus === 'outside' && (
                <span className="inline-flex items-center gap-1 font-label text-label-sm text-light-error ml-auto">
                  <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Outside Geofence</span>
                </span>
              )}
              {emp.geofenceStatus === 'inside' && (
                <span className="inline-flex items-center gap-1 font-label text-label-sm text-success ml-auto">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Geofence OK</span>
                </span>
              )}
            </div>
          )}

          {gpsError && (
            <div className="px-3 py-2 rounded-sm bg-light-error-container border border-light-error text-light-on-error-container flex items-center gap-2 font-body text-body-md">
              <AlertTriangle className="w-4 h-4 shrink-0 text-light-error" aria-hidden="true" />
              <span>{gpsError}</span>
            </div>
          )}
        </div>

        <form onSubmit={(e) => void handleCheckInSubmit(e)} className="flex flex-col gap-4">
          {/* Real Camera Face Biometric Box */}
          <div className="p-4 rounded-md bg-light-surface-container-low border border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {enrolledThumb ? (
                <img
                  src={enrolledThumb}
                  alt={emp.name}
                  className={`w-12 h-12 rounded-sm object-cover border-2 shrink-0 ${
                    verifiedScore !== null ? 'border-success' : 'border-light-outline-variant'
                  }`}
                />
              ) : (
                <div className="w-12 h-12 rounded-sm bg-light-surface-container flex items-center justify-center border border-light-outline-variant shrink-0">
                  {verifiedScore !== null ? (
                    <CheckCircle2 className="w-6 h-6 text-success" aria-hidden="true" />
                  ) : (
                    <Camera className="w-6 h-6 text-light-on-surface-variant" aria-hidden="true" />
                  )}
                </div>
              )}
              <div>
                <p className="font-title text-title-md text-light-on-surface flex flex-wrap items-center gap-2">
                  <span>Real Camera Face Verification</span>
                  {verifiedScore !== null && (
                    <span className="px-2 py-0.5 rounded-sm bg-success-container text-on-success-container font-mono text-mono-sm tabular-nums">
                      Verified · {verifiedScore}% Match
                    </span>
                  )}
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {!emp.faceEnrolled
                    ? `No biometric template enrolled for ${emp.name}. Enroll via front camera first.`
                    : verifiedScore !== null
                      ? `Live liveness & facial geometry matched for ${emp.name}. Ready to submit punch.`
                      : `Face enrolled (${emp.faceEnrolledAt || 'ready'}). Run live camera verification to unlock punch.`}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {emp.faceEnrolled && (
                <button
                  type="button"
                  disabled={!emp.gpsEnabled}
                  onClick={() => setFaceModalMode('verify')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
                >
                  <ScanFace className="w-4 h-4" aria-hidden="true" />
                  <span>{verifiedScore !== null ? 'Re-Verify Face' : 'Verify Live Face'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setFaceModalMode('enroll')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-sm border font-label text-label-sm whitespace-nowrap ${
                  emp.faceEnrolled
                    ? 'border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container'
                    : 'bg-light-primary text-light-on-primary border-light-primary hover:opacity-90'
                }`}
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{emp.faceEnrolled ? 'Re-Enroll Face' : 'Enroll Face Biometric'}</span>
              </button>
            </div>
          </div>

          {/* Punch-In / Punch-Out Action Selector */}
          <div className="grid grid-cols-2 gap-2.5" role="group" aria-label="Punch action">
            <button
              type="button"
              onClick={() => setPunchAction('punch-in')}
              className={`px-3 py-2.5 rounded-sm border font-label text-label-md inline-flex items-center justify-center gap-2 ${
                punchAction === 'punch-in'
                  ? 'bg-light-primary-container border-light-primary text-light-on-primary-container'
                  : 'bg-light-surface border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low'
              }`}
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>Punch In (Start Shift)</span>
            </button>
            <button
              type="button"
              onClick={() => setPunchAction('punch-out')}
              className={`px-3 py-2.5 rounded-sm border font-label text-label-md inline-flex items-center justify-center gap-2 ${
                punchAction === 'punch-out'
                  ? 'bg-light-secondary-container border-light-secondary text-light-on-secondary-container'
                  : 'bg-light-surface border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low'
              }`}
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Punch Out (End Shift)</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {punchAction === 'punch-in' ? 'Punch-In Time (24h)' : 'Punch-Out Time (24h)'}
              </span>
              <input
                type="time"
                disabled={!emp.gpsEnabled}
                value={checkinTime}
                onChange={(e) => setCheckinTime(e.target.value)}
                className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-mono text-mono-md text-light-on-surface tabular-nums disabled:opacity-50 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>

            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Category &amp; Fixed Rate
              </span>
              <div className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface-container-low font-mono text-mono-sm text-light-on-surface">
                {emp.category} · {emp.conveyance} ({formatCurrency(emp.rate)}/km)
              </div>
            </div>
          </div>

          {!isOffice ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Opening Odometer (km)
                  </span>
                  <input
                    type="number"
                    disabled={!emp.gpsEnabled}
                    value={startKm}
                    onChange={(e) => setStartKm(e.target.value)}
                    className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-mono text-mono-md tabular-nums disabled:opacity-50 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Closing / Current (km)
                  </span>
                  <input
                    type="number"
                    disabled={!emp.gpsEnabled}
                    value={endKm}
                    onChange={(e) => setEndKm(e.target.value)}
                    className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-mono text-mono-md tabular-nums disabled:opacity-50 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>

                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Conveyance Accrued
                  </span>
                  <div className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface-container-low font-mono text-mono-md text-success tabular-nums">
                    {tripKm.toFixed(1)} km · {formatCurrency(tripAllowance)}
                  </div>
                </div>
              </div>

              <label className="px-3.5 py-2.5 rounded-sm border border-dashed border-light-outline-variant bg-light-surface-container-low flex items-center justify-between gap-2 cursor-pointer hover:bg-light-surface-container">
                <span className="font-label text-label-md text-light-on-surface-variant truncate">
                  {photoName
                    ? `Odometer photo attached: ${photoName}`
                    : 'Upload dashboard odometer photo (JPG, PNG)'}
                </span>
                <span className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary shrink-0">
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  <span>Upload</span>
                </span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={!emp.gpsEnabled}
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) setPhotoName(file.name);
                  }}
                />
              </label>
            </>
          ) : (
            <div className="p-3.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface-variant">
              {emp.name} is classified as <strong>Office / Hub Staff</strong>. Odometer reading is not required for check-in.
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-light-outline-variant">
            {!emp.gpsEnabled ? (
              <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-error mr-auto">
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>Re-enable GPS to unlock punch</span>
              </span>
            ) : verifiedScore === null ? (
              <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-warning mr-auto">
                <ScanFace className="w-4 h-4" aria-hidden="true" />
                <span>
                  {emp.faceEnrolled
                    ? 'Complete live Face Verification to unlock punch'
                    : 'Enroll Face Biometric first to unlock punch'}
                </span>
              </span>
            ) : null}
            <button
              type="submit"
              disabled={!canSubmit}
              className="px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary border border-light-outline font-label text-label-lg hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {punchAction === 'punch-in' ? 'Submit Face-Verified Punch In' : 'Submit Face-Verified Punch Out'}
            </button>
          </div>
        </form>
      </section>

      {/* Side: Past-Day Manual Attendance Entry */}
      <section className="xl:col-span-5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
        <div className="border-b border-light-outline-variant pb-3">
          <div className="flex items-center gap-2 mb-1">
            <Clock className="w-4 h-4 text-light-secondary" aria-hidden="true" />
            <span className="font-label text-label-sm text-light-secondary">
              Admin / Authorized Approver Required
            </span>
          </div>
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Submit Past-Day Attendance
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Missed a punch or forgot to check out? Requests route straight to the Admin Past Attendance queue.
          </p>
        </div>

        <form onSubmit={handlePastSubmit} className="flex flex-col gap-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Missed Date
              </span>
              <input
                type="date"
                required
                value={pastDate}
                onChange={(e) => setPastDate(e.target.value)}
                className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Shift Window (24h)
              </span>
              <input
                type="text"
                required
                value={pastWindow}
                onChange={(e) => setPastWindow(e.target.value)}
                placeholder="08:50 – 17:55"
                className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Reason / Site Note
            </span>
            <textarea
              rows={3}
              required
              value={pastReason}
              onChange={(e) => setPastReason(e.target.value)}
              placeholder="e.g. Network outage inside basement cold storage dock; arrived on time."
              className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
          </label>

          <button
            type="submit"
            className="px-4 py-2 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low"
          >
            Queue for Admin Approval
          </button>
        </form>
      </section>

      <FaceVerificationModal
        open={faceModalMode !== null}
        mode={faceModalMode ?? 'verify'}
        employeeId={emp.id}
        employeeName={emp.name}
        enrolledDescriptor={emp.faceDescriptor}
        onClose={() => setFaceModalMode(null)}
        onEnrolled={(descriptor) => {
          onEnrollFace(emp.id, descriptor);
        }}
        onVerified={(score) => {
          setVerifiedScore(score);
        }}
      />
    </div>
  );
}
