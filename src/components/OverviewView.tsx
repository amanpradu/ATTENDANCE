import { useEffect, useState } from 'react';
import {
  CalendarX2,
  Eye,
  EyeOff,
  Fuel,
  IndianRupee,
  KeyRound,
  Paperclip,
  Plus,
  Save,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import type {
  ConveyanceType,
  Employee,
  EmployeeCategory,
  EmployeeStatus,
  ExpenseClaim,
  LeaveRequest,
  PastAttendanceRequest,
  TaskStatus,
} from '../types/ops';
import { formatCurrency, formatCurrencyWhole } from '../utils/format';
import { TerritoryMap } from './TerritoryMap';

interface OverviewViewProps {
  employees: Employee[];
  leaves: LeaveRequest[];
  pastAttendance: PastAttendanceRequest[];
  expenses: ExpenseClaim[];
  selectedEmpId: string;
  onSelectEmp: (id: string) => void;
  searchQuery: string;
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
  onOpenTaskModal: () => void;
  onOpenAddEmployeeModal: () => void;
  onCycleTaskStatus: (empId: string, taskId: string, nextStatus: TaskStatus) => void;
  onReviewLeave: (id: string, decision: 'approved' | 'declined') => void;
  onReviewPastAttendance: (id: string, decision: 'approved' | 'declined') => void;
  onReviewExpense: (id: string, decision: 'approved' | 'declined') => void;
  onUploadExpenseReceipt: (id: string, fileName: string) => void;
  totalPayrollAccrued: number;
  onDutyCountTotal: number;
}

const AVATAR_TONES: Record<Employee['avatarTone'], string> = {
  secondary: 'bg-light-secondary-container text-light-on-secondary-container',
  warning: 'bg-warning-container text-on-warning-container',
  error: 'bg-light-error-container text-light-on-error-container',
  neutral: 'bg-light-surface-container text-light-on-surface-variant',
};

function getStatusStyles(status: EmployeeStatus) {
  switch (status) {
    case 'on-duty':
      return {
        wrap: 'bg-success-container text-on-success-container',
        dot: 'bg-success',
      };
    case 'late':
      return {
        wrap: 'bg-warning-container text-on-warning-container',
        dot: 'bg-warning',
      };
    case 'geo-mismatch':
      return {
        wrap: 'bg-light-error-container text-light-on-error-container',
        dot: 'bg-light-error',
      };
    case 'on-leave':
    default:
      return {
        wrap: 'bg-light-secondary-container text-light-on-secondary-container',
        dot: 'bg-light-secondary',
      };
  }
}

function getTaskTypeClass(type: string) {
  if (type === 'Pickup') return 'bg-light-secondary-container text-light-on-secondary-container';
  if (type === 'Delivery') return 'bg-light-primary-container text-light-on-primary-container';
  return 'bg-light-surface-container-high text-light-on-surface';
}

function getTaskStatusClass(status: TaskStatus) {
  if (status === 'In Progress') return 'bg-warning-container text-on-warning-container';
  if (status === 'Blocked') return 'bg-light-error-container text-light-on-error-container';
  if (status === 'Completed') return 'bg-success-container text-on-success-container';
  return 'bg-light-surface-container-high text-light-on-surface';
}

function nextTaskStatus(current: TaskStatus): TaskStatus {
  if (current === 'Pending') return 'In Progress';
  if (current === 'In Progress') return 'Completed';
  if (current === 'Blocked') return 'In Progress';
  return 'Pending';
}

export function OverviewView({
  employees,
  leaves,
  pastAttendance,
  expenses,
  selectedEmpId,
  onSelectEmp,
  searchQuery,
  onSaveRateCategory,
  onUpdateEmployeeCredentials,
  onOpenTaskModal,
  onOpenAddEmployeeModal,
  onCycleTaskStatus,
  onReviewLeave,
  onReviewPastAttendance,
  onReviewExpense,
  onUploadExpenseReceipt,
  totalPayrollAccrued,
  onDutyCountTotal,
}: OverviewViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | EmployeeStatus>('all');
  const [approvalTab, setApprovalTab] = useState<'leaves' | 'past-attendance' | 'expenses'>(
    'leaves'
  );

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
  const [showCredPassword, setShowCredPassword] = useState<boolean>(false);
  const [credBusy, setCredBusy] = useState<boolean>(false);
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
  }, [selectedEmp?.id, selectedEmp?.category, selectedEmp?.conveyance, selectedEmp?.rate, selectedEmp?.email, selectedEmp?.phone]);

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

  const query = searchQuery.trim().toLowerCase();
  const filteredEmployees = employees.filter((emp) => {
    const matchesStatus = statusFilter === 'all' || emp.status === statusFilter;
    const matchesQuery =
      !query ||
      `${emp.name} ${emp.roleShort} ${emp.territory} ${emp.statusLabel} ${emp.lockLine}`
        .toLowerCase()
        .includes(query);
    return matchesStatus && matchesQuery;
  });

  const pendingLeaves = leaves.filter((l) => l.status === 'pending');
  const pendingPastAtt = pastAttendance.filter((p) => p.status === 'pending');
  const pendingExpenses = expenses.filter((e) => e.status === 'pending');

  const openExpensesTotal = pendingExpenses.reduce((sum, e) => sum + e.amount, 0);
  const sickCount = pendingLeaves.filter((l) => l.type === 'Sick').length;
  const casualCount = pendingLeaves.filter((l) => l.type === 'Casual').length;
  const emergencyCount = pendingLeaves.filter((l) => l.type === 'Emergency').length;

  const leaveBreakdown = [
    sickCount ? `${sickCount} sick` : null,
    casualCount ? `${casualCount} casual` : null,
    emergencyCount ? `${emergencyCount} emergency` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const verifiedPct =
    employees.length > 0 ? ((onDutyCountTotal / employees.length) * 100).toFixed(1) : '0.0';
  const inspStyle = selectedEmp ? getStatusStyles(selectedEmp.status) : null;

  const filterButtons: { id: 'all' | EmployeeStatus; label: string }[] = [
    { id: 'all', label: `All (${employees.length})` },
    { id: 'on-duty', label: 'On Duty' },
    { id: 'late', label: 'Late' },
    { id: 'on-leave', label: 'On Leave' },
    { id: 'geo-mismatch', label: 'Geo-Alert' },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Top 4-Metric Operational Pulse */}
      <section
        aria-label="Operational summary"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <article className="h-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-label-md text-light-on-surface-variant">
              On-Duty Field Staff
            </h2>
            <UserCheck className="w-[18px] h-[18px] text-light-secondary" aria-hidden="true" />
          </header>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {onDutyCountTotal} / {employees.length}
            </span>
            <span className="font-mono text-mono-sm text-success tabular-nums">
              {employees.length > 0 ? `${verifiedPct}% verified` : 'Fresh panel'}
            </span>
          </div>
        </article>

        <article className="h-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-label-md text-light-on-surface-variant">
              Pending Leave Requests
            </h2>
            <CalendarX2 className="w-[18px] h-[18px] text-warning" aria-hidden="true" />
          </header>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {pendingLeaves.length}
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              {leaveBreakdown || 'None pending'}
            </span>
          </div>
        </article>

        <article className="h-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-label-md text-light-on-surface-variant">
              Open Expense Claims
            </h2>
            <Fuel className="w-[18px] h-[18px] text-light-primary" aria-hidden="true" />
          </header>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {formatCurrency(openExpensesTotal)}
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              {pendingExpenses.length} pending
            </span>
          </div>
        </article>

        <article className="h-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-label-md text-light-on-surface-variant">
              Dec Payroll Accrued
            </h2>
            <IndianRupee className="w-[18px] h-[18px] text-success" aria-hidden="true" />
          </header>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {formatCurrencyWhole(totalPayrollAccrued)}
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              Payout Dec 31
            </span>
          </div>
        </article>
      </section>

      {/* Split-Screen Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column: Workforce Ledger + Pending Approvals */}
        <div className="xl:col-span-7 flex flex-col gap-6">
          {/* Workforce Ledger */}
          <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Field Workforce Ledger
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {employees.length === 0
                    ? 'No employees added yet. Add your first employee to begin tracking.'
                    : 'Select a rep to inspect live GPS route, expenses, and salary breakdown.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenAddEmployeeModal}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-light-primary text-light-on-primary font-label text-label-sm hover:opacity-90 whitespace-nowrap"
                >
                  <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add Employee</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by status">
              {filterButtons.map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setStatusFilter(btn.id)}
                  className={`px-2.5 py-1 rounded-sm font-label text-label-sm transition-colors duration-state-change whitespace-nowrap ${
                    statusFilter === btn.id
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>

            {employees.length === 0 ? (
              <div className="rounded-md border border-dashed border-light-outline-variant bg-light-surface-container-low p-10 text-center flex flex-col items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-light-primary-container text-light-on-primary-container flex items-center justify-center">
                  <UserPlus className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="max-w-sm">
                  <h3 className="font-title text-title-md text-light-on-surface">
                    Your panel is fresh and empty
                  </h3>
                  <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                    Add your first employee with contact and address details. You can configure conveyance in Employees and salary in Salary &amp; Payroll.
                  </p>
                </div>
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
              <div className="w-full overflow-x-auto rounded-md border border-light-outline-variant bg-light-surface-container-lowest">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                      <th scope="col" className="py-3 px-3 font-label text-label-md text-light-on-surface-variant">
                        Employee
                      </th>
                      <th scope="col" className="py-3 px-2.5 font-label text-label-md text-light-on-surface-variant">
                        Status
                      </th>
                      <th scope="col" className="py-3 px-2.5 font-label text-label-md text-light-on-surface-variant">
                        Check-In (24h) &amp; Lock
                      </th>
                      <th
                        scope="col"
                        className="py-3 px-2.5 font-label text-label-md text-light-on-surface-variant text-right"
                      >
                        Conveyance
                      </th>
                      <th
                        scope="col"
                        className="py-3 px-3 font-label text-label-md text-light-on-surface-variant text-right"
                      >
                        Accrued Pay
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {filteredEmployees.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-8 px-4 text-center font-body text-body-md text-light-on-surface-variant"
                        >
                          No field staff match your current filter or search.
                        </td>
                      </tr>
                    ) : (
                      filteredEmployees.map((emp) => {
                        const isSelected = selectedEmp?.id === emp.id;
                        const style = getStatusStyles(emp.status);
                        const lockColor =
                          emp.status === 'geo-mismatch'
                            ? 'text-light-error'
                            : emp.status === 'on-leave'
                              ? 'text-light-on-surface-variant'
                              : 'text-success';

                        return (
                          <tr
                            key={emp.id}
                            onClick={() => onSelectEmp(emp.id)}
                            aria-selected={isSelected}
                            className={`cursor-pointer transition-colors duration-state-change ${
                              isSelected
                                ? 'bg-light-primary-container/50 hover:bg-light-primary-container/60'
                                : 'hover:bg-light-surface-container-low'
                            }`}
                          >
                            <td className="py-3.5 px-3">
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
                                  <span className="font-label text-label-sm text-light-on-surface-variant block truncate">
                                    {emp.roleShort}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-2.5">
                              <span
                                role="status"
                                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm font-label text-label-sm whitespace-nowrap ${style.wrap}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
                                <span>{emp.statusLabel}</span>
                              </span>
                            </td>
                            <td className="py-3.5 px-2.5">
                              <span
                                className={`font-mono text-mono-sm tabular-nums block whitespace-nowrap ${
                                  emp.status === 'geo-mismatch' || emp.status === 'on-leave'
                                    ? 'text-light-on-surface-variant'
                                    : 'text-light-on-surface'
                                }`}
                              >
                                {emp.checkinLine}
                              </span>
                              <span className={`font-label text-label-sm block whitespace-nowrap ${lockColor}`}>
                                {emp.gpsEnabled ? emp.lockLine : 'Device GPS Off · App Locked'}
                              </span>
                            </td>
                            <td className="py-3.5 px-2.5 text-right">
                              <span
                                className={`font-mono text-mono-sm tabular-nums ${
                                  emp.conveyanceTotal === 0
                                    ? 'text-light-on-surface-variant'
                                    : 'text-light-on-surface'
                                }`}
                              >
                                {formatCurrency(emp.conveyanceTotal)}
                              </span>
                            </td>
                            <td className="py-3.5 px-3 text-right">
                              <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                                {formatCurrency(emp.netPay)}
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

          {/* Pending Approvals Queue */}
          <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-light-outline-variant pb-3">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Pending Approvals
              </h2>
              <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Approval queues">
                <button
                  type="button"
                  role="tab"
                  aria-selected={approvalTab === 'leaves'}
                  onClick={() => setApprovalTab('leaves')}
                  className={`px-3 py-1.5 rounded-sm font-label text-label-md transition-colors whitespace-nowrap ${
                    approvalTab === 'leaves'
                      ? 'bg-light-primary-container text-light-on-primary-container'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  Leave Requests ({pendingLeaves.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={approvalTab === 'past-attendance'}
                  onClick={() => setApprovalTab('past-attendance')}
                  className={`px-3 py-1.5 rounded-sm font-label text-label-md transition-colors whitespace-nowrap ${
                    approvalTab === 'past-attendance'
                      ? 'bg-light-primary-container text-light-on-primary-container'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  Past Attendance ({pendingPastAtt.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={approvalTab === 'expenses'}
                  onClick={() => setApprovalTab('expenses')}
                  className={`px-3 py-1.5 rounded-sm font-label text-label-md transition-colors whitespace-nowrap ${
                    approvalTab === 'expenses'
                      ? 'bg-light-primary-container text-light-on-primary-container'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  Expense Claims ({pendingExpenses.length})
                </button>
              </div>
            </div>

            {approvalTab === 'leaves' && (
              <div className="flex flex-col divide-y divide-light-outline-variant">
                {pendingLeaves.length === 0 ? (
                  <p className="py-5 font-body text-body-md text-light-on-surface-variant text-center">
                    No pending leave requests.
                  </p>
                ) : (
                  pendingLeaves.map((leave) => (
                    <div
                      key={leave.id}
                      className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-0.5">
                          <p className="font-title text-title-md text-light-on-surface">
                            {leave.title}
                          </p>
                          {leave.retroactive && leave.retroLabel && (
                            <span className="px-2 py-0.5 rounded-sm bg-warning-container text-on-warning-container font-label text-label-sm">
                              {leave.retroLabel}
                            </span>
                          )}
                        </div>
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          {leave.details}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onReviewLeave(leave.id, 'declined')}
                          className="px-3 py-1.5 rounded-sm border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low"
                        >
                          Decline
                        </button>
                        <button
                          type="button"
                          onClick={() => onReviewLeave(leave.id, 'approved')}
                          className="px-3 py-1.5 rounded-sm bg-success-container text-on-success-container font-label text-label-md hover:opacity-90"
                        >
                          Approve
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {approvalTab === 'past-attendance' && (
              <div className="flex flex-col divide-y divide-light-outline-variant">
                {pendingPastAtt.length === 0 ? (
                  <p className="py-5 font-body text-body-md text-light-on-surface-variant text-center">
                    No pending manual past-day attendance requests.
                  </p>
                ) : (
                  pendingPastAtt.map((req) => (
                    <div
                      key={req.id}
                      className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-0.5">
                          <p className="font-title text-title-md text-light-on-surface">
                            {req.title}
                          </p>
                          <span className="px-2 py-0.5 rounded-sm bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                            Admin / Authorized Approver
                          </span>
                        </div>
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          {req.reason}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onReviewPastAttendance(req.id, 'declined')}
                          className="px-3 py-1.5 rounded-sm border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low"
                        >
                          Decline
                        </button>
                        <button
                          type="button"
                          onClick={() => onReviewPastAttendance(req.id, 'approved')}
                          className="px-3 py-1.5 rounded-sm bg-success-container text-on-success-container font-label text-label-md hover:opacity-90"
                        >
                          Approve
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {approvalTab === 'expenses' && (
              <div className="flex flex-col divide-y divide-light-outline-variant">
                {pendingExpenses.length === 0 ? (
                  <p className="py-5 font-body text-body-md text-light-on-surface-variant text-center">
                    No pending expense claims.
                  </p>
                ) : (
                  pendingExpenses.map((claim) => (
                    <div
                      key={claim.id}
                      className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-title text-title-md text-light-on-surface">
                          {claim.title}
                        </p>
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          {claim.details}
                          {claim.uploadedFile ? ` · File: ${claim.uploadedFile}` : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                          {formatCurrency(claim.amount)}
                        </span>
                        <label className="px-2.5 py-1.5 rounded-sm border border-light-outline-variant text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low cursor-pointer whitespace-nowrap">
                          <span>{claim.uploadedFile ? 'Replace' : 'Upload Receipt'}</span>
                          <input
                            type="file"
                            accept="image/*,.pdf"
                            className="sr-only"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) onUploadExpenseReceipt(claim.id, file.name);
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => onReviewExpense(claim.id, 'declined')}
                          className="px-3 py-1.5 rounded-sm border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low"
                        >
                          Decline
                        </button>
                        <button
                          type="button"
                          onClick={() => onReviewExpense(claim.id, 'approved')}
                          className="px-3 py-1.5 rounded-sm bg-success-container text-on-success-container font-label text-label-md hover:opacity-90"
                        >
                          Approve
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Live GPS & Payroll Inspector */}
        <aside
          className="xl:col-span-5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-5"
          aria-label="Employee GPS and Salary Inspector"
        >
          {!selectedEmp || !inspStyle ? (
            <div className="py-12 px-4 text-center flex flex-col items-center gap-3">
              <span className="font-label text-label-sm text-light-secondary">
                Live GPS &amp; Payroll Inspector
              </span>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                No Employee Selected
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-xs">
                Once you add an employee, their live territory map, odometer rate editor, assigned tasks, and salary breakdown will appear here.
              </p>
              <button
                type="button"
                onClick={onOpenAddEmployeeModal}
                className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-90"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>Add Employee</span>
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3 border-b border-light-outline-variant pb-4">
                <div className="min-w-0">
                  <span className="font-label text-label-sm text-light-secondary block mb-1">
                    Live GPS &amp; Payroll Inspector
                  </span>
                  <h2 className="font-headline text-headline-md text-light-on-surface truncate">
                    {selectedEmp.name}
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant truncate">
                    {selectedEmp.role}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm font-label text-label-sm shrink-0 whitespace-nowrap ${inspStyle.wrap}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${inspStyle.dot}`} aria-hidden="true" />
                  <span>{selectedEmp.gpsEnabled ? selectedEmp.badge : 'GPS Off · Locked'}</span>
                </span>
              </div>

              <TerritoryMap employee={selectedEmp} />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant">
                  <span className="font-label text-label-sm text-light-on-surface-variant block mb-1">
                    24h Check-In &amp; Lock
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface tabular-nums block">
                    {selectedEmp.checkinDetail}
                  </span>
                  <span
                    className={`font-label text-label-sm block mt-0.5 ${
                      selectedEmp.status === 'geo-mismatch'
                        ? 'text-light-error'
                        : selectedEmp.status === 'on-leave'
                          ? 'text-light-on-surface-variant'
                          : 'text-success'
                    }`}
                  >
                    {selectedEmp.zone}
                  </span>
                </div>
                <div className="p-3.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant">
                  <span className="font-label text-label-sm text-light-on-surface-variant block mb-1">
                    Odometer &amp; Conveyance
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface tabular-nums block">
                    {selectedEmp.expenseSummary}
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant block mt-0.5">
                    {selectedEmp.expenseNote}
                  </span>
                </div>
              </div>

              <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-title text-title-md text-light-on-surface">
                    Category &amp; Fixed Petrol/km Rate
                  </h3>
                  <span className="px-2 py-0.5 rounded-sm bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                    Admin / Authorized Sub-User
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Employee Category
                    </span>
                    <select
                      value={categoryDraft}
                      onChange={(e) => setCategoryDraft(e.target.value as EmployeeCategory)}
                      className="px-2.5 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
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
                      className="px-2.5 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                    >
                      <option value="Petrol Two-Wheeler">Petrol Two-Wheeler</option>
                      <option value="Petrol Scooter">Petrol Scooter</option>
                      <option value="Four-Wheeler / Van">Four-Wheeler / Van</option>
                      <option value="Electric Two-Wheeler">Electric Two-Wheeler</option>
                      <option value="Public Transit / Fixed">Public Transit / Fixed</option>
                    </select>
                  </label>
                </div>

                <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Fixed Petrol / Conveyance Rate (₹/km)
                    </span>
                    <input
                      type="number"
                      step="0.50"
                      min="0"
                      value={rateDraft}
                      onChange={(e) => setRateDraft(e.target.value)}
                      className="w-32 px-2.5 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-90 whitespace-nowrap"
                  >
                    <Save className="w-4 h-4" aria-hidden="true" />
                    <span>Save Rate &amp; Category</span>
                  </button>
                </div>
              </div>

              <div className="rounded-md border border-light-outline-variant p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-title text-title-md text-light-on-surface">
                    Assigned Field Tasks
                  </h3>
                  <button
                    type="button"
                    onClick={onOpenTaskModal}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-light-primary-container text-light-on-primary-container font-label text-label-sm hover:opacity-90 transition-opacity whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>New Task</span>
                  </button>
                </div>

                <div className="flex flex-col divide-y divide-light-outline-variant">
                  {selectedEmp.tasks.length === 0 ? (
                    <p className="py-2 font-body text-body-md text-light-on-surface-variant">
                      No active tasks assigned today.
                    </p>
                  ) : (
                    selectedEmp.tasks.map((task) => (
                      <div
                        key={task.id}
                        className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <span
                              className={`px-1.5 py-0.5 rounded-sm font-label text-label-sm ${getTaskTypeClass(task.type)}`}
                            >
                              {task.type}
                            </span>
                            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                              Due {task.due}
                            </span>
                          </div>
                          <p className="font-body text-body-md text-light-on-surface">{task.title}</p>
                          <p className="font-label text-label-sm text-light-on-surface-variant">
                            {task.location}
                          </p>
                          {task.attachment && (
                            <span className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface-variant">
                              <Paperclip className="w-3 h-3" aria-hidden="true" />
                              <span className="truncate max-w-[180px]">{task.attachment}</span>
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          title="Click to cycle task status"
                          onClick={() =>
                            onCycleTaskStatus(selectedEmp.id, task.id, nextTaskStatus(task.status))
                          }
                          className={`px-2 py-0.5 rounded-sm font-label text-label-sm shrink-0 hover:opacity-85 transition-opacity whitespace-nowrap ${getTaskStatusClass(task.status)}`}
                        >
                          {task.status}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-md border border-light-outline-variant p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-title text-title-md text-light-on-surface">
                    Dec Salary Breakdown
                  </h3>
                  <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                    {selectedEmp.workingDays}
                  </span>
                </div>
                <div className="flex flex-col gap-2 text-body-md">
                  <div className="flex items-center justify-between">
                    <span className="text-light-on-surface-variant">Base Salary (Pro-rated)</span>
                    <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                      {formatCurrency(selectedEmp.basePay)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-light-on-surface-variant">Overtime Pay (After 8h)</span>
                    <span className="font-mono text-mono-sm text-light-secondary tabular-nums">
                      +{formatCurrency(selectedEmp.overtimePay)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-light-on-surface-variant">Field &amp; Beat Allowance</span>
                    <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                      {formatCurrency(selectedEmp.allowance)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-light-on-surface-variant">Odometer Conveyance &amp; Claims</span>
                    <span className="font-mono text-mono-sm text-success tabular-nums">
                      +{formatCurrency(selectedEmp.reimb)}
                    </span>
                  </div>
                  <div className="pt-2.5 mt-1 border-t border-light-outline-variant flex items-center justify-between">
                    <span className="font-title text-title-md text-light-on-surface">Net Payable</span>
                    <span className="font-headline text-headline-md text-light-primary tabular-nums">
                      {formatCurrency(selectedEmp.netPay)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-light-secondary" aria-hidden="true" />
                    <h3 className="font-title text-title-md text-light-on-surface">
                      Employee Portal Login
                    </h3>
                  </div>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant truncate max-w-[200px]">
                    {selectedEmp.email || 'Not configured'}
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                      New Password
                    </span>
                    <div className="relative">
                      <input
                        type={showCredPassword ? 'text' : 'password'}
                        value={credPasswordDraft}
                        onChange={(e) => setCredPasswordDraft(e.target.value)}
                        placeholder="Min 6 chars"
                        className="w-full pl-2.5 pr-8 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCredPassword((prev) => !prev)}
                        aria-label={showCredPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-on-surface p-0.5"
                      >
                        {showCredPassword ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </label>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={credBusy}
                    onClick={handleSaveCredentials}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-light-secondary text-light-on-secondary font-label text-label-sm hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
                  >
                    <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{credBusy ? 'Saving...' : 'Save & Resend Confirmation'}</span>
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
