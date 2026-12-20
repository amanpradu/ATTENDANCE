import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Building2,
  Mail,
  MapPin,
  Phone,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import type { Employee } from '../types/ops';
import { getInitials } from '../utils/format';
import { getCityDefaultCoords } from '../utils/geo';

export interface NotifyOptions {
  sendEmail: boolean;
}

interface AddEmployeeModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (
    employee: Employee,
    notify: NotifyOptions
  ) => Promise<{ ok: boolean; error?: string }>;
}

const PIN_POSITIONS = [
  { x: 215, y: 96, route: 'M95 148 L155 122 L215 96' },
  { x: 135, y: 122, route: 'M55 162 L95 140 L135 122' },
  { x: 268, y: 74, route: 'M145 130 L210 100 L268 74' },
  { x: 315, y: 145, route: 'M218 164 L270 154 L315 145' },
  { x: 170, y: 80, route: 'M95 104 L132 92 L170 80' },
  { x: 290, y: 58, route: 'M192 98 L244 76 L290 58' },
];

export function AddEmployeeModal({ open, onClose, onAdd }: AddEmployeeModalProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [address, setAddress] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [city, setCity] = useState('');
  const [sendEmail, setSendEmail] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedEmail = loginEmail.trim().toLowerCase();
    const trimmedAddress = address.trim();
    const cleanedPin = pinCode.replace(/\D/g, '').slice(0, 6);
    const trimmedCity = city.trim();

    if (!trimmedName) {
      setError('Please enter the employee name.');
      return;
    }
    const phoneDigits = trimmedPhone.replace(/\D/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      setError('Please enter a valid 10-digit mobile number (e.g. 9876543210 or +919876543210).');
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid employee email ID.');
      return;
    }
    if (!trimmedAddress) {
      setError('Please enter the employee address.');
      return;
    }
    if (!/^\d{6}$/.test(cleanedPin)) {
      setError('Please enter a valid 6-digit Pin Code.');
      return;
    }
    if (!trimmedCity) {
      setError('Please enter the city.');
      return;
    }

    const pin = PIN_POSITIONS[Math.floor(Math.random() * PIN_POSITIONS.length)];
    const empId = `emp-${Date.now()}`;
    const cityCoords = getCityDefaultCoords(trimmedCity, empId);

    const newEmployee: Employee = {
      id: empId,
      email: trimmedEmail,
      phone: trimmedPhone,
      address: trimmedAddress,
      pinCode: cleanedPin,
      city: trimmedCity,
      initials: getInitials(trimmedName),
      avatarTone: 'secondary',
      name: trimmedName,
      roleShort: `${trimmedCity} · ${cleanedPin}`,
      role: `${trimmedCity} · PIN ${cleanedPin}`,
      territory: trimmedCity,
      status: 'on-duty',
      statusLabel: 'On Duty',
      category: 'Field Staff',
      conveyance: 'Petrol Two-Wheeler',
      rate: 0,
      badge: 'Face Pending',
      checkinLine: 'Not punched in',
      lockLine: 'Face enrollment pending',
      conveyanceTotal: 0,
      coords: 'Awaiting first live GPS ping',
      ping: 'Just added',
      distanceKm: 0,
      battery: '—',
      signal: '—',
      checkinDetail: '—',
      zone: `${trimmedCity} (${cleanedPin})`,
      odometerStart: null,
      odometerEnd: null,
      expenseSummary: '—',
      expenseNote: 'Conveyance not configured yet',
      basePay: 0,
      overtimePay: 0,
      allowance: 0,
      reimb: 0,
      netPay: 0,
      workingDays: '0 / 22 Working Days',
      pinX: pin.x,
      pinY: pin.y,
      routePath: pin.route,
      gpsEnabled: true,
      lat: cityCoords.lat,
      lng: cityCoords.lng,
      isTrackingLive: false,
      geofenceLat: null,
      geofenceLng: null,
      geofenceRadiusM: 300,
      geofenceStatus: 'unset',
      faceEnrolled: false,
      punchStatus: 'not-punched',
      gpsTrail: [],
      leaveBalance: { sick: 8, casual: 6 },
      tasks: [],
    };

    setSubmitting(true);
    try {
      const result = await onAdd(newEmployee, { sendEmail });
      if (!result.ok) {
        setError(result.error || 'Could not onboard employee.');
        return;
      }
      setName('');
      setPhone('');
      setLoginEmail('');
      setAddress('');
      setPinCode('');
      setCity('');
      setSendEmail(true);
      setError(null);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-light-on-surface/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-employee-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-6 flex flex-col gap-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-light-outline-variant pb-4">
          <div>
            <span className="font-label text-label-sm text-light-secondary block mb-1">
              Employee Onboarding
            </span>
            <h2 id="add-employee-title" className="font-headline text-headline-md text-light-on-surface">
              Add New Employee
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-sm border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low flex items-center justify-center"
            aria-label="Close modal"
          >
            <X className="w-[18px] h-[18px]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {error && (
            <div
              role="alert"
              className="px-3 py-2 rounded-sm bg-light-error-container border border-light-error text-light-on-error-container flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 text-light-error shrink-0 mt-0.5" aria-hidden="true" />
              <span className="font-body text-body-md">{error}</span>
            </div>
          )}

          {/* Section 1: Employee Details */}
          <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col gap-3.5">
            <div className="flex items-center gap-1.5">
              <User className="w-4 h-4 text-light-secondary" aria-hidden="true" />
              <span className="font-title text-title-md text-light-on-surface">
                1. Employee Details
              </span>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Employee Name</span>
              <input
                type="text"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Amit Verma"
                className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">Mobile No</span>
                <div className="relative">
                  <Phone
                    className="w-3.5 h-3.5 text-light-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="tel"
                    required
                    maxLength={20}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full pl-8 pr-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">Email ID</span>
                <div className="relative">
                  <Mail
                    className="w-3.5 h-3.5 text-light-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="email"
                    required
                    maxLength={200}
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="amit@dreamzservices.in"
                    className="w-full pl-8 pr-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </div>
              </label>
            </div>
          </div>

          {/* Section 2: Address Details */}
          <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col gap-3.5">
            <div className="flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-light-secondary" aria-hidden="true" />
              <span className="font-title text-title-md text-light-on-surface">
                2. Address Details
              </span>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Address</span>
              <textarea
                required
                rows={2}
                maxLength={300}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House / Flat No., Street, Locality"
                className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none resize-none"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">Pin Code</span>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  pattern="\d{6}"
                  maxLength={6}
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="110001"
                  className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">City</span>
                <div className="relative">
                  <Building2
                    className="w-3.5 h-3.5 text-light-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. New Delhi"
                    className="w-full pl-8 pr-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </div>
              </label>
            </div>
          </div>

          <div className="flex flex-col gap-2 px-1">
            <label className="inline-flex items-center gap-2 font-label text-label-sm text-light-on-surface cursor-pointer">
              <input
                type="checkbox"
                checked={sendEmail}
                onChange={(e) => setSendEmail(e.target.checked)}
                className="accent-light-primary w-3.5 h-3.5"
              />
              <span>Send onboarding email from noreply@dreamzservices.in</span>
            </label>
            <p className="font-label text-label-sm text-light-on-surface-variant">
              Employees set their own password via Email OTP on Employee Login. Salary and conveyance can be configured separately in the Salary &amp; Payroll and Employees tabs.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-light-outline-variant">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-sm border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-50"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              <span>{submitting ? 'Onboarding...' : 'Add Employee'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
