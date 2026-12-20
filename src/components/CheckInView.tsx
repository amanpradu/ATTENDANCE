import { useEffect, useState, type FormEvent } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  MapPinOff,
  Upload,
} from 'lucide-react';
import type { Employee } from '../types/ops';
import { formatCurrency } from '../utils/format';

interface CheckInViewProps {
  employees: Employee[];
  selectedEmpId: string;
  onSelectEmp: (id: string) => void;
  onToggleGps: (empId: string, enabled: boolean) => void;
  onSubmitCheckIn: (payload: {
    empId: string;
    startKm: number | null;
    endKm: number | null;
    time: string;
    photoName?: string;
    faceVerified: boolean;
  }) => void;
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
  onSubmitCheckIn,
  onSubmitPastAttendance,
}: CheckInViewProps) {
  const emp = employees.find((e) => e.id === selectedEmpId) ?? employees[0];
  const isOffice = emp?.category === 'Office / Hub Staff';

  const [faceVerified, setFaceVerified] = useState(emp ? emp.status !== 'geo-mismatch' : false);
  const [startKm, setStartKm] = useState<string>(emp?.odometerStart ? String(emp.odometerStart) : '0');
  const [endKm, setEndKm] = useState<string>(emp?.odometerEnd ? String(emp.odometerEnd + 18) : '0');
  const [checkinTime, setCheckinTime] = useState('09:00');
  const [photoName, setPhotoName] = useState<string | undefined>(undefined);

  const [pastDate, setPastDate] = useState('2026-12-19');
  const [pastWindow, setPastWindow] = useState('08:50 – 17:55');
  const [pastReason, setPastReason] = useState('');

  useEffect(() => {
    if (!emp) return;
    setFaceVerified(emp.status !== 'geo-mismatch');
    setStartKm(emp.odometerStart ? String(emp.odometerStart) : '0');
    setEndKm(emp.odometerEnd ? String(emp.odometerEnd + 18) : '0');
    setPhotoName(undefined);
  }, [emp?.id, emp?.odometerStart, emp?.odometerEnd, emp?.status]);

  if (!emp) {
    return (
      <div className="rounded-md bg-light-surface-container-lowest border border-dashed border-light-outline-variant p-12 text-center">
        <h2 className="font-headline text-headline-md text-light-on-surface">No Employees Added Yet</h2>
        <p className="font-body text-body-md text-light-on-surface-variant mt-1">
          Add an employee from Admin Overview first to use biometric check-in, GPS lock simulation, and odometer logging.
        </p>
      </div>
    );
  }

  const parsedStart = Number.parseFloat(startKm || '0');
  const parsedEnd = Number.parseFloat(endKm || '0');
  const tripKm = !isOffice && parsedEnd >= parsedStart ? parsedEnd - parsedStart : 0;
  const tripAllowance = tripKm * emp.rate;

  const handleCheckInSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!emp.gpsEnabled) return;
    onSubmitCheckIn({
      empId: emp.id,
      startKm: isOffice ? null : parsedStart,
      endKm: isOffice ? null : parsedEnd,
      time: checkinTime,
      photoName,
      faceVerified,
    });
  };

  const handlePastSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!pastReason.trim()) return;
    const formattedDate = new Date(`${pastDate}T12:00:00`).toLocaleDateString('en-US', {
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
      {/* Main Check-In & Odometer Card */}
      <section className="xl:col-span-7 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-light-outline-variant pb-4">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Field Check-In &amp; Odometer Log
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Biometric face lock, device GPS guardrail, and mileage conveyance capture.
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
                  {item.name} ({item.territory})
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Device GPS Guardrail Toggle */}
        <div
          className={`p-4 rounded-md border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            emp.gpsEnabled
              ? 'bg-success-container border-success/40 text-on-success-container'
              : 'bg-light-error-container border-light-error text-light-on-error-container'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {emp.gpsEnabled ? (
              <MapPin className="w-5 h-5 text-success shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <MapPinOff className="w-5 h-5 text-light-error shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div>
              <p className="font-title text-title-md">
                {emp.gpsEnabled
                  ? `Device GPS Enabled · ${emp.coords}`
                  : 'Employee App Locked · Device GPS Disabled'}
              </p>
              <p className="font-body text-body-md opacity-90">
                {emp.gpsEnabled
                  ? `Inside geo-fence perimeter for ${emp.territory} territory.`
                  : 'Disabling GPS triggers an immediate Admin Alert Banner and prevents check-in.'}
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

        <form onSubmit={handleCheckInSubmit} className="flex flex-col gap-4">
          {/* Face Verification Box */}
          <div className="p-4 rounded-md bg-light-surface-container-low border border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-sm bg-light-surface-container flex items-center justify-center border border-light-outline-variant shrink-0">
                {faceVerified ? (
                  <CheckCircle2 className="w-6 h-6 text-success" aria-hidden="true" />
                ) : (
                  <Camera className="w-6 h-6 text-light-on-surface-variant" aria-hidden="true" />
                )}
              </div>
              <div>
                <p className="font-title text-title-md text-light-on-surface">
                  Face Biometric Verification
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {faceVerified
                    ? `Identity matched for ${emp.name} · Liveness confirmed`
                    : 'Run quick selfie match before marking field attendance.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={!emp.gpsEnabled}
              onClick={() => setFaceVerified((v) => !v)}
              className="px-3 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface hover:bg-light-surface-container disabled:opacity-50 whitespace-nowrap"
            >
              {faceVerified ? 'Verified' : 'Verify Face'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Check-In Time (24h)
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

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-light-outline-variant">
            {!emp.gpsEnabled && (
              <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-error mr-auto">
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>Re-enable GPS to unlock check-in</span>
              </span>
            )}
            <button
              type="submit"
              disabled={!emp.gpsEnabled}
              className="px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary border border-light-outline font-label text-label-lg hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              Submit Verified Check-In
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
    </div>
  );
}
