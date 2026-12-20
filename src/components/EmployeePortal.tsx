import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Camera,
  CheckCircle2,
  ClipboardList,
  Cloud,
  CloudOff,
  Crosshair,
  Download,
  IndianRupee,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  MapPinOff,
  Menu,
  Paperclip,
  Radio,
  ReceiptIndianRupee,
  ScanFace,
  ShieldAlert,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { BRAND_LOGO_URL } from '../data/seed';
import { useLiveGpsTracker } from '../hooks/useLiveGpsTracker';
import type {
  Employee,
  ExpenseClaim,
  GpsTrackPoint,
  LeaveRequest,
  PastAttendanceRequest,
  Shipment,
  TaskStatus,
} from '../types/ops';
import { getLocalFaceThumb } from '../utils/faceRecognition';
import { downloadCsv, formatCurrency } from '../utils/format';
import type { CheckInSubmissionPayload } from './CheckInView';
import { FaceVerificationModal } from './FaceVerificationModal';
import { TerritoryMap } from './TerritoryMap';

export type EmployeeNavSection =
  | 'overview'
  | 'checkin'
  | 'tasks'
  | 'attendance'
  | 'expenses'
  | 'payroll';

interface EmployeePortalProps {
  employee: Employee | null;
  userEmail: string;
  userName: string;
  leaves: LeaveRequest[];
  pastAttendance: PastAttendanceRequest[];
  expenses: ExpenseClaim[];
  shipments: Shipment[];
  onToggleGps: (empId: string, enabled: boolean) => void;
  onEnrollFace: (empId: string, descriptor: number[]) => void;
  onRecordGpsPoint: (
    empId: string,
    point: GpsTrackPoint,
    battery?: string,
    signal?: string
  ) => void;
  onSetTrackingLive: (empId: string, active: boolean) => void;
  onSubmitCheckIn: (payload: CheckInSubmissionPayload) => void;
  onSubmitPastAttendance: (payload: {
    empId: string;
    date: string;
    window: string;
    reason: string;
  }) => void;
  onSubmitLeave: (payload: {
    empId: string;
    type: 'Sick' | 'Casual' | 'Emergency';
    startDate: string;
    endDate: string;
    reason: string;
    retroactive: boolean;
  }) => void;
  onSubmitExpense: (payload: {
    empId: string;
    category: ExpenseClaim['category'];
    title: string;
    amount: number;
    details: string;
    uploadedFile?: string;
  }) => void;
  onUploadExpenseReceipt: (id: string, fileName: string) => void;
  onCycleTaskStatus: (empId: string, taskId: string, nextStatus: TaskStatus) => void;
  onLogout: () => void;
  cloudSyncEmail?: string | null;
  onConnectCloudSync?: () => void;
  onDisconnectCloudSync?: () => void;
}

const PAGE_META: Record<EmployeeNavSection, { title: string; subtitle: string }> = {
  overview: {
    title: 'My Workspace',
    subtitle: 'Your personal dashboard, assigned route, leave balance, and salary preview',
  },
  checkin: {
    title: 'Check-In & Odometer',
    subtitle: 'Toggle device GPS, verify face check-in, log odometer readings, or request past-day correction',
  },
  tasks: {
    title: 'My Tasks & Shipments',
    subtitle: 'View and update status on tasks and deliveries assigned to you',
  },
  attendance: {
    title: 'Attendance & Leaves',
    subtitle: 'Apply for leave (including retroactive emergency leave) and track approval status',
  },
  expenses: {
    title: 'My Expense Claims',
    subtitle: 'Submit fuel, toll, meal, or maintenance claims in ₹ and upload receipts',
  },
  payroll: {
    title: 'My Salary & Payslip',
    subtitle: 'Cycle Dec 1–31, 2026 · Personal earnings, conveyance, and net payable breakdown',
  },
};

function getStatusBadge(status: Employee['status']) {
  switch (status) {
    case 'on-duty':
      return { wrap: 'bg-success-container text-on-success-container', dot: 'bg-success' };
    case 'late':
      return { wrap: 'bg-warning-container text-on-warning-container', dot: 'bg-warning' };
    case 'geo-mismatch':
      return { wrap: 'bg-light-error-container text-light-on-error-container', dot: 'bg-light-error' };
    default:
      return {
        wrap: 'bg-light-secondary-container text-light-on-secondary-container',
        dot: 'bg-light-secondary',
      };
  }
}

function getApprovalClass(status: 'pending' | 'approved' | 'declined') {
  if (status === 'approved') return 'bg-success-container text-on-success-container';
  if (status === 'declined') return 'bg-light-error-container text-light-on-error-container';
  return 'bg-warning-container text-on-warning-container';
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

export function EmployeePortal({
  employee,
  userEmail,
  userName,
  leaves,
  pastAttendance,
  expenses,
  shipments,
  onToggleGps,
  onEnrollFace,
  onRecordGpsPoint,
  onSetTrackingLive,
  onSubmitCheckIn,
  onSubmitPastAttendance,
  onSubmitLeave,
  onSubmitExpense,
  onUploadExpenseReceipt,
  onCycleTaskStatus,
  onLogout,
  cloudSyncEmail = null,
  onConnectCloudSync,
  onDisconnectCloudSync,
}: EmployeePortalProps) {
  const [activeSection, setActiveSection] = useState<EmployeeNavSection>('overview');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Check-in, Face Verification & Live GPS state
  const [checkInTime, setCheckInTime] = useState(() => new Date().toTimeString().slice(0, 5));
  const [verifiedScore, setVerifiedScore] = useState<number | null>(null);
  const [faceModalMode, setFaceModalMode] = useState<'enroll' | 'verify' | null>(null);
  const [punchAction, setPunchAction] = useState<'punch-in' | 'punch-out'>(
    employee?.punchStatus === 'punched-in' ? 'punch-out' : 'punch-in'
  );
  const [startKm, setStartKm] = useState(employee?.odometerStart != null ? String(employee.odometerStart) : '');
  const [endKm, setEndKm] = useState(employee?.odometerEnd != null ? String(employee.odometerEnd) : '');
  const [odometerPhoto, setOdometerPhoto] = useState<string | undefined>(undefined);

  const {
    isTracking,
    capturing,
    gpsError,
    lastFix,
    captureSingleLocation,
    startTracking,
    stopTracking,
  } = useLiveGpsTracker({
    empId: employee?.id,
    gpsEnabled: Boolean(employee?.gpsEnabled),
    onRecordPoint: onRecordGpsPoint,
    onSetTrackingLive,
  });

  useEffect(() => {
    if (!employee) return;
    setPunchAction(employee.punchStatus === 'punched-in' ? 'punch-out' : 'punch-in');
  }, [employee?.id, employee?.punchStatus]);

  // Past-day attendance form
  const [pastDate, setPastDate] = useState('2026-12-19');
  const [pastWindow, setPastWindow] = useState('09:00–18:00');
  const [pastReason, setPastReason] = useState('');

  // Leave form
  const [leaveType, setLeaveType] = useState<'Sick' | 'Casual' | 'Emergency'>('Casual');
  const [leaveStart, setLeaveStart] = useState('2026-12-22');
  const [leaveEnd, setLeaveEnd] = useState('2026-12-22');
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveRetro, setLeaveRetro] = useState(false);

  // Expense form
  const [expCategory, setExpCategory] = useState<ExpenseClaim['category']>('Fuel & Tolls');
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('450.00');
  const [expDetails, setExpDetails] = useState('');
  const [expFile, setExpFile] = useState<string | undefined>(undefined);

  const pendingLeavesCount = useMemo(
    () => leaves.filter((l) => l.status === 'pending').length,
    [leaves]
  );
  const pendingExpenses = useMemo(
    () => expenses.filter((e) => e.status === 'pending'),
    [expenses]
  );
  const openExpensesTotal = useMemo(
    () => pendingExpenses.reduce((sum, e) => sum + e.amount, 0),
    [pendingExpenses]
  );

  if (!employee) {
    return (
      <div className="min-h-screen bg-light-surface text-light-on-surface flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-8 text-center flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-light-error-container text-light-error flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Employee Profile Unavailable
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            No employee record was found for <strong>{userEmail}</strong>. Please ask your Admin to check your account setup.
          </p>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    );
  }

  const isOfficeStaff = employee.category === 'Office / Hub Staff';
  const statusStyle = getStatusBadge(employee.status);
  const parsedStart = startKm.trim() === '' ? null : Number.parseFloat(startKm);
  const parsedEnd = endKm.trim() === '' ? null : Number.parseFloat(endKm);
  const kmDelta =
    parsedStart !== null &&
    parsedEnd !== null &&
    Number.isFinite(parsedStart) &&
    Number.isFinite(parsedEnd)
      ? Math.max(0, parsedEnd - parsedStart)
      : 0;
  const estAllowance = Number((kmDelta * employee.rate).toFixed(2));
  const openTasksCount = employee.tasks.filter((t) => t.status !== 'Completed').length;

  const navItems: {
    id: EmployeeNavSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }[] = [
    { id: 'overview', label: 'My Overview', icon: LayoutDashboard },
    { id: 'checkin', label: 'Check-In & Odometer', icon: ScanFace },
    { id: 'tasks', label: 'My Tasks', icon: ClipboardList, badge: openTasksCount || undefined },
    {
      id: 'attendance',
      label: 'Attendance & Leaves',
      icon: CalendarClock,
      badge: pendingLeavesCount || undefined,
    },
    {
      id: 'expenses',
      label: 'My Expenses',
      icon: ReceiptIndianRupee,
      badge: pendingExpenses.length || undefined,
    },
    { id: 'payroll', label: 'My Salary & Payslip', icon: IndianRupee },
  ];

  const handleSelectNav = (id: EmployeeNavSection) => {
    setActiveSection(id);
    setMobileOpen(false);
  };

  const handleCheckInSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!employee.gpsEnabled) {
      setToastMsg('Check-In is locked while Device GPS is turned off. Please enable GPS first.');
      return;
    }
    if (verifiedScore === null) {
      setToastMsg('Complete live Face Verification before submitting your punch.');
      return;
    }

    let fix = lastFix
      ? { ...lastFix, battery: undefined as string | undefined, signal: undefined as string | undefined }
      : null;
    if (!fix) {
      const captured = await captureSingleLocation(
        punchAction === 'punch-in' ? 'Punch-In GPS' : 'Punch-Out GPS'
      );
      if (captured) {
        fix = captured;
      }
    }

    onSubmitCheckIn({
      empId: employee.id,
      action: punchAction,
      startKm: isOfficeStaff ? null : parsedStart !== null && Number.isFinite(parsedStart) ? parsedStart : null,
      endKm: isOfficeStaff ? null : parsedEnd !== null && Number.isFinite(parsedEnd) ? parsedEnd : null,
      time: checkInTime,
      photoName: odometerPhoto,
      faceVerified: true,
      faceMatchScore: verifiedScore,
      lat: fix?.lat ?? employee.lat,
      lng: fix?.lng ?? employee.lng,
      accuracyM: fix?.accuracyM ?? employee.gpsAccuracyM,
      battery: fix?.battery,
      signal: fix?.signal,
    });
    if (punchAction === 'punch-in' && !isTracking) {
      startTracking();
    } else if (punchAction === 'punch-out' && isTracking) {
      stopTracking();
    }
    setVerifiedScore(null);
    setOdometerPhoto(undefined);
    setToastMsg(
      `${punchAction === 'punch-in' ? 'Face-verified Punch-In' : 'Face-verified Punch-Out'} recorded at ${checkInTime} (${verifiedScore}% match).`
    );
  };

  const handlePastAttSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!pastReason.trim()) return;
    onSubmitPastAttendance({
      empId: employee.id,
      date: pastDate,
      window: pastWindow,
      reason: pastReason.trim(),
    });
    setPastReason('');
    setToastMsg(`Past-day attendance request submitted for ${pastDate}.`);
  };

  const handleLeaveSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!leaveReason.trim()) return;
    onSubmitLeave({
      empId: employee.id,
      type: leaveType,
      startDate: leaveStart,
      endDate: leaveEnd < leaveStart ? leaveStart : leaveEnd,
      reason: leaveReason.trim(),
      retroactive: leaveRetro,
    });
    setLeaveReason('');
    setToastMsg('Leave request submitted for Admin review.');
  };

  const handleExpenseSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Number.parseFloat(expAmount || '0');
    if (!expTitle.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) return;
    onSubmitExpense({
      empId: employee.id,
      category: expCategory,
      title: expTitle.trim(),
      amount: numericAmount,
      details: expDetails.trim() || expCategory,
      uploadedFile: expFile,
    });
    setExpTitle('');
    setExpDetails('');
    setExpAmount('450.00');
    setExpFile(undefined);
    setToastMsg(`Expense claim (${formatCurrency(numericAmount)}) submitted for review.`);
  };

  const handleDownloadPayslip = () => {
    downloadCsv(
      `dreamz-payslip-${employee.name.toLowerCase().replace(/\s+/g, '-')}-dec-2026.csv`,
      ['Employee', 'Email', 'Territory', 'Cycle', 'Base Pay (₹)', 'Overtime (₹)', 'Allowance (₹)', 'Conveyance & Claims (₹)', 'Net Payable (₹)'],
      [
        [
          employee.name,
          employee.email || userEmail,
          employee.territory,
          'Dec 1–31, 2026',
          employee.basePay.toFixed(2),
          employee.overtimePay.toFixed(2),
          employee.allowance.toFixed(2),
          employee.reimb.toFixed(2),
          employee.netPay.toFixed(2),
        ],
      ]
    );
    setToastMsg('Downloaded your December 2026 payslip CSV.');
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-light-surface-container-low">
      <div className="px-5 py-5 border-b border-light-outline-variant flex flex-col gap-2">
        {!logoFailed ? (
          <img
            src={BRAND_LOGO_URL}
            alt="Dreamz Services"
            referrerPolicy="no-referrer"
            onError={() => setLogoFailed(true)}
            className="h-8 w-auto object-contain object-left self-start"
          />
        ) : (
          <span className="font-headline text-headline-md text-light-primary">
            Dreamz Services
          </span>
        )}
        <span className="font-label text-label-sm text-light-secondary">
          Employee Self-Service Portal
        </span>
      </div>

      <nav className="flex-1 p-3 flex flex-col gap-1 overflow-y-auto" aria-label="Employee navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectNav(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-sm font-label text-label-md transition-colors ${
                active
                  ? 'bg-light-primary-container text-light-on-primary-container'
                  : 'text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span className="px-1.5 py-0.5 rounded-sm bg-light-primary text-light-on-primary font-mono text-mono-sm tabular-nums shrink-0">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-light-outline-variant flex flex-col gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-full bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center font-label text-label-sm shrink-0">
            {employee.initials}
          </span>
          <div className="min-w-0">
            <p className="font-title text-title-md text-light-on-surface truncate">
              {employee.name || userName}
            </p>
            <p className="font-label text-label-sm text-light-on-surface-variant truncate">
              {employee.email || userEmail}
            </p>
            {employee.phone && (
              <p className="font-mono text-mono-sm text-light-secondary truncate">
                {employee.phone}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-error-container hover:border-light-error hover:text-light-on-error-container transition-colors"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  const meta = PAGE_META[activeSection];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface text-light-on-surface">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-light-outline-variant sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-light-on-surface/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full border-r border-light-outline-variant flex flex-col bg-light-surface-container-low">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-4 p-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface"
            >
              <X className="w-4 h-4" />
            </button>
            {renderSidebarContent()}
          </div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-headline text-headline-lg text-light-on-surface truncate">
                  {meta.title}
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm font-label text-label-sm whitespace-nowrap ${statusStyle.wrap}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${statusStyle.dot}`} aria-hidden="true" />
                  <span>{employee.gpsEnabled ? employee.statusLabel : 'GPS Off · Locked'}</span>
                </span>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onConnectCloudSync && (
              <button
                type="button"
                onClick={cloudSyncEmail ? onDisconnectCloudSync : onConnectCloudSync}
                title={
                  cloudSyncEmail
                    ? `Cloud sync active (${cloudSyncEmail}). Click to disconnect.`
                    : 'Connect Google account for live cross-device sync'
                }
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-sm border font-label text-label-md transition-colors whitespace-nowrap ${
                  cloudSyncEmail
                    ? 'border-success bg-success-container text-on-success-container hover:opacity-90'
                    : 'border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low'
                }`}
              >
                {cloudSyncEmail ? (
                  <>
                    <Cloud className="w-4 h-4" aria-hidden="true" />
                    <span>Cloud Synced</span>
                  </>
                ) : (
                  <>
                    <CloudOff className="w-4 h-4 text-light-secondary" aria-hidden="true" />
                    <span>Cloud Sync</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => onToggleGps(employee.id, !employee.gpsEnabled)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-sm border font-label text-label-md transition-colors whitespace-nowrap ${
                employee.gpsEnabled
                  ? 'border-success bg-success-container text-on-success-container hover:opacity-90'
                  : 'border-light-error bg-light-error-container text-light-on-error-container hover:opacity-90'
              }`}
            >
              {employee.gpsEnabled ? (
                <>
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                  <span>GPS On</span>
                </>
              ) : (
                <>
                  <MapPinOff className="w-4 h-4" aria-hidden="true" />
                  <span>GPS Off (Locked)</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-error-container hover:border-light-error hover:text-light-on-error-container transition-colors whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        {/* GPS Off Lock Warning */}
        {!employee.gpsEnabled && (
          <div
            role="alert"
            className="mx-5 sm:mx-6 mt-4 px-4 py-3 rounded-md bg-light-error-container border border-light-error text-light-on-error-container flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start sm:items-center gap-2.5">
              <MapPinOff className="w-5 h-5 text-light-error shrink-0" aria-hidden="true" />
              <p className="font-body text-body-md">
                <strong>App Check-In Locked:</strong> Device GPS is turned off. Re-enable GPS to continue checking in and logging routes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onToggleGps(employee.id, true)}
              className="px-3 py-1.5 rounded-sm bg-light-error text-light-on-primary font-label text-label-sm hover:opacity-90 shrink-0"
            >
              Enable GPS Now
            </button>
          </div>
        )}

        {/* Toast Feedback */}
        {toastMsg && (
          <div
            role="status"
            className="mx-5 sm:mx-6 mt-4 px-4 py-2.5 rounded-sm bg-success-container border border-success text-on-success-container flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span className="font-label text-label-md truncate">{toastMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMsg(null)}
              className="font-label text-label-sm underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="p-5 sm:p-6 flex flex-col gap-6">
          {/* OVERVIEW */}
          {activeSection === 'overview' && (
            <>
              <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
                <article className="h-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-md text-light-on-surface-variant">
                      Assigned Tasks
                    </span>
                    <ClipboardList className="w-[18px] h-[18px] text-light-secondary" aria-hidden="true" />
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
                      {openTasksCount}
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {employee.tasks.length} total
                    </span>
                  </div>
                </article>

                <article className="h-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-md text-light-on-surface-variant">
                      Leave Balance
                    </span>
                    <CalendarClock className="w-[18px] h-[18px] text-warning" aria-hidden="true" />
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
                      {employee.leaveBalance.sick + employee.leaveBalance.casual}
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {employee.leaveBalance.sick}S · {employee.leaveBalance.casual}C
                    </span>
                  </div>
                </article>

                <article className="h-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-md text-light-on-surface-variant">
                      My Open Claims
                    </span>
                    <ReceiptIndianRupee className="w-[18px] h-[18px] text-light-primary" aria-hidden="true" />
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
                      {formatCurrency(openExpensesTotal)}
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {pendingExpenses.length} pending
                    </span>
                  </div>
                </article>

                <article className="h-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-md text-light-on-surface-variant">
                      Dec Net Payable
                    </span>
                    <IndianRupee className="w-[18px] h-[18px] text-success" aria-hidden="true" />
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
                      {formatCurrency(employee.netPay)}
                    </span>
                    <span className="font-mono text-mono-sm text-success tabular-nums">
                      {employee.workingDays.split(' ')[0]} days
                    </span>
                  </div>
                </article>
              </section>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <section className="xl:col-span-7 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2 border-b border-light-outline-variant pb-3">
                    <div>
                      <h2 className="font-headline text-headline-md text-light-on-surface">
                        My Assigned Tasks
                      </h2>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        Click a status badge to advance progress.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSection('checkin')}
                      className="px-3 py-1.5 rounded-sm bg-light-primary text-light-on-primary font-label text-label-sm hover:opacity-90 whitespace-nowrap"
                    >
                      Go to Check-In
                    </button>
                  </div>

                  {employee.tasks.length === 0 ? (
                    <p className="py-8 text-center font-body text-body-md text-light-on-surface-variant">
                      No tasks assigned to you right now.
                    </p>
                  ) : (
                    <div className="flex flex-col divide-y divide-light-outline-variant">
                      {employee.tasks.slice(0, 6).map((task) => (
                        <div
                          key={task.id}
                          className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 mb-0.5">
                              <span className="px-1.5 py-0.5 rounded-sm bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                                {task.type}
                              </span>
                              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                                Due {task.due}
                              </span>
                            </div>
                            <p className="font-title text-title-md text-light-on-surface">
                              {task.title}
                            </p>
                            <p className="font-body text-body-md text-light-on-surface-variant">
                              {task.location}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onCycleTaskStatus(employee.id, task.id, nextTaskStatus(task.status))
                            }
                            className={`px-2.5 py-1 rounded-sm font-label text-label-sm shrink-0 hover:opacity-85 ${getTaskStatusClass(task.status)}`}
                          >
                            {task.status}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="xl:col-span-5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="font-headline text-headline-md text-light-on-surface">
                        My Territory &amp; Check-In
                      </h2>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        {employee.role}
                      </p>
                    </div>
                    <ShieldCheck className="w-5 h-5 text-success shrink-0" aria-hidden="true" />
                  </div>

                  <TerritoryMap employee={employee} showTeamPins={false} />

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant">
                      <span className="font-label text-label-sm text-light-on-surface-variant block">
                        Last Check-In
                      </span>
                      <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                        {employee.checkinDetail}
                      </span>
                    </div>
                    <div className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant">
                      <span className="font-label text-label-sm text-light-on-surface-variant block">
                        Conveyance Rate
                      </span>
                      <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                        ₹{employee.rate.toFixed(2)}/km
                      </span>
                    </div>
                  </div>
                </section>
              </div>
            </>
          )}

          {/* CHECK-IN & ODOMETER */}
          {activeSection === 'checkin' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={(e) => void handleCheckInSubmit(e)}
                className="xl:col-span-7 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4"
              >
                <div className="border-b border-light-outline-variant pb-3">
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    Face-Verified Punch &amp; Live GPS Tracking
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {isOfficeStaff
                      ? 'Office / Hub Staff — odometer entry is optional.'
                      : `Field conveyance rate set by Admin: ₹${employee.rate.toFixed(2)}/km (${employee.conveyance}).`}
                  </p>
                </div>

                {/* Live GPS Controls */}
                <div className="p-3.5 rounded-md border border-light-outline-variant bg-light-surface-container-low flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
                      <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                        {employee.gpsEnabled ? employee.coords : 'Device GPS Disabled'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {isTracking && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-success-container text-on-success-container font-label text-label-sm">
                          <Radio className="w-3 h-3" aria-hidden="true" />
                          <span>Live Tracking On</span>
                        </span>
                      )}
                      {employee.geofenceStatus === 'outside' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-light-error-container text-light-on-error-container font-label text-label-sm">
                          <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                          <span>Outside Zone</span>
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!employee.gpsEnabled || capturing}
                      onClick={() => void captureSingleLocation('Employee GPS Ping')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-sm hover:bg-light-surface-container disabled:opacity-50"
                    >
                      <Crosshair className="w-3.5 h-3.5 text-light-secondary" aria-hidden="true" />
                      <span>{capturing ? 'Locating...' : 'Capture Live GPS'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={!employee.gpsEnabled}
                      onClick={isTracking ? stopTracking : startTracking}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm font-label text-label-sm disabled:opacity-50 ${
                        isTracking
                          ? 'bg-light-error text-light-on-primary'
                          : 'bg-light-primary text-light-on-primary'
                      }`}
                    >
                      <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isTracking ? 'Stop Live Tracking' : 'Start Live Tracking'}</span>
                    </button>
                  </div>
                  {gpsError && (
                    <p className="font-body text-body-md text-light-error">{gpsError}</p>
                  )}
                </div>

                {/* Real Camera Face Verification Panel */}
                <div className="p-3.5 rounded-md border border-light-outline-variant bg-light-surface-container-low flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {getLocalFaceThumb(employee.id) ? (
                      <img
                        src={getLocalFaceThumb(employee.id) ?? ''}
                        alt={employee.name}
                        className={`w-11 h-11 rounded-sm object-cover border-2 shrink-0 ${
                          verifiedScore !== null ? 'border-success' : 'border-light-outline-variant'
                        }`}
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-sm bg-light-surface-container flex items-center justify-center border border-light-outline-variant shrink-0">
                        <Camera className="w-5 h-5 text-light-on-surface-variant" aria-hidden="true" />
                      </div>
                    )}
                    <div>
                      <p className="font-title text-title-md text-light-on-surface flex flex-wrap items-center gap-2">
                        <span>Face Biometric Check</span>
                        {verifiedScore !== null && (
                          <span className="px-2 py-0.5 rounded-sm bg-success-container text-on-success-container font-mono text-mono-sm">
                            Verified · {verifiedScore}%
                          </span>
                        )}
                      </p>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        {!employee.faceEnrolled
                          ? 'Enroll your face with the front camera first.'
                          : verifiedScore !== null
                            ? 'Liveness & face match confirmed. Ready to punch.'
                            : 'Verify your live face to unlock Punch-In / Punch-Out.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {employee.faceEnrolled && (
                      <button
                        type="button"
                        disabled={!employee.gpsEnabled}
                        onClick={() => setFaceModalMode('verify')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-light-primary text-light-on-primary font-label text-label-sm hover:opacity-90 disabled:opacity-50"
                      >
                        <ScanFace className="w-4 h-4" aria-hidden="true" />
                        <span>{verifiedScore !== null ? 'Re-Verify' : 'Verify Face'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setFaceModalMode('enroll')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border font-label text-label-sm ${
                        employee.faceEnrolled
                          ? 'border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container'
                          : 'bg-light-primary text-light-on-primary border-light-primary'
                      }`}
                    >
                      <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{employee.faceEnrolled ? 'Re-Enroll' : 'Enroll Face'}</span>
                    </button>
                  </div>
                </div>

                {/* Punch-In / Punch-Out Selector */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPunchAction('punch-in')}
                    className={`px-3 py-2 rounded-sm border font-label text-label-md inline-flex items-center justify-center gap-1.5 ${
                      punchAction === 'punch-in'
                        ? 'bg-light-primary-container border-light-primary text-light-on-primary-container'
                        : 'bg-light-surface border-light-outline-variant text-light-on-surface-variant'
                    }`}
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>Punch In</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPunchAction('punch-out')}
                    className={`px-3 py-2 rounded-sm border font-label text-label-md inline-flex items-center justify-center gap-1.5 ${
                      punchAction === 'punch-out'
                        ? 'bg-light-secondary-container border-light-secondary text-light-on-secondary-container'
                        : 'bg-light-surface border-light-outline-variant text-light-on-surface-variant'
                    }`}
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    <span>Punch Out</span>
                  </button>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface">
                    {punchAction === 'punch-in' ? 'Punch-In Time (24h)' : 'Punch-Out Time (24h)'}
                  </span>
                  <input
                    type="time"
                    required
                    value={checkInTime}
                    onChange={(e) => setCheckInTime(e.target.value)}
                    className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>

                {!isOfficeStaff && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Opening Odometer (km)
                      </span>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={startKm}
                        onChange={(e) => setStartKm(e.target.value)}
                        placeholder="e.g. 12450"
                        className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Closing Odometer (km)
                      </span>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={endKm}
                        onChange={(e) => setEndKm(e.target.value)}
                        placeholder="e.g. 12495"
                        className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                      />
                    </label>
                  </div>
                )}

                {!isOfficeStaff && (
                  <div className="p-3.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-col">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        Calculated Distance &amp; Conveyance
                      </span>
                      <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                        {kmDelta.toFixed(1)} km × ₹{employee.rate.toFixed(2)}/km ={' '}
                        <strong className="text-success">{formatCurrency(estAllowance)}</strong>
                      </span>
                    </div>
                    <label className="px-3 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm text-light-on-surface cursor-pointer hover:bg-light-surface-container">
                      <span>{odometerPhoto ? `Photo: ${odometerPhoto}` : 'Upload Odometer Photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) setOdometerPhoto(file.name);
                        }}
                      />
                    </label>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  {!employee.gpsEnabled ? (
                    <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-error">
                      <Lock className="w-4 h-4" aria-hidden="true" />
                      <span>GPS Required to Punch</span>
                    </span>
                  ) : verifiedScore === null ? (
                    <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-warning">
                      <ScanFace className="w-4 h-4" aria-hidden="true" />
                      <span>Verify live face to unlock punch</span>
                    </span>
                  ) : (
                    <span />
                  )}
                  <button
                    type="submit"
                    disabled={!employee.gpsEnabled || verifiedScore === null}
                    className="px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary border border-light-outline font-label text-label-lg hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    {punchAction === 'punch-in' ? 'Submit Face-Verified Punch In' : 'Submit Face-Verified Punch Out'}
                  </button>
                </div>
              </form>

              <form
                onSubmit={handlePastAttSubmit}
                className="xl:col-span-5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4"
              >
                <div className="border-b border-light-outline-variant pb-3">
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    Past-Day Manual Attendance
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Submit a missed check-in request for Admin approval.
                  </p>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface">Date</span>
                  <input
                    type="date"
                    required
                    value={pastDate}
                    onChange={(e) => setPastDate(e.target.value)}
                    className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface">Shift Window</span>
                  <input
                    type="text"
                    required
                    value={pastWindow}
                    onChange={(e) => setPastWindow(e.target.value)}
                    placeholder="09:00–18:00"
                    className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface">Reason</span>
                  <textarea
                    required
                    rows={3}
                    value={pastReason}
                    onChange={(e) => setPastReason(e.target.value)}
                    placeholder="Explain why check-in was missed..."
                    className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>

                <button
                  type="submit"
                  className="self-start px-4 py-2 rounded-sm bg-light-secondary text-light-on-secondary font-label text-label-md hover:opacity-90"
                >
                  Request Correction
                </button>
              </form>
            </div>
          )}

          {/* MY TASKS & SHIPMENTS */}
          {activeSection === 'tasks' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <section className="xl:col-span-7 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
                <h2 className="font-headline text-headline-md text-light-on-surface border-b border-light-outline-variant pb-3">
                  All My Tasks ({employee.tasks.length})
                </h2>
                {employee.tasks.length === 0 ? (
                  <p className="py-8 text-center font-body text-body-md text-light-on-surface-variant">
                    No tasks assigned to you yet.
                  </p>
                ) : (
                  <div className="flex flex-col divide-y divide-light-outline-variant">
                    {employee.tasks.map((task) => (
                      <div
                        key={task.id}
                        className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="px-1.5 py-0.5 rounded-sm bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                              {task.type}
                            </span>
                            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                              Due {task.due}
                            </span>
                          </div>
                          <p className="font-title text-title-md text-light-on-surface">{task.title}</p>
                          <p className="font-body text-body-md text-light-on-surface-variant">
                            {task.location}
                          </p>
                          {task.notes && (
                            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                              {task.notes}
                            </p>
                          )}
                          {task.attachment && (
                            <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface-variant">
                              <Paperclip className="w-3 h-3" aria-hidden="true" />
                              <span>{task.attachment}</span>
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onCycleTaskStatus(employee.id, task.id, nextTaskStatus(task.status))
                          }
                          className={`px-2.5 py-1 rounded-sm font-label text-label-sm shrink-0 hover:opacity-85 ${getTaskStatusClass(task.status)}`}
                        >
                          {task.status}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="xl:col-span-5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
                <div className="flex items-center gap-2 border-b border-light-outline-variant pb-3">
                  <Truck className="w-5 h-5 text-light-secondary" aria-hidden="true" />
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    My Shipments ({shipments.length})
                  </h2>
                </div>
                {shipments.length === 0 ? (
                  <p className="py-8 text-center font-body text-body-md text-light-on-surface-variant">
                    No shipments assigned to you yet.
                  </p>
                ) : (
                  <div className="flex flex-col divide-y divide-light-outline-variant">
                    {shipments.map((sh) => (
                      <div key={sh.id} className="py-3 first:pt-0 last:pb-0 flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-mono-sm text-light-on-surface font-medium">
                            {sh.orderCode} · {sh.type}
                          </span>
                          <span className="px-2 py-0.5 rounded-sm bg-light-surface-container-high text-light-on-surface font-label text-label-sm">
                            {sh.status}
                          </span>
                        </div>
                        <p className="font-title text-title-md text-light-on-surface">{sh.client}</p>
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          {sh.hub} · {sh.scheduledTime} · {sh.weightKg} kg
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ATTENDANCE & LEAVES */}
          {activeSection === 'attendance' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleLeaveSubmit}
                className="xl:col-span-5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4"
              >
                <div className="border-b border-light-outline-variant pb-3 flex items-center justify-between gap-2">
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    Apply for Leave
                  </h2>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    {employee.leaveBalance.sick}S · {employee.leaveBalance.casual}C left
                  </span>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface">Leave Type</span>
                  <select
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value as 'Sick' | 'Casual' | 'Emergency')}
                    className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  >
                    <option value="Casual">Casual Leave</option>
                    <option value="Sick">Sick Leave</option>
                    <option value="Emergency">Emergency Leave</option>
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface">From Date</span>
                    <input
                      type="date"
                      required
                      value={leaveStart}
                      onChange={(e) => setLeaveStart(e.target.value)}
                      className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-body text-body-md text-light-on-surface"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface">To Date</span>
                    <input
                      type="date"
                      required
                      value={leaveEnd}
                      onChange={(e) => setLeaveEnd(e.target.value)}
                      className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-body text-body-md text-light-on-surface"
                    />
                  </label>
                </div>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={leaveRetro}
                    onChange={(e) => setLeaveRetro(e.target.checked)}
                    className="accent-light-primary w-4 h-4"
                  />
                  <span className="font-body text-body-md text-light-on-surface">
                    Retroactive past-day emergency leave
                  </span>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface">Reason</span>
                  <textarea
                    required
                    rows={3}
                    value={leaveReason}
                    onChange={(e) => setLeaveReason(e.target.value)}
                    placeholder="Reason for leave request..."
                    className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>

                <button
                  type="submit"
                  className="self-start px-5 py-2 rounded-full bg-light-primary text-light-on-primary border border-light-outline font-label text-label-md hover:opacity-90"
                >
                  Submit Leave Request
                </button>
              </form>

              <div className="xl:col-span-7 flex flex-col gap-6">
                <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3">
                  <h2 className="font-headline text-headline-md text-light-on-surface border-b border-light-outline-variant pb-3">
                    My Leave History ({leaves.length})
                  </h2>
                  {leaves.length === 0 ? (
                    <p className="py-6 text-center font-body text-body-md text-light-on-surface-variant">
                      No leave requests submitted yet.
                    </p>
                  ) : (
                    <div className="flex flex-col divide-y divide-light-outline-variant">
                      {leaves.map((lv) => (
                        <div key={lv.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                          <div>
                            <p className="font-title text-title-md text-light-on-surface">{lv.type} Leave · {lv.dateRange}</p>
                            <p className="font-body text-body-md text-light-on-surface-variant">{lv.details}</p>
                          </div>
                          <span className={`px-2.5 py-0.5 rounded-sm font-label text-label-sm capitalize shrink-0 ${getApprovalClass(lv.status)}`}>
                            {lv.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3">
                  <h2 className="font-headline text-headline-md text-light-on-surface border-b border-light-outline-variant pb-3">
                    My Past-Day Corrections ({pastAttendance.length})
                  </h2>
                  {pastAttendance.length === 0 ? (
                    <p className="py-6 text-center font-body text-body-md text-light-on-surface-variant">
                      No past-day attendance requests yet.
                    </p>
                  ) : (
                    <div className="flex flex-col divide-y divide-light-outline-variant">
                      {pastAttendance.map((req) => (
                        <div key={req.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                          <div>
                            <p className="font-title text-title-md text-light-on-surface">{req.date} ({req.window})</p>
                            <p className="font-body text-body-md text-light-on-surface-variant">{req.reason}</p>
                          </div>
                          <span className={`px-2.5 py-0.5 rounded-sm font-label text-label-sm capitalize shrink-0 ${getApprovalClass(req.status)}`}>
                            {req.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {/* MY EXPENSES */}
          {activeSection === 'expenses' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleExpenseSubmit}
                className="xl:col-span-5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4"
              >
                <h2 className="font-headline text-headline-md text-light-on-surface border-b border-light-outline-variant pb-3">
                  Submit Expense Claim
                </h2>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface">Category</span>
                  <select
                    value={expCategory}
                    onChange={(e) => setExpCategory(e.target.value as ExpenseClaim['category'])}
                    className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-body text-body-md text-light-on-surface"
                  >
                    <option value="Fuel & Tolls">Fuel &amp; Tolls</option>
                    <option value="Meals & Parking">Meals &amp; Parking</option>
                    <option value="Lodging">Lodging</option>
                    <option value="Maintenance">Maintenance</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface">Claim Title</span>
                  <input
                    type="text"
                    required
                    value={expTitle}
                    onChange={(e) => setExpTitle(e.target.value)}
                    placeholder="e.g. Highway Toll + Petrol Refill"
                    className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-body text-body-md text-light-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface">Amount (₹)</span>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-mono text-mono-md text-light-on-surface tabular-nums"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface">Notes</span>
                  <input
                    type="text"
                    value={expDetails}
                    onChange={(e) => setExpDetails(e.target.value)}
                    placeholder="Location or trip purpose"
                    className="px-3 py-2 rounded-sm border border-light-outline-variant bg-light-surface font-body text-body-md text-light-on-surface"
                  />
                </label>

                <label className="px-3 py-2 rounded-sm border border-dashed border-light-outline-variant bg-light-surface-container-low text-center font-label text-label-sm text-light-on-surface cursor-pointer hover:bg-light-surface-container">
                  <span>{expFile ? `Receipt: ${expFile}` : 'Attach Receipt (Image / PDF)'}</span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) setExpFile(file.name);
                    }}
                  />
                </label>

                <button
                  type="submit"
                  className="self-start px-5 py-2 rounded-full bg-light-primary text-light-on-primary border border-light-outline font-label text-label-md hover:opacity-90"
                >
                  Submit Claim
                </button>
              </form>

              <section className="xl:col-span-7 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
                <h2 className="font-headline text-headline-md text-light-on-surface border-b border-light-outline-variant pb-3">
                  My Expense Ledger ({expenses.length})
                </h2>
                {expenses.length === 0 ? (
                  <p className="py-8 text-center font-body text-body-md text-light-on-surface-variant">
                    No expense claims submitted yet.
                  </p>
                ) : (
                  <div className="flex flex-col divide-y divide-light-outline-variant">
                    {expenses.map((claim) => (
                      <div
                        key={claim.id}
                        className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="font-title text-title-md text-light-on-surface">
                            {claim.title}
                          </p>
                          <p className="font-body text-body-md text-light-on-surface-variant">
                            {claim.category} · {claim.date}
                            {claim.uploadedFile ? ` · File: ${claim.uploadedFile}` : ''}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                            {formatCurrency(claim.amount)}
                          </span>
                          <label className="px-2.5 py-1 rounded-sm border border-light-outline-variant font-label text-label-sm text-light-on-surface cursor-pointer hover:bg-light-surface-container-low">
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
                          <span
                            className={`px-2.5 py-0.5 rounded-sm font-label text-label-sm capitalize ${getApprovalClass(claim.status)}`}
                          >
                            {claim.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* MY SALARY & PAYSLIP */}
          {activeSection === 'payroll' && (
            <section className="max-w-2xl rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-6 flex flex-col gap-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-light-outline-variant pb-4">
                <div>
                  <span className="font-label text-label-sm text-light-secondary block mb-0.5">
                    Personal Payslip · Cycle Dec 1–31, 2026
                  </span>
                  <h2 className="font-headline text-headline-lg text-light-on-surface">
                    {employee.name}
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {employee.role} · {employee.workingDays}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadPayslip}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-light-primary text-light-on-primary border border-light-outline font-label text-label-md hover:opacity-90 whitespace-nowrap"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Download Payslip CSV</span>
                </button>
              </div>

              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-lg text-light-on-surface-variant">
                    Base Salary (Monthly)
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                    {formatCurrency(employee.basePay)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-lg text-light-on-surface-variant">
                    Overtime Pay
                  </span>
                  <span className="font-mono text-mono-md text-light-secondary tabular-nums">
                    +{formatCurrency(employee.overtimePay)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-lg text-light-on-surface-variant">
                    Field &amp; Beat Allowance
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                    {formatCurrency(employee.allowance)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-lg text-light-on-surface-variant">
                    Odometer Conveyance &amp; Approved Claims
                  </span>
                  <span className="font-mono text-mono-md text-success tabular-nums">
                    +{formatCurrency(employee.reimb)}
                  </span>
                </div>
                <div className="pt-4 mt-2 border-t border-light-outline-variant flex items-center justify-between">
                  <span className="font-headline text-headline-md text-light-on-surface">
                    Net Payable
                  </span>
                  <span className="font-headline text-headline-lg text-light-primary tabular-nums">
                    {formatCurrency(employee.netPay)}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface-variant">
                Conveyance rate: <strong className="text-light-on-surface">₹{employee.rate.toFixed(2)}/km</strong> ({employee.conveyance}) · Distance logged: <strong className="text-light-on-surface">{employee.distanceKm.toFixed(1)} km</strong>. Only your own salary data is visible in this portal.
              </div>
            </section>
          )}
        </main>
      </div>

      <FaceVerificationModal
        open={faceModalMode !== null}
        mode={faceModalMode ?? 'verify'}
        employeeId={employee.id}
        employeeName={employee.name}
        enrolledDescriptor={employee.faceDescriptor}
        onClose={() => setFaceModalMode(null)}
        onEnrolled={(descriptor) => {
          onEnrollFace(employee.id, descriptor);
          setToastMsg('Face biometric enrolled successfully. You can now verify your live face to punch in.');
        }}
        onVerified={(score) => {
          setVerifiedScore(score);
          setToastMsg(`Live face verified (${score}% match).`);
        }}
      />
    </div>
  );
}
