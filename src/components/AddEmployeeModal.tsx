import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  MessageSquare,
  Phone,
  UserPlus,
  X,
} from 'lucide-react';
import type { ConveyanceType, Employee, EmployeeCategory } from '../types/ops';
import { getInitials } from '../utils/format';

export interface NotifyOptions {
  sendEmail: boolean;
}

interface AddEmployeeModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (
    employee: Employee,
    password: string,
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
  const [tempPassword, setTempPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [sendEmail, setSendEmail] = useState(true);
  const [roleTitle, setRoleTitle] = useState('Field Representative');
  const [territory, setTerritory] = useState('North');
  const [category, setCategory] = useState<EmployeeCategory>('Field Staff');
  const [conveyance, setConveyance] = useState<ConveyanceType>('Petrol Two-Wheeler');
  const [rate, setRate] = useState('3.50');
  const [basePay, setBasePay] = useState('25000');
  const [allowance, setAllowance] = useState('3000');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return;
    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      setError('Please enter a valid 10-digit mobile number (e.g. 9876543210 or +919876543210).');
      return;
    }
    if (!loginEmail.trim()) {
      setError('Please enter a login email for the employee portal.');
      return;
    }
    if (tempPassword.length < 6) {
      setError('Temporary password must be at least 6 characters long.');
      return;
    }

    const numericRate = Math.max(0, Number.parseFloat(rate || '0'));
    const numericBase = Math.max(0, Number.parseFloat(basePay || '0'));
    const numericAllowance = Math.max(0, Number.parseFloat(allowance || '0'));
    const pin = PIN_POSITIONS[Math.floor(Math.random() * PIN_POSITIONS.length)];
    const netPay = Number((numericBase + numericAllowance).toFixed(2));
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedEmail = loginEmail.trim().toLowerCase();
    const trimmedRole = roleTitle.trim() || 'Field Staff';
    const trimmedTerritory = territory.trim() || 'Central';

    const newEmployee: Employee = {
      id: `emp-${Date.now()}`,
      email: trimmedEmail,
      phone: trimmedPhone,
      initials: getInitials(trimmedName),
      avatarTone: 'secondary',
      name: trimmedName,
      roleShort: `${trimmedRole} · ${trimmedTerritory}`,
      role: `${trimmedRole} · ${trimmedTerritory} Territory`,
      territory: trimmedTerritory,
      status: 'on-duty',
      statusLabel: 'On Duty',
      category,
      conveyance,
      rate: Number(numericRate.toFixed(2)),
      badge: 'Geo-Verified',
      checkinLine: 'Not checked in',
      lockLine: 'Pending first check-in',
      conveyanceTotal: 0,
      coords: 'Awaiting first GPS ping',
      ping: 'Just added',
      distanceKm: 0,
      battery: '—',
      signal: '—',
      checkinDetail: '—',
      zone: `${trimmedTerritory} Territory`,
      odometerStart: null,
      odometerEnd: null,
      expenseSummary: '—',
      expenseNote:
        category === 'Office / Hub Staff'
          ? 'Office / Hub Staff · No odometer required'
          : `Fixed Rate · ₹${numericRate.toFixed(2)}/km (${conveyance})`,
      basePay: numericBase,
      overtimePay: 0,
      allowance: numericAllowance,
      reimb: 0,
      netPay,
      workingDays: '0 / 22 Working Days',
      pinX: pin.x,
      pinY: pin.y,
      routePath: pin.route,
      gpsEnabled: true,
      leaveBalance: { sick: 8, casual: 6 },
      tasks: [],
    };

    setSubmitting(true);
    try {
      const result = await onAdd(newEmployee, tempPassword, {
        sendEmail,
      });
      if (!result.ok) {
        setError(result.error || 'Could not register employee login credentials.');
        return;
      }
      setName('');
      setPhone('');
      setLoginEmail('');
      setTempPassword('');
      setSendEmail(true);
      setRoleTitle('Field Representative');
      setTerritory('North');
      setRate('3.50');
      setBasePay('25000');
      setAllowance('3000');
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
              Workforce Setup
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Full Name</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Amit Verma"
                className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Role / Designation</span>
              <input
                type="text"
                required
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder="e.g. Field Executive"
                className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Territory</span>
              <select
                value={territory}
                onChange={(e) => setTerritory(e.target.value)}
                className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              >
                <option value="North">North</option>
                <option value="South">South</option>
                <option value="East">East</option>
                <option value="West">West</option>
                <option value="Central">Central</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Employee Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as EmployeeCategory)}
                className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              >
                <option value="Field Staff">Field Staff (Odometer Mandatory)</option>
                <option value="Courier Rider">Courier Rider (Odometer Mandatory)</option>
                <option value="Office / Hub Staff">Office / Hub Staff (No Odometer)</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Conveyance Type</span>
              <select
                value={conveyance}
                onChange={(e) => setConveyance(e.target.value as ConveyanceType)}
                className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              >
                <option value="Petrol Two-Wheeler">Petrol Two-Wheeler</option>
                <option value="Petrol Scooter">Petrol Scooter</option>
                <option value="Four-Wheeler / Van">Four-Wheeler / Van</option>
                <option value="Electric Two-Wheeler">Electric Two-Wheeler</option>
                <option value="Public Transit / Fixed">Public Transit / Fixed</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Petrol/km Rate (₹)</span>
              <input
                type="number"
                step="0.50"
                min="0"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Monthly Base Pay (₹)</span>
              <input
                type="number"
                step="100"
                min="0"
                value={basePay}
                onChange={(e) => setBasePay(e.target.value)}
                className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Field Allowance (₹)</span>
              <input
                type="number"
                step="100"
                min="0"
                value={allowance}
                onChange={(e) => setAllowance(e.target.value)}
                className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>
          </div>

          <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-3.5 flex flex-col gap-3">
            <div className="flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-light-secondary" aria-hidden="true" />
              <span className="font-title text-title-md text-light-on-surface">
                Employee Portal Login &amp; Onboarding Alerts
              </span>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">
                Mobile Number
              </span>
              <div className="relative">
                <Phone
                  className="w-3.5 h-3.5 text-light-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210 or +919876543210"
                  className="w-full pl-8 pr-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </div>
              <span className="font-label text-label-sm text-light-on-surface-variant">
                10-digit Indian numbers automatically format with +91.
              </span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">Login Email</span>
                <div className="relative">
                  <Mail
                    className="w-3.5 h-3.5 text-light-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="amit@dreamzservices.in"
                    className="w-full pl-8 pr-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">
                  Temporary Password
                </span>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={tempPassword}
                    onChange={(e) => setTempPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="w-full pl-3 pr-9 py-2 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-on-surface p-0.5"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>
            </div>

            <div className="pt-1 border-t border-light-outline-variant flex flex-wrap items-center gap-x-4 gap-y-2">
              <label className="inline-flex items-center gap-2 font-label text-label-sm text-light-on-surface cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                  className="accent-light-primary w-3.5 h-3.5"
                />
                <MessageSquare className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
                <span>Send login confirmation email to the employee</span>
              </label>
            </div>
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
              <span>{submitting ? 'Creating...' : 'Add Employee'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
