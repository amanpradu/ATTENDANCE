import { useState, type FormEvent } from 'react';
import { ShieldCheck, UserPlus, Users, X } from 'lucide-react';
import type { SubUser } from '../types/ops';
import { getInitials } from '../utils/format';

interface PermissionsViewProps {
  subUsers: SubUser[];
  searchQuery: string;
  onTogglePermission: (
    userId: string,
    key: keyof SubUser['permissions']
  ) => void;
  onToggleActive: (userId: string) => void;
  onAddSubUser: (user: SubUser) => void;
}

const PERMISSION_META: {
  key: keyof SubUser['permissions'];
  label: string;
  hint: string;
}[] = [
  {
    key: 'approvePastAttendance',
    label: 'Past Attendance',
    hint: 'Approve manual entries',
  },
  {
    key: 'editRates',
    label: 'Petrol/km Rates',
    hint: 'Update conveyance rates',
  },
  {
    key: 'manageExpenses',
    label: 'Expenses',
    hint: 'Approve/decline claims',
  },
  {
    key: 'assignTasks',
    label: 'Assign Tasks',
    hint: 'Dispatch pickups/drops',
  },
  {
    key: 'exportPayroll',
    label: 'Payroll',
    hint: 'View & export payroll',
  },
  {
    key: 'viewLiveGps',
    label: 'Live GPS',
    hint: 'Monitor rep locations',
  },
];

export function PermissionsView({
  subUsers,
  searchQuery,
  onTogglePermission,
  onToggleActive,
  onAddSubUser,
}: PermissionsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [roleTitle, setRoleTitle] = useState('Fleet Dispatcher');
  const [territory, setTerritory] = useState('North & West');

  const query = searchQuery.trim().toLowerCase();
  const filtered = subUsers.filter(
    (u) =>
      !query ||
      `${u.name} ${u.email} ${u.roleTitle} ${u.territory}`.toLowerCase().includes(query)
  );

  const activeCount = subUsers.filter((u) => u.active).length;
  const rateEditorsCount = subUsers.filter((u) => u.active && u.permissions.editRates).length;
  const attendanceApproversCount = subUsers.filter(
    (u) => u.active && u.permissions.approvePastAttendance
  ).length;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    onAddSubUser({
      id: `su-${Date.now()}`,
      name: name.trim(),
      initials: getInitials(name),
      email: email.trim(),
      roleTitle: roleTitle.trim(),
      territory: territory.trim(),
      active: true,
      lastActive: 'Invited just now',
      permissions: {
        approvePastAttendance: true,
        editRates: false,
        manageExpenses: true,
        assignTasks: true,
        exportPayroll: false,
        viewLiveGps: true,
      },
    });
    setName('');
    setEmail('');
    setRoleTitle('Fleet Dispatcher');
    setTerritory('North & West');
    setModalOpen(false);
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch">
        <article className="h-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Active Sub-Users
            </span>
            <Users className="w-[18px] h-[18px] text-light-secondary" aria-hidden="true" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {activeCount} / {subUsers.length}
            </span>
            <span className="font-mono text-mono-sm text-success">RBAC Enforced</span>
          </div>
        </article>

        <article className="h-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Past Attendance Approvers
            </span>
            <ShieldCheck className="w-[18px] h-[18px] text-light-primary" aria-hidden="true" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {attendanceApproversCount}
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant">
              Manual entries
            </span>
          </div>
        </article>

        <article className="h-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Rate &amp; Category Editors
            </span>
            <ShieldCheck className="w-[18px] h-[18px] text-success" aria-hidden="true" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {rateEditorsCount}
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant">
              Petrol/km control
            </span>
          </div>
        </article>
      </section>

      <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Sub-Users &amp; Role Permissions
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Grant or revoke operational access across attendance overrides, conveyance rates, and payroll.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" aria-hidden="true" />
            <span>Add Sub-User</span>
          </button>
        </div>

        <div className="w-full overflow-x-auto rounded-md border border-light-outline-variant">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                <th scope="col" className="py-3 px-3 font-label text-label-md text-light-on-surface-variant">
                  Sub-User
                </th>
                <th scope="col" className="py-3 px-2.5 font-label text-label-md text-light-on-surface-variant">
                  Status
                </th>
                {PERMISSION_META.map((perm) => (
                  <th
                    key={perm.key}
                    scope="col"
                    className="py-3 px-2 font-label text-label-sm text-light-on-surface-variant text-center whitespace-nowrap"
                    title={perm.hint}
                  >
                    {perm.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={2 + PERMISSION_META.length}
                    className="py-8 px-4 text-center font-body text-body-md text-light-on-surface-variant"
                  >
                    No sub-users match your search query.
                  </td>
                </tr>
              ) : (
                filtered.map((user) => (
                  <tr key={user.id} className="hover:bg-light-surface-container-low/60">
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-full bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center font-label text-label-sm shrink-0">
                          {user.initials}
                        </span>
                        <div className="min-w-0">
                          <p className="font-title text-title-md text-light-on-surface truncate">
                            {user.name}
                          </p>
                          <p className="font-label text-label-sm text-light-on-surface-variant truncate">
                            {user.roleTitle} · {user.territory} · {user.lastActive}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-2.5">
                      <button
                        type="button"
                        onClick={() => onToggleActive(user.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm font-label text-label-sm whitespace-nowrap ${
                          user.active
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-light-surface-container text-light-on-surface-variant'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            user.active ? 'bg-success' : 'bg-light-on-surface-variant'
                          }`}
                        />
                        <span>{user.active ? 'Active' : 'Suspended'}</span>
                      </button>
                    </td>
                    {PERMISSION_META.map((perm) => {
                      const enabled = user.permissions[perm.key];
                      return (
                        <td key={perm.key} className="py-3.5 px-2 text-center">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={enabled}
                            aria-label={`${perm.label} for ${user.name}`}
                            onClick={() => onTogglePermission(user.id, perm.key)}
                            className={`px-2.5 py-1 rounded-sm font-mono text-mono-sm border transition-colors ${
                              enabled
                                ? 'bg-light-primary-container border-light-primary/40 text-light-on-primary-container'
                                : 'bg-light-surface border-light-outline-variant text-light-on-surface-variant'
                            }`}
                          >
                            {enabled ? 'Allow' : 'Deny'}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-light-on-surface/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-subuser-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-6 flex flex-col gap-5">
            <div className="flex items-start justify-between gap-3 border-b border-light-outline-variant pb-4">
              <div>
                <span className="font-label text-label-sm text-light-secondary block mb-1">
                  Access Control
                </span>
                <h2 id="add-subuser-title" className="font-headline text-headline-md text-light-on-surface">
                  Add Authorized Sub-User
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 rounded-sm border border-light-outline-variant text-light-on-surface-variant flex items-center justify-center hover:bg-light-surface-container-low"
                aria-label="Close modal"
              >
                <X className="w-[18px] h-[18px]" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Full Name</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Neha Sharma"
                  className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Work Email</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="neha.sharma@dreamzservices.in"
                  className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">Role Title</span>
                  <input
                    type="text"
                    required
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">Territory</span>
                  <input
                    type="text"
                    required
                    value={territory}
                    onChange={(e) => setTerritory(e.target.value)}
                    className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-sm border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90"
                >
                  Create Sub-User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
