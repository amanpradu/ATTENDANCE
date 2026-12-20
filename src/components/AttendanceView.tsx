import { useState, type FormEvent } from 'react';
import { CalendarPlus } from 'lucide-react';
import type { Employee, LeaveRequest, PastAttendanceRequest } from '../types/ops';

interface AttendanceViewProps {
  employees: Employee[];
  leaves: LeaveRequest[];
  pastAttendance: PastAttendanceRequest[];
  onSubmitLeave: (payload: {
    empId: string;
    type: 'Sick' | 'Casual' | 'Emergency';
    startDate: string;
    endDate: string;
    reason: string;
    retroactive: boolean;
  }) => void;
}

function statusPill(status: 'pending' | 'approved' | 'declined') {
  if (status === 'approved') return 'bg-success-container text-on-success-container';
  if (status === 'declined') return 'bg-light-error-container text-light-on-error-container';
  return 'bg-warning-container text-on-warning-container';
}

export function AttendanceView({
  employees,
  leaves,
  pastAttendance,
  onSubmitLeave,
}: AttendanceViewProps) {
  const [empId, setEmpId] = useState(employees[0]?.id ?? '');
  const [leaveType, setLeaveType] = useState<'Sick' | 'Casual' | 'Emergency'>('Casual');
  const [startDate, setStartDate] = useState('2026-12-26');
  const [endDate, setEndDate] = useState('2026-12-26');
  const [reason, setReason] = useState('');
  const [retroactive, setRetroactive] = useState(false);

  const selectedEmp = employees.find((e) => e.id === empId) ?? employees[0];

  if (!selectedEmp) {
    return (
      <div className="rounded-md bg-light-surface-container-lowest border border-dashed border-light-outline-variant p-12 text-center">
        <h2 className="font-headline text-headline-md text-light-on-surface">No Employees Added Yet</h2>
        <p className="font-body text-body-md text-light-on-surface-variant mt-1">
          Add an employee from the Employees section to manage leave balances, apply for leaves, and review attendance corrections.
        </p>
      </div>
    );
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;
    onSubmitLeave({
      empId,
      type: leaveType,
      startDate,
      endDate: endDate >= startDate ? endDate : startDate,
      reason: reason.trim(),
      retroactive,
    });
    setReason('');
    setRetroactive(false);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Leave Request Form */}
      <section className="xl:col-span-4 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
        <div className="border-b border-light-outline-variant pb-3">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Apply for Leave
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Requests sync directly into the Admin Pending Approvals queue.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant block">
              Sick Balance
            </span>
            <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
              {selectedEmp.leaveBalance.sick} days
            </span>
          </div>
          <div className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant block">
              Casual Balance
            </span>
            <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
              {selectedEmp.leaveBalance.casual} days
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">Employee</span>
            <select
              value={empId}
              onChange={(e) => setEmpId(e.target.value)}
              className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            >
              {employees.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {item.territory}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">Leave Type</span>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value as 'Sick' | 'Casual' | 'Emergency')}
              className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            >
              <option value="Casual">Casual Leave</option>
              <option value="Sick">Sick Leave</option>
              <option value="Emergency">Emergency Leave</option>
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">From</span>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2.5 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">To</span>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-2.5 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 px-3 py-2 rounded-sm bg-warning-container/60 border border-warning/30 cursor-pointer">
            <input
              type="checkbox"
              checked={retroactive}
              onChange={(e) => setRetroactive(e.target.checked)}
              className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
            />
            <span className="font-label text-label-sm text-on-warning-container">
              Mark as Retroactive / Past-Day Leave
            </span>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">Reason</span>
            <textarea
              rows={2}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Brief reason for supervisor approval..."
              className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
          </label>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90"
          >
            <CalendarPlus className="w-4 h-4" aria-hidden="true" />
            <span>Submit Leave Request</span>
          </button>
        </form>
      </section>

      {/* Right: Leave & Past Attendance History */}
      <div className="xl:col-span-8 flex flex-col gap-6">
        <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Leave Requests Ledger
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              December 2026 cycle · {leaves.filter((l) => l.status === 'pending').length} pending review
            </p>
          </div>
          <div className="flex flex-col divide-y divide-light-outline-variant">
            {leaves.map((lv) => (
              <div
                key={lv.id}
                className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-title text-title-md text-light-on-surface">{lv.title}</p>
                    {lv.retroactive && lv.retroLabel && (
                      <span className="px-2 py-0.5 rounded-sm bg-warning-container text-on-warning-container font-label text-label-sm">
                        {lv.retroLabel}
                      </span>
                    )}
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant">{lv.details}</p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-sm font-label text-label-sm capitalize shrink-0 w-fit ${statusPill(lv.status)}`}
                >
                  {lv.status}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Past-Day Attendance Corrections
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Manual time corrections awaiting or completed by an Authorized Approver.
            </p>
          </div>
          <div className="flex flex-col divide-y divide-light-outline-variant">
            {pastAttendance.map((pa) => (
              <div
                key={pa.id}
                className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <p className="font-title text-title-md text-light-on-surface">{pa.title}</p>
                  <p className="font-body text-body-md text-light-on-surface-variant">{pa.reason}</p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-sm font-label text-label-sm capitalize shrink-0 w-fit ${statusPill(pa.status)}`}
                >
                  {pa.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
