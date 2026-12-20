import { useState } from 'react';
import {
  CalendarCheck2,
  Fingerprint,
  LayoutDashboard,
  LocateFixed,
  LogOut,
  Menu,
  ReceiptText,
  ShieldCheck,
  Truck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { BRAND_LOGO_URL } from '../data/seed';
import type { NavSection } from '../types/ops';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  pendingLeavesCount: number;
  pendingExpensesCount: number;
  activeGpsCount: number;
  employeesCount: number;
  userName: string;
  userEmail: string;
  onLogout: () => void;
}

export function Sidebar({
  activeSection,
  onSelectSection,
  pendingLeavesCount,
  pendingExpensesCount,
  activeGpsCount,
  employeesCount,
  userName,
  userEmail,
  onLogout,
}: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  const handleNav = (section: NavSection) => {
    onSelectSection(section);
    setMobileOpen(false);
  };

  const navItemClass = (section: NavSection) =>
    `w-full flex items-center justify-between gap-2 px-3 py-2 rounded-sm font-label text-label-lg transition-colors duration-state-change whitespace-nowrap ${
      activeSection === section
        ? 'bg-light-primary-container text-light-on-primary-container'
        : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
    }`;

  return (
    <aside className="w-full lg:w-60 shrink-0 bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant lg:min-h-screen flex flex-col justify-between">
      <div className="p-5 flex flex-col gap-6">
        {/* Brand Mark */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => handleNav('overview')}
            className="flex flex-col gap-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm"
          >
            {!logoFailed ? (
              <img
                src={BRAND_LOGO_URL}
                alt="Dreamz Services"
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className="h-8 w-auto object-contain object-left"
              />
            ) : (
              <span className="font-headline text-headline-md text-light-primary tracking-tight leading-none">
                Dreamz Services
              </span>
            )}
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Field Ops &amp; Payroll
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-sm border border-light-outline-variant text-light-on-surface"
            aria-label="Toggle navigation"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-[18px] h-[18px]" /> : <Menu className="w-[18px] h-[18px]" />}
          </button>
        </div>

        {/* Primary Navigation */}
        <nav
          aria-label="Main navigation"
          className={`${mobileOpen ? 'flex' : 'hidden'} lg:flex flex-col gap-1`}
        >
          <span className="px-3 pt-1 pb-1 font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
            Admin Panel
          </span>

          <button type="button" onClick={() => handleNav('overview')} className={navItemClass('overview')}>
            <span className="flex items-center gap-2.5 min-w-0">
              <LayoutDashboard className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span className="truncate">Admin Overview</span>
            </span>
          </button>

          <button type="button" onClick={() => handleNav('employees')} className={navItemClass('employees')}>
            <span className="flex items-center gap-2.5 min-w-0">
              <Users className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span className="truncate">Employees</span>
            </span>
            <span
              className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-light-surface-container-high text-light-on-surface font-mono text-mono-sm tabular-nums shrink-0"
              aria-label={`${employeesCount} employees`}
            >
              {employeesCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNav('permissions')}
            className={navItemClass('permissions')}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <ShieldCheck className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span className="truncate">Sub-Users &amp; Access</span>
            </span>
          </button>

          <button type="button" onClick={() => handleNav('shipments')} className={navItemClass('shipments')}>
            <span className="flex items-center gap-2.5 min-w-0">
              <Truck className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span className="truncate">Shipment Booking</span>
            </span>
          </button>

          <div className="my-2 border-t border-light-outline-variant" />

          <span className="px-3 pt-1 pb-1 font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
            Employee Operations
          </span>

          <button type="button" onClick={() => handleNav('checkin')} className={navItemClass('checkin')}>
            <span className="flex items-center gap-2.5 min-w-0">
              <Fingerprint className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span className="truncate">Check-In &amp; Odometer</span>
            </span>
          </button>

          <button type="button" onClick={() => handleNav('gps')} className={navItemClass('gps')}>
            <span className="flex items-center gap-2.5 min-w-0">
              <LocateFixed className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span className="truncate">Live GPS</span>
            </span>
            <span
              className="font-mono text-mono-sm text-light-secondary tabular-nums shrink-0"
              aria-label={`${activeGpsCount} active`}
            >
              {activeGpsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNav('attendance')}
            className={navItemClass('attendance')}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <CalendarCheck2 className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span className="truncate">Attendance &amp; Leaves</span>
            </span>
            <span
              role="status"
              className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-light-primary text-light-on-primary font-mono text-mono-sm tabular-nums shrink-0"
            >
              {pendingLeavesCount}
            </span>
          </button>

          <button type="button" onClick={() => handleNav('expenses')} className={navItemClass('expenses')}>
            <span className="flex items-center gap-2.5 min-w-0">
              <ReceiptText className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span className="truncate">Expenses</span>
            </span>
            <span
              role="status"
              className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-light-surface-container-high text-light-on-surface font-mono text-mono-sm tabular-nums shrink-0"
            >
              {pendingExpensesCount}
            </span>
          </button>

          <button type="button" onClick={() => handleNav('payroll')} className={navItemClass('payroll')}>
            <span className="flex items-center gap-2.5 min-w-0">
              <Wallet className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span className="truncate">Salary &amp; Payroll</span>
            </span>
          </button>

          <div className="lg:hidden mt-2 pt-2 border-t border-light-outline-variant flex items-center justify-between gap-2 px-2">
            <div className="min-w-0">
              <p className="font-title text-title-md text-light-on-surface truncate">{userName}</p>
              <p className="font-label text-label-sm text-light-on-surface-variant truncate">
                {userEmail}
              </p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-sm hover:bg-light-error-container hover:border-light-error hover:text-light-on-error-container shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </nav>
      </div>

      {/* Admin Profile Footer + Logout */}
      <div className="hidden lg:flex flex-col gap-3 p-4 border-t border-light-outline-variant bg-light-surface-container-low">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-full bg-light-secondary text-light-on-secondary flex items-center justify-center font-label text-label-md shrink-0">
            AD
          </div>
          <div className="min-w-0">
            <p className="font-title text-title-md text-light-on-surface truncate">{userName}</p>
            <p className="font-label text-label-sm text-light-on-surface-variant truncate">
              {userEmail}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-error-container hover:border-light-error hover:text-light-on-error-container transition-colors"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}
