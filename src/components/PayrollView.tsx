import { Download, Play, Wallet } from 'lucide-react';
import type { Employee, PayrollRun } from '../types/ops';
import { downloadCsv, formatCurrency, formatCurrencyWhole } from '../utils/format';

interface PayrollViewProps {
  employees: Employee[];
  payrollRuns: PayrollRun[];
  totalPayrollAccrued: number;
  onRunPayroll: () => void;
}

export function PayrollView({
  employees,
  payrollRuns,
  totalPayrollAccrued,
  onRunPayroll,
}: PayrollViewProps) {
  const sampleTotal = employees.reduce((sum, e) => sum + e.netPay, 0);
  const sampleOtTotal = employees.reduce((sum, e) => sum + e.overtimePay, 0);
  const sampleReimbTotal = employees.reduce((sum, e) => sum + e.reimb, 0);

  const exportPayslips = () => {
    downloadCsv(
      'dreamz-payroll-dec-2026.csv',
      [
        'Employee',
        'Email',
        'Mobile',
        'Role',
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
        e.role,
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
              Automatically includes approved expenses, overtime after 8h, and fixed petrol/km rates.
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
                  Base
                </th>
                <th className="py-3 px-2.5 font-label text-label-md text-light-on-surface-variant text-right">
                  Overtime
                </th>
                <th className="py-3 px-2.5 font-label text-label-md text-light-on-surface-variant text-right">
                  Allowance
                </th>
                <th className="py-3 px-2.5 font-label text-label-md text-light-on-surface-variant text-right">
                  Claims / km
                </th>
                <th className="py-3 px-3 font-label text-label-md text-light-on-surface-variant text-right">
                  Net Payable
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {employees.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 px-4 text-center font-body text-body-md text-light-on-surface-variant"
                  >
                    No employees added yet. Add employees in the Employees section to calculate payroll.
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-light-surface-container-low/60">
                    <td className="py-3.5 px-3">
                      <p className="font-title text-title-md text-light-on-surface">{emp.name}</p>
                      <p className="font-label text-label-sm text-light-on-surface-variant">
                        {emp.workingDays} · {formatCurrency(emp.rate)}/km
                      </p>
                    </td>
                    <td className="py-3.5 px-2.5 text-right font-mono text-mono-sm text-light-on-surface tabular-nums">
                      {formatCurrency(emp.basePay)}
                    </td>
                    <td className="py-3.5 px-2.5 text-right font-mono text-mono-sm text-light-secondary tabular-nums">
                      +{formatCurrency(emp.overtimePay)}
                    </td>
                    <td className="py-3.5 px-2.5 text-right font-mono text-mono-sm text-light-on-surface tabular-nums">
                      {formatCurrency(emp.allowance)}
                    </td>
                    <td className="py-3.5 px-2.5 text-right font-mono text-mono-sm text-success tabular-nums">
                      +{formatCurrency(emp.reimb)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-mono-md font-medium text-light-primary tabular-nums">
                      {formatCurrency(emp.netPay)}
                    </td>
                  </tr>
                ))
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
