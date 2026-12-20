import { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  IndianRupee,
  KeyRound,
  MapPin,
  Save,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type { ConveyanceType, Employee, EmployeeCategory } from '../types/ops';
import { formatCurrency, formatCurrencyWhole } from '../utils/format';

interface EmployeesViewProps {
  employees: Employee[];
  selectedEmpId: string;
  onSelectEmp: (id: string) => void;
  searchQuery: string;
  onOpenAddEmployeeModal: () => void;
  onSaveRateCategory: (
    empId: string,
    category: EmployeeCategory,
    conveyance: ConveyanceType,
    rate: number
  ) => void;
  onUpdateEmployeeCredentials: (
    empId: string,
    email: string,
    password: string,
    phone?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteEmployee: (empId: string) => void;
}

const AVATAR_TONES: Record<Employee['avatarTone'], string> = {
  secondary: 'bg-light-secondary-container text-light-on-secondary-container',
  warning: 'bg-warning-container text-on-warning-container',
  error: 'bg-light-error-container text-light-on-error-container',
  neutral: 'bg-light-surface-container text-light-on-surface-variant',
};

export function EmployeesView({
  employees,
  selectedEmpId,
  onSelectEmp,
  searchQuery,
  onOpenAddEmployeeModal,
  onSaveRateCategory,
  onUpdateEmployeeCredentials,
  onDeleteEmployee,
}: EmployeesViewProps) {
  const [territoryFilter, setTerritoryFilter] = useState<string>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const selectedEmp = employees.find((e) => e.id === selectedEmpId) ?? employees[0] ?? null;

  const [categoryDraft, setCategoryDraft] = useState<EmployeeCategory>(
    selectedEmp?.category ?? 'Field Staff'
  );
  const [conveyanceDraft, setConveyanceDraft] = useState<ConveyanceType>(
    selectedEmp?.conveyance ?? 'Petrol Two-Wheeler'
  );
  const [rateDraft, setRateDraft] = useState<string>(
    selectedEmp ? selectedEmp.rate.toFixed(2) : '3.50'
  );
  const [credEmailDraft, setCredEmailDraft] = useState<string>(selectedEmp?.email ?? '');
  const [credPhoneDraft, setCredPhoneDraft] = useState<string>(selectedEmp?.phone ?? '');
  const [credPasswordDraft, setCredPasswordDraft] = useState<string>('');
  const [showCredPassword, setShowCredPassword] = useState(false);
  const [credBusy, setCredBusy] = useState(false);
  const [credError, setCredError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedEmp) return;
    setCategoryDraft(selectedEmp.category);
    setConveyanceDraft(selectedEmp.conveyance);
    setRateDraft(selectedEmp.rate.toFixed(2));
    setCredEmailDraft(selectedEmp.email ?? '');
    setCredPhoneDraft(selectedEmp.phone ?? '');
    setCredPasswordDraft('');
    setCredError(null);
    setConfirmDeleteId(null);
  }, [selectedEmp?.id, selectedEmp?.category, selectedEmp?.conveyance, selectedEmp?.rate, selectedEmp?.email, selectedEmp?.phone]);

  const query = searchQuery.trim().toLowerCase();
  const availableCities = Array.from(
    new Set(employees.map((e) => (e.city || e.territory || '').trim()).filter(Boolean))
  );
  const filteredEmployees = employees.filter((emp) => {
    const empCity = (emp.city || emp.territory || '').trim();
    const matchesTerritory = territoryFilter === 'all' || empCity === territoryFilter;
    const matchesQuery =
      !query ||
      `${emp.name} ${emp.email || ''} ${emp.phone || ''} ${emp.address || ''} ${emp.pinCode || ''} ${empCity} ${emp.role} ${emp.category}`
        .toLowerCase()
        .includes(query);
    return matchesTerritory && matchesQuery;
  });

  const activeCount = employees.filter((e) => e.status === 'on-duty' || e.status === 'late').length;
  const loginsReadyCount = employees.filter((e) => Boolean(e.email && e.credentialToken)).length;
  const totalBasePayroll = employees.reduce((sum, e) => sum + e.basePay + e.allowance, 0);

  const handleSaveCredentials = async () => {
    if (!selectedEmp) return;
    setCredError(null);
    if (!credEmailDraft.trim()) {
      setCredError('Enter an employee login email.');
      return;
    }
    if (credPasswordDraft.length < 6) {
      setCredError('Password must be at least 6 characters.');
      return;
    }
    setCredBusy(true);
    try {
      const res = await onUpdateEmployeeCredentials(
        selectedEmp.id,
        credEmailDraft.trim().toLowerCase(),
        credPasswordDraft,
        credPhoneDraft.trim()
      );
      if (!res.ok) {
        setCredError(res.error || 'Could not update credentials.');
        return;
      }
      setCredPasswordDraft('');
    } finally {
      setCredBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* KPI Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Total Employees
            </span>
            <Users className="w-[18px] h-[18px] text-light-primary" aria-hidden="true" />
          </div>
          <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {employees.length}
          </span>
        </article>

        <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Active / On Duty
            </span>
            <UserCheck className="w-[18px] h-[18px] text-success" aria-hidden="true" />
          </div>
          <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {activeCount}
          </span>
        </article>

        <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Portal Logins Ready
            </span>
            <KeyRound className="w-[18px] h-[18px] text-light-secondary" aria-hidden="true" />
          </div>
          <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {loginsReadyCount} / {employees.length}
          </span>
        </article>

        <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Monthly Base + Allowance
            </span>
            <IndianRupee className="w-[18px] h-[18px] text-success" aria-hidden="true" />
          </div>
          <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {formatCurrencyWhole(totalBasePayroll)}
          </span>
        </article>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Directory Table */}
        <section className="xl:col-span-7 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Employee Directory
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Add employees, assign Employee Portal logins, and configure petrol/km rates.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAddEmployeeModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-primary text-light-on-primary border border-light-outline font-label text-label-md hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              <span>Add Employee</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by city">
            {['all', ...availableCities].map((cityItem) => (
              <button
                key={cityItem}
                type="button"
                onClick={() => setTerritoryFilter(cityItem)}
                className={`px-2.5 py-1 rounded-sm font-label text-label-sm transition-colors whitespace-nowrap ${
                  territoryFilter === cityItem
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {cityItem === 'all' ? `All (${employees.length})` : cityItem}
              </button>
            ))}
          </div>

          {employees.length === 0 ? (
            <div className="rounded-md border border-dashed border-light-outline-variant bg-light-surface-container-low p-10 text-center flex flex-col items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-light-primary-container text-light-on-primary-container flex items-center justify-center">
                <UserPlus className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-title text-title-md text-light-on-surface">
                No employees added yet
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-sm">
                Onboard your first employee with their contact and address details. You can configure conveyance here and monthly salary in the Salary &amp; Payroll tab.
              </p>
              <button
                type="button"
                onClick={onOpenAddEmployeeModal}
                className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-primary text-light-on-primary border border-light-outline font-label text-label-md hover:opacity-90"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>Add First Employee</span>
              </button>
            </div>
          ) : (
            <div className="w-full overflow-x-auto rounded-md border border-light-outline-variant">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                    <th className="py-3 px-3 font-label text-label-md text-light-on-surface-variant">
                      Employee &amp; Contact
                    </th>
                    <th className="py-3 px-2.5 font-label text-label-md text-light-on-surface-variant">
                      City / PIN
                    </th>
                    <th className="py-3 px-2.5 font-label text-label-md text-light-on-surface-variant text-right">
                      Conveyance
                    </th>
                    <th className="py-3 px-3 font-label text-label-md text-light-on-surface-variant text-right">
                      Salary
                    </th>
                    <th className="py-3 px-3 font-label text-label-md text-light-on-surface-variant">
                      Portal Login
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {filteredEmployees.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-8 text-center font-body text-body-md text-light-on-surface-variant"
                      >
                        No employees match your filter.
                      </td>
                    </tr>
                  ) : (
                    filteredEmployees.map((emp) => {
                      const isSelected = selectedEmp?.id === emp.id;
                      return (
                        <tr
                          key={emp.id}
                          onClick={() => onSelectEmp(emp.id)}
                          aria-selected={isSelected}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-light-primary-container/50 hover:bg-light-primary-container/60'
                              : 'hover:bg-light-surface-container-low'
                          }`}
                        >
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`w-8 h-8 rounded-full flex items-center justify-center font-label text-label-sm shrink-0 ${AVATAR_TONES[emp.avatarTone]}`}
                              >
                                {emp.initials}
                              </span>
                              <div className="min-w-0">
                                <span className="font-title text-title-md text-light-on-surface block truncate">
                                  {emp.name}
                                </span>
                                <span className="font-mono text-mono-sm text-light-on-surface-variant block truncate">
                                  {emp.email || 'No login email'}
                                </span>
                                {emp.phone && (
                                  <span className="font-mono text-mono-sm text-light-secondary block truncate">
                                    {emp.phone}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-2.5">
                            <span className="font-body text-body-md text-light-on-surface block">
                              {emp.city || emp.territory}
                            </span>
                            {emp.pinCode && (
                              <span className="font-mono text-mono-sm text-light-on-surface-variant block">
                                {emp.pinCode}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-2.5 text-right font-mono text-mono-sm text-light-on-surface tabular-nums">
                            {emp.rate > 0 ? `₹${emp.rate.toFixed(2)}/km` : 'Not set'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-mono-sm text-light-on-surface tabular-nums">
                            {emp.basePay + emp.allowance > 0
                              ? formatCurrency(emp.basePay + emp.allowance)
                              : 'Not set'}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-sm font-label text-label-sm whitespace-nowrap ${
                                emp.email && emp.credentialToken
                                  ? 'bg-success-container text-on-success-container'
                                  : 'bg-warning-container text-on-warning-container'
                              }`}
                            >
                              {emp.email && emp.credentialToken ? 'Active' : 'Needs Setup'}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right Panel: Selected Employee Details & Login */}
        <aside className="xl:col-span-5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-5">
          {!selectedEmp ? (
            <div className="py-12 px-4 text-center flex flex-col items-center gap-3">
              <span className="font-label text-label-sm text-light-secondary">
                Employee Settings
              </span>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                No Employee Selected
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-xs">
                Add an employee or select one from the directory to manage their portal login, petrol/km rate, and category.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3 border-b border-light-outline-variant pb-4">
                <div className="min-w-0">
                  <span className="font-label text-label-sm text-light-secondary block mb-1">
                    Employee Settings
                  </span>
                  <h2 className="font-headline text-headline-md text-light-on-surface truncate">
                    {selectedEmp.name}
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant truncate">
                    {selectedEmp.role}
                  </p>
                </div>
                {confirmDeleteId === selectedEmp.id ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteEmployee(selectedEmp.id);
                        setConfirmDeleteId(null);
                      }}
                      className="px-2.5 py-1.5 rounded-sm bg-light-error text-light-on-primary font-label text-label-sm"
                    >
                      Confirm Remove
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2.5 py-1.5 rounded-sm border border-light-outline-variant font-label text-label-sm text-light-on-surface"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(selectedEmp.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-sm border border-light-outline-variant text-light-error font-label text-label-sm hover:bg-light-error-container hover:border-light-error shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                )}
              </div>

              {/* Address & Location Details */}
              <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col gap-2">
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-light-secondary" aria-hidden="true" />
                  <h3 className="font-title text-title-md text-light-on-surface">
                    Address &amp; Location
                  </h3>
                </div>
                <p className="font-body text-body-md text-light-on-surface">
                  {selectedEmp.address || 'Address not entered'}
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-mono-sm text-light-on-surface-variant">
                  <span>City: {selectedEmp.city || selectedEmp.territory}</span>
                  {selectedEmp.pinCode && <span>PIN: {selectedEmp.pinCode}</span>}
                </div>
              </div>

              {/* Portal Login Reset */}
              <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-light-secondary" aria-hidden="true" />
                    <h3 className="font-title text-title-md text-light-on-surface">
                      Employee Portal Login
                    </h3>
                  </div>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant truncate max-w-[180px]">
                    {selectedEmp.email || 'Not set'}
                  </span>
                </div>

                {credError && (
                  <p role="alert" className="font-body text-body-md text-light-error">
                    {credError}
                  </p>
                )}

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Mobile Number
                  </span>
                  <input
                    type="tel"
                    value={credPhoneDraft}
                    onChange={(e) => setCredPhoneDraft(e.target.value)}
                    placeholder="9876543210 or +919876543210"
                    className="px-2.5 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-mono text-mono-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Login Email
                  </span>
                  <input
                    type="email"
                    value={credEmailDraft}
                    onChange={(e) => setCredEmailDraft(e.target.value)}
                    placeholder="employee@dreamzservices.in"
                    className="px-2.5 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    New / Reset Password
                  </span>
                  <div className="relative">
                    <input
                      type={showCredPassword ? 'text' : 'password'}
                      value={credPasswordDraft}
                      onChange={(e) => setCredPasswordDraft(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full pl-2.5 pr-8 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCredPassword((prev) => !prev)}
                      aria-label={showCredPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-on-surface p-0.5"
                    >
                      {showCredPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </label>

                <button
                  type="button"
                  disabled={credBusy}
                  onClick={handleSaveCredentials}
                  className="self-end inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-sm bg-light-secondary text-light-on-secondary font-label text-label-sm hover:opacity-90 disabled:opacity-50"
                >
                  <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{credBusy ? 'Saving...' : 'Save & Resend Confirmation'}</span>
                </button>
              </div>

              {/* Rate & Category */}
              <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col gap-3">
                <h3 className="font-title text-title-md text-light-on-surface">
                  Category &amp; Fixed Petrol/km Rate
                </h3>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Employee Category
                  </span>
                  <select
                    value={categoryDraft}
                    onChange={(e) => setCategoryDraft(e.target.value as EmployeeCategory)}
                    className="px-2.5 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md"
                  >
                    <option value="Field Staff">Field Staff (Odometer Mandatory)</option>
                    <option value="Courier Rider">Courier Rider (Odometer Mandatory)</option>
                    <option value="Office / Hub Staff">Office / Hub Staff (No Odometer)</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Conveyance Type
                  </span>
                  <select
                    value={conveyanceDraft}
                    onChange={(e) => setConveyanceDraft(e.target.value as ConveyanceType)}
                    className="px-2.5 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md"
                  >
                    <option value="Petrol Two-Wheeler">Petrol Two-Wheeler</option>
                    <option value="Petrol Scooter">Petrol Scooter</option>
                    <option value="Four-Wheeler / Van">Four-Wheeler / Van</option>
                    <option value="Electric Two-Wheeler">Electric Two-Wheeler</option>
                    <option value="Public Transit / Fixed">Public Transit / Fixed</option>
                  </select>
                </label>

                <div className="flex items-end justify-between gap-3 pt-1">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Rate (₹/km)
                    </span>
                    <input
                      type="number"
                      step="0.50"
                      min="0"
                      value={rateDraft}
                      onChange={(e) => setRateDraft(e.target.value)}
                      className="w-28 px-2.5 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-md text-light-on-surface tabular-nums"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      onSaveRateCategory(
                        selectedEmp.id,
                        categoryDraft,
                        conveyanceDraft,
                        Math.max(0, Number.parseFloat(rateDraft || '0'))
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-90"
                  >
                    <Save className="w-4 h-4" aria-hidden="true" />
                    <span>Save Rate</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
