import { useState, type FormEvent } from 'react';
import { UserPlus, X } from 'lucide-react';
import type { ConveyanceType, Employee, EmployeeCategory } from '../types/ops';
import { getInitials } from '../utils/format';

interface AddEmployeeModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (employee: Employee) => void;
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
  const [roleTitle, setRoleTitle] = useState('Field Representative');
  const [territory, setTerritory] = useState('North');
  const [category, setCategory] = useState<EmployeeCategory>('Field Staff');
  const [conveyance, setConveyance] = useState<ConveyanceType>('Petrol Two-Wheeler');
  const [rate, setRate] = useState('0.45');
  const [basePay, setBasePay] = useState('2500');
  const [allowance, setAllowance] = useState('250');

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const numericRate = Math.max(0, Number.parseFloat(rate || '0'));
    const numericBase = Math.max(0, Number.parseFloat(basePay || '0'));
    const numericAllowance = Math.max(0, Number.parseFloat(allowance || '0'));
    const pin = PIN_POSITIONS[Math.floor(Math.random() * PIN_POSITIONS.length)];
    const netPay = Number((numericBase + numericAllowance).toFixed(2));
    const trimmedName = name.trim();
    const trimmedRole = roleTitle.trim() || 'Field Staff';
    const trimmedTerritory = territory.trim() || 'Central';

    const newEmployee: Employee = {
      id: `emp-${Date.now()}`,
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
          : `Fixed Rate · $${numericRate.toFixed(2)}/km (${conveyance})`,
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

    onAdd(newEmployee);
    setName('');
    setRoleTitle('Field Representative');
    setTerritory('North');
    setRate('0.45');
    setBasePay('2500');
    setAllowance('250');
    onClose();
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
              <span className="font-label text-label-sm text-light-on-surface">Petrol/km Rate ($)</span>
              <input
                type="number"
                step="0.05"
                min="0"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Monthly Base Pay ($)</span>
              <input
                type="number"
                step="10"
                min="0"
                value={basePay}
                onChange={(e) => setBasePay(e.target.value)}
                className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Field Allowance ($)</span>
              <input
                type="number"
                step="10"
                min="0"
                value={allowance}
                onChange={(e) => setAllowance(e.target.value)}
                className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              <span>Add Employee</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
