import { useState, type FormEvent } from 'react';
import { ReceiptText, Upload } from 'lucide-react';
import type { Employee, ExpenseClaim } from '../types/ops';
import { formatCurrency } from '../utils/format';

interface ExpensesViewProps {
  employees: Employee[];
  expenses: ExpenseClaim[];
  onSubmitExpense: (payload: {
    empId: string;
    category: ExpenseClaim['category'];
    title: string;
    amount: number;
    details: string;
    uploadedFile?: string;
  }) => void;
  onUploadReceipt: (id: string, fileName: string) => void;
}

function statusPill(status: 'pending' | 'approved' | 'declined') {
  if (status === 'approved') return 'bg-success-container text-on-success-container';
  if (status === 'declined') return 'bg-light-error-container text-light-on-error-container';
  return 'bg-warning-container text-on-warning-container';
}

export function ExpensesView({
  employees,
  expenses,
  onSubmitExpense,
  onUploadReceipt,
}: ExpensesViewProps) {
  const [empId, setEmpId] = useState(employees[0]?.id ?? 'priya');
  const [category, setCategory] = useState<ExpenseClaim['category']>('Fuel & Tolls');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('42.50');
  const [details, setDetails] = useState('');
  const [uploadedFile, setUploadedFile] = useState<string | undefined>(undefined);

  const pendingTotal = expenses
    .filter((e) => e.status === 'pending')
    .reduce((sum, e) => sum + e.amount, 0);
  const approvedTotal = expenses
    .filter((e) => e.status === 'approved')
    .reduce((sum, e) => sum + e.amount, 0);

  if (employees.length === 0) {
    return (
      <div className="rounded-md bg-light-surface-container-lowest border border-dashed border-light-outline-variant p-12 text-center">
        <h2 className="font-headline text-headline-md text-light-on-surface">No Employees Added Yet</h2>
        <p className="font-body text-body-md text-light-on-surface-variant mt-1">
          Add an employee from Admin Overview first before submitting fuel, toll, or lodging expense claims.
        </p>
      </div>
    );
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Number.parseFloat(amount || '0');
    if (!title.trim() || numericAmount <= 0) return;
    onSubmitExpense({
      empId,
      category,
      title: title.trim(),
      amount: numericAmount,
      details: details.trim() || `${category} claim submitted for review`,
      uploadedFile,
    });
    setTitle('');
    setAmount('42.50');
    setDetails('');
    setUploadedFile(undefined);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <section className="xl:col-span-4 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
        <div className="border-b border-light-outline-variant pb-3">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Submit Expense Claim
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Claims route directly into Admin Approvals and adjust payroll reimbursements.
          </p>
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
                  {item.name} · {item.conveyance}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseClaim['category'])}
                className="px-2.5 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              >
                <option value="Fuel & Tolls">Fuel &amp; Tolls</option>
                <option value="Meals & Parking">Meals &amp; Parking</option>
                <option value="Lodging">Lodging</option>
                <option value="Maintenance">Maintenance</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Amount ($)
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="px-2.5 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Claim Title
            </span>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Highway Toll & Fuel Refill"
              className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Distance / Note
            </span>
            <input
              type="text"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="e.g. 34.5 km logged on North beat"
              className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
          </label>

          <label className="px-3 py-2.5 rounded-sm border border-dashed border-light-outline-variant bg-light-surface-container-low flex items-center justify-between gap-2 cursor-pointer hover:bg-light-surface-container">
            <span className="font-label text-label-sm text-light-on-surface-variant truncate">
              {uploadedFile ? `Attached: ${uploadedFile}` : 'Upload receipt photo or PDF'}
            </span>
            <Upload className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
            <input
              type="file"
              accept="image/*,.pdf"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setUploadedFile(file.name);
              }}
            />
          </label>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90"
          >
            <ReceiptText className="w-4 h-4" aria-hidden="true" />
            <span>Submit Claim</span>
          </button>
        </form>
      </section>

      <section className="xl:col-span-8 flex flex-col gap-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex items-center justify-between">
            <div>
              <p className="font-label text-label-md text-light-on-surface-variant">
                Pending Reimbursement
              </p>
              <p className="font-headline text-headline-lg text-light-on-surface tabular-nums mt-1">
                {formatCurrency(pendingTotal)}
              </p>
            </div>
            <span className="font-mono text-mono-sm text-warning tabular-nums">
              {expenses.filter((e) => e.status === 'pending').length} open
            </span>
          </article>
          <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex items-center justify-between">
            <div>
              <p className="font-label text-label-md text-light-on-surface-variant">
                Approved for Payout
              </p>
              <p className="font-headline text-headline-lg text-light-on-surface tabular-nums mt-1">
                {formatCurrency(approvedTotal)}
              </p>
            </div>
            <span className="font-mono text-mono-sm text-success tabular-nums">
              {expenses.filter((e) => e.status === 'approved').length} approved
            </span>
          </article>
        </div>

        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            All Expense Claims
          </h2>
          <div className="w-full overflow-x-auto rounded-md border border-light-outline-variant">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                  <th className="py-3 px-3 font-label text-label-md text-light-on-surface-variant">
                    Claim
                  </th>
                  <th className="py-3 px-2.5 font-label text-label-md text-light-on-surface-variant">
                    Receipt
                  </th>
                  <th className="py-3 px-2.5 font-label text-label-md text-light-on-surface-variant text-right">
                    Amount
                  </th>
                  <th className="py-3 px-3 font-label text-label-md text-light-on-surface-variant text-right">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {expenses.map((claim) => (
                  <tr key={claim.id} className="hover:bg-light-surface-container-low/60">
                    <td className="py-3.5 px-3">
                      <p className="font-title text-title-md text-light-on-surface">{claim.title}</p>
                      <p className="font-label text-label-sm text-light-on-surface-variant">
                        {claim.date} · {claim.details}
                      </p>
                    </td>
                    <td className="py-3.5 px-2.5">
                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border border-light-outline-variant text-light-on-surface font-mono text-mono-sm cursor-pointer hover:bg-light-surface-container-low whitespace-nowrap">
                        <span>{claim.uploadedFile ? claim.uploadedFile : claim.receiptCode}</span>
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) onUploadReceipt(claim.id, file.name);
                          }}
                        />
                      </label>
                    </td>
                    <td className="py-3.5 px-2.5 text-right font-mono text-mono-md text-light-on-surface tabular-nums">
                      {formatCurrency(claim.amount)}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-sm font-label text-label-sm capitalize ${statusPill(claim.status)}`}
                      >
                        {claim.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
