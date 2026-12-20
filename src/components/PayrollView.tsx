import { useState } from 'react';
import { Check, Download, Pencil, Play, Wallet, X } from 'lucide-react';
import type { Employee, PayrollRun } from '../types/ops';
import { downloadCsv, formatCurrency, formatCurrencyWhole } from '../utils/format';

interface PayrollViewProps {
  employees: Employee[];
  payrollRuns: PayrollRun[];
  totalPayrollAccrued: number;
  onRunPayroll: () => void;
  onSaveSalary: (
    empId: string,
    basePay: number,
    allowance: number,
    overtimePay: number
  ) => void;
}

export function PayrollView({
  employees,
  payrollRuns,
  totalPayrollAccrued,
  onRunPayroll,
  onSaveSalary,
}: PayrollViewProps) {
  const [editingEmpId, setEditingEmpId] = useState<string | null>(null);
  const [baseDraft, setBaseDraft] = useState<string>('0');
  const [overtimeDraft, setOvertimeDraft] = useState<string>('0');
  const [allowanceDraft, setAllowanceDraft] = useState<string>('0');

  const sampleTotal = employees.reduce((sum, e) => sum + e.netPay, 0);
  const sampleOtTotal = employees.reduce((sum, e) => sum + e.overtimePay, 0);
  const sampleReimbTotal = employees.reduce((sum, e) => sum + e.reimb, 0);

  const startEdit = (emp: Employee) => {
    setEditingEmpId(emp.id);
    setBaseDraft(String(emp.basePay));
    setOvertimeDraft(String(emp.overtimePay));
    setAllowanceDraft(String(emp.allowance));
  };

  const cancelEdit = () => {
    setEditingEmpId(null);
  };

  const commitEdit = (empId: string) => {
    const base = Math.max(0, Number.parseFloat(baseDraft || '0') || 0);
    const overtime = Math.max(0, Number.parseFloat(overtimeDraft || '0') || 0);
    const allowance = Math.max(0, Number.parseFloat(allowanceDraft || '0') || 0);
    onSaveSalary(empId, base, allowance, overtime);
    setEditingEmpId(null);
  };

  const exportPayslips = () => {
    downloadCsv(
      'dreamz-payroll-dec-2026.csv',
      [
        'Employee',
        'Email',
        'Mobile',
        'City',
        'Pin Code',
        'Working Days',
        'Base Pay (₹)',
        'Overtime (₹)',
        'Allowance (₹)',
        'Conveyance & Claims (₹)',
        'Net Payable (₹)',
      ],
      employees.map((e) => [
        e.name,
        e.email || '',
        e.phone || '',
        e.city || e.territory,
        e.pinCode || '',
        e.workingDays,
        e.basePay.toFixed(2),
        e.overtimePay.toFixed(2),
        e.allowance.toFixed(2),
        e.reimb.toFixed(2),
        e.netPay.toFixed(2),
      ])
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {/* KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch">
        <article className="h-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Dec 2026 Total Cycle ({employees.length} staff)
            </span>
            <Wallet className="w-[18px] h-[18px] text-success" aria-hidden="true" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {formatCurrencyWhole(totalPayrollAccrued)}
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant">Payout Dec 31</span>
          </div>
        </article>

        <article className="h-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Overtime Accrued (Tracked Cohort)
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-headline-lg text-light-secondary tabular-nums">
              {formatCurrency(sampleOtTotal)}
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant">After 8h/day</span>
          </div>
        </article>

        <article className="h-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Conveyance &amp; Claims (Tracked)
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-headline-lg text-success tabular-nums">
              {formatCurrency(sampleReimbTotal)}
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant">
              Total {formatCurrency(sampleTotal)}
            </span>
          </div>
        </article>
      </section>

      {/* Payroll Ledger */}
      <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              December Salary &amp; Conveyance Sheet
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Set monthly Base Pay, Overtime, and Allowance for each onboarded employee here. Approved claims &amp; petrol/km conveyance add automatically.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={exportPayslips}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-light-secondary" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={onRunPayroll}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-primary text-light-on-primary border border-light-outline font-label text-label-md hover:opacity-90 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Run Dec Payroll</span>
            </button>
          </div>
        </div>

        <div className="w-full overflow-x-auto rounded-md border border-light-outline-variant">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                <th className="py-3 px-3 font-label text-label-md text-light-on-surface-variant">
                  Employee
                </th>
                <th className="py-3 px-2.5 font-label text-label-md text-light-on-surface-variant text-right">
                  Base (₹)
                </th>
                <th className="py-3 px-2.5 font-label text-label-md text-light-on-surface-variant text-right">
                  Overtime (₹)
                </th>
                <th className="py-3 px-2.5 font-label text-label-md text-light-on-surface-variant text-right">
                  Allowance (₹)
                </th>
                <th className="py-3 px-2.5 font-label text-label-md text-light-on-surface-variant text-right">
                  Claims / km
                </th>
                <th className="py-3 px-3 font-label text-label-md text-light-on-surface-variant text-right">
                  Net Payable
                </th>
                <th className="py-3 px-3 font-label text-label-md text-light-on-surface-variant text-right">
                  Salary
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {employees.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-8 px-4 text-center font-body text-body-md text-light-on-surface-variant"
                  >
                    No employees added yet. Add employees in the Employees section to configure salary and calculate payroll.
                  </td>
                </tr>
              ) : (
                employees.map((emp) => {
                  const isEditing = editingEmpId === emp.id;
                  const previewNet = isEditing
                    ? Math.max(0, Number.parseFloat(baseDraft || '0') || 0) +
                      Math.max(0, Number.parseFloat(overtimeDraft || '0') || 0) +
                      Math.max(0, Number.parseFloat(allowanceDraft || '0') || 0) +
                      emp.reimb
                    : emp.netPay;
                  const salaryUnset = emp.basePay === 0 && emp.allowance === 0;

                  return (
                    <tr key={emp.id} className="hover:bg-light-surface-container-low/60">
                      <td className="py-3.5 px-3">
                        <p className="font-title text-title-md text-light-on-surface">{emp.name}</p>
                        <p className="font-label text-label-sm text-light-on-surface-variant">
                          {emp.city || emp.territory}
                          {emp.pinCode ? ` (${emp.pinCode})` : ''} · {formatCurrency(emp.rate)}/km
                        </p>
                      </td>
                      <td className="py-3.5 px-2.5 text-right font-mono text-mono-sm text-light-on-surface tabular-nums">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            step="100"
                            aria-label={`Base pay for ${emp.name}`}
                            value={baseDraft}
                            onChange={(e) => setBaseDraft(e.target.value)}
                            className="w-24 px-2 py-1 text-right rounded-sm border border-light-primary bg-light-surface-container-lowest font-mono text-mono-sm tabular-nums focus:outline-none"
                          />
                        ) : (
                          formatCurrency(emp.basePay)
                        )}
                      </td>
                      <td className="py-3.5 px-2.5 text-right font-mono text-mono-sm text-light-secondary tabular-nums">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            step="50"
                            aria-label={`Overtime pay for ${emp.name}`}
                            value={overtimeDraft}
                            onChange={(e) => setOvertimeDraft(e.target.value)}
                            className="w-20 px-2 py-1 text-right rounded-sm border border-light-primary bg-light-surface-container-lowest font-mono text-mono-sm tabular-nums focus:outline-none"
                          />
                        ) : (
                          `+${formatCurrency(emp.overtimePay)}`
                        )}
                      </td>
                      <td className="py-3.5 px-2.5 text-right font-mono text-mono-sm text-light-on-surface tabular-nums">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            step="100"
                            aria-label={`Allowance for ${emp.name}`}
                            value={allowanceDraft}
                            onChange={(e) => setAllowanceDraft(e.target.value)}
                            className="w-24 px-2 py-1 text-right rounded-sm border border-light-primary bg-light-surface-container-lowest font-mono text-mono-sm tabular-nums focus:outline-none"
                          />
                        ) : (
                          formatCurrency(emp.allowance)
                        )}
                      </td>
                      <td className="py-3.5 px-2.5 text-right font-mono text-mono-sm text-success tabular-nums">
                        +{formatCurrency(emp.reimb)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-mono-md font-medium text-light-primary tabular-nums">
                        {formatCurrency(previewNet)}
                      </td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => commitEdit(emp.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-light-primary text-light-on-primary font-label text-label-sm hover:opacity-90"
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Save</span>
                            </button>
                            <button
                              type="button"
                              onClick={cancelEdit}
                              aria-label="Cancel salary edit"
                              className="p-1 rounded-sm border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEdit(emp)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-sm font-label text-label-sm whitespace-nowrap ${
                              salaryUnset
                                ? 'bg-warning-container text-on-warning-container hover:opacity-90'
                                : 'border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
                            }`}
                          >
                            <Pencil className="w-3 h-3" aria-hidden="true" />
                            <span>{salaryUnset ? 'Set Salary' : 'Edit'}</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Run History */}
      <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3">
        <h2 className="font-headline text-headline-md text-light-on-surface">
          Payroll Batch History
        </h2>
        <div className="flex flex-col divide-y divide-light-outline-variant">
          {payrollRuns.length === 0 ? (
            <p className="py-5 text-center font-body text-body-md text-light-on-surface-variant">
              No payroll batches have been run yet.
            </p>
          ) : (
            payrollRuns.map((run) => (
              <div
                key={run.id}
                className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <p className="font-title text-title-md text-light-on-surface">{run.cycle}</p>
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    {run.runAt} · {run.employeeCount} employees · Initiated by {run.initiatedBy}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                    {formatCurrencyWhole(run.totalAmount)}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-sm font-label text-label-sm ${
                      run.status === 'Processed'
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-warning-container text-on-warning-container'
                    }`}
                  >
                    {run.status}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
