import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPlus,
  Download,
  LogOut,
  MapPinOff,
  Search,
} from 'lucide-react';
import { AddEmployeeModal } from './components/AddEmployeeModal';
import { AssignTaskModal } from './components/AssignTaskModal';
import { AttendanceView } from './components/AttendanceView';
import { CheckInView } from './components/CheckInView';
import { EmployeePortal } from './components/EmployeePortal';
import { ExpensesView } from './components/ExpensesView';
import { LiveGpsView } from './components/LiveGpsView';
import { LoginView, type AuthUser } from './components/LoginView';
import { OverviewView } from './components/OverviewView';
import { PayrollView } from './components/PayrollView';
import { PermissionsView } from './components/PermissionsView';
import { ShipmentsView } from './components/ShipmentsView';
import { Sidebar } from './components/Sidebar';
import { INITIAL_OPS_STATE } from './data/seed';
import type {
  ConveyanceType,
  Employee,
  EmployeeCategory,
  ExpenseClaim,
  NavSection,
  OpsState,
  Shipment,
  ShipmentStatus,
  SubUser,
  TaskStatus,
  TaskType,
} from './types/ops';
import { downloadCsv, formatCurrency } from './utils/format';

const LEGACY_STORAGE_KEY = 'dreamz-ops-command-v1';
const STORAGE_KEY = 'dreamz-ops-command-fresh-v2';

const PAGE_TITLES: Record<NavSection, { title: string; subtitle: string }> = {
  overview: {
    title: 'Operations Command',
    subtitle: 'Dec 20, 2026 · Fresh Operations Panel · Cycle Dec 1–31',
  },
  permissions: {
    title: 'Sub-Users & Access',
    subtitle: 'Role-based permissions for attendance overrides, petrol/km rates, and payroll',
  },
  shipments: {
    title: 'Shipment Booking',
    subtitle: 'Schedule pickups & deliveries synced directly to field rep task queues',
  },
  checkin: {
    title: 'Check-In & Odometer',
    subtitle: 'Biometric face lock, device GPS guardrail, and mileage conveyance capture',
  },
  gps: {
    title: 'Live GPS Tracking',
    subtitle: 'Real-time territory pins, beat routes, and geo-fence perimeter monitoring',
  },
  attendance: {
    title: 'Attendance & Leaves',
    subtitle: 'Leave balances, retroactive emergency leave, and past-day corrections',
  },
  expenses: {
    title: 'Expense Claims',
    subtitle: 'Fuel, tolls, lodging, and receipt uploads tied directly to payroll payouts',
  },
  payroll: {
    title: 'Salary & Payroll',
    subtitle: 'Cycle Dec 1–31, 2026 · Pro-rated base pay, overtime, and conveyance reimbursements',
  },
};

function loadInitialState(): OpsState {
  try {
    // Clear legacy sample data automatically so the panel starts completely fresh
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_OPS_STATE;
    const parsed = JSON.parse(raw) as OpsState;
    if (!parsed || !Array.isArray(parsed.employees)) {
      return INITIAL_OPS_STATE;
    }
    return parsed;
  } catch {
    return INITIAL_OPS_STATE;
  }
}

export default function App() {
  // Keep auth session token strictly in React memory (never persisted to localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [logoutMessage, setLogoutMessage] = useState<string | null>(null);

  const [state, setState] = useState<OpsState>(loadInitialState);
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [selectedEmpId, setSelectedEmpId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [taskModalOpen, setTaskModalOpen] = useState<boolean>(false);
  const [addEmployeeModalOpen, setAddEmployeeModalOpen] = useState<boolean>(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  const showToast = (message: string) => {
    setToastMsg(message);
  };

  const handleAuthenticated = (token: string, user: AuthUser) => {
    setAuthToken(token);
    setAuthUser(user);
    setLogoutMessage(null);
    setActiveSection('overview');
  };

  const handleLogout = () => {
    setAuthToken(null);
    setAuthUser(null);
    setToastMsg(null);
    setTaskModalOpen(false);
    setAddEmployeeModalOpen(false);
    setLogoutMessage('You have been securely logged out.');
  };

  const pendingLeavesCount = useMemo(
    () => state.leaves.filter((l) => l.status === 'pending').length,
    [state.leaves]
  );

  const pendingExpensesCount = useMemo(
    () => state.expenses.filter((e) => e.status === 'pending').length,
    [state.expenses]
  );

  const totalPayrollAccrued = useMemo(
    () => state.employees.reduce((sum, emp) => sum + emp.netPay, 0),
    [state.employees]
  );

  const onDutyCountTotal = useMemo(
    () => state.employees.filter((e) => e.status === 'on-duty' || e.status === 'late').length,
    [state.employees]
  );

  if (!authToken || !authUser) {
    const credentialTokens = state.employees
      .map((e) => e.credentialToken)
      .filter((t): t is string => Boolean(t));
    return (
      <LoginView
        onAuthenticated={handleAuthenticated}
        employeeCredentialTokens={credentialTokens}
        initialMessage={logoutMessage}
      />
    );
  }

  const registerEmployeeCredentials = async (payload: {
    empId: string;
    email: string;
    name: string;
    password: string;
  }): Promise<{ ok: boolean; email?: string; credentialToken?: string; error?: string }> => {
    try {
      const res = await fetch('/api/auth/register-employee', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        ok: boolean;
        email?: string;
        credentialToken?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        return { ok: false, error: data.error || 'Could not save employee login credentials.' };
      }
      return data;
    } catch {
      return { ok: false, error: 'Unable to reach authentication server. Please try again.' };
    }
  };

  const handleAddEmployee = async (
    employee: Employee,
    password: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!employee.email) {
      return { ok: false, error: 'Employee login email is required.' };
    }
    const duplicate = state.employees.some(
      (e) => e.email && e.email.toLowerCase() === employee.email!.toLowerCase()
    );
    if (duplicate) {
      return { ok: false, error: 'An employee with this login email already exists.' };
    }
    const reg = await registerEmployeeCredentials({
      empId: employee.id,
      email: employee.email,
      name: employee.name,
      password,
    });
    if (!reg.ok || !reg.credentialToken) {
      return { ok: false, error: reg.error || 'Could not create employee login.' };
    }
    const created: Employee = {
      ...employee,
      email: reg.email || employee.email,
      credentialToken: reg.credentialToken,
    };
    setState((prev) => ({
      ...prev,
      employees: [created, ...prev.employees],
    }));
    setSelectedEmpId(created.id);
    showToast(`Added ${created.name} (${created.territory}) with Employee Portal login.`);
    return { ok: true };
  };

  const handleUpdateEmployeeCredentials = async (
    empId: string,
    email: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const target = state.employees.find((e) => e.id === empId);
    if (!target) {
      return { ok: false, error: 'Employee not found.' };
    }
    const duplicate = state.employees.some(
      (e) => e.id !== empId && e.email && e.email.toLowerCase() === email.toLowerCase()
    );
    if (duplicate) {
      return { ok: false, error: 'Another employee already uses this login email.' };
    }
    const reg = await registerEmployeeCredentials({
      empId,
      email,
      name: target.name,
      password,
    });
    if (!reg.ok || !reg.credentialToken) {
      return { ok: false, error: reg.error || 'Could not update employee login.' };
    }
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((e) =>
        e.id === empId
          ? { ...e, email: reg.email || email, credentialToken: reg.credentialToken }
          : e
      ),
    }));
    showToast(`Updated Employee Portal login credentials for ${target.name}.`);
    return { ok: true };
  };

  const handleSaveRateCategory = (
    empId: string,
    category: EmployeeCategory,
    conveyance: ConveyanceType,
    rate: number
  ) => {
    const fixedRate = Number(rate.toFixed(2));
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((emp) => {
        if (emp.id !== empId) return emp;
        const expenseNote =
          category === 'Office / Hub Staff'
            ? 'Office / Hub Staff · No odometer required'
            : `Fixed Rate · ₹${fixedRate.toFixed(2)}/km (${conveyance})`;
        return {
          ...emp,
          category,
          conveyance,
          rate: fixedRate,
          expenseNote,
        };
      }),
    }));
    const empName = state.employees.find((e) => e.id === empId)?.name ?? empId;
    showToast(
      `Saved for ${empName}: ${category} · ${conveyance} at ₹${fixedRate.toFixed(2)}/km.`
    );
  };

  const handleOpenTaskModal = () => {
    if (state.employees.length === 0) {
      setAddEmployeeModalOpen(true);
      showToast('Add an employee first before assigning a field task.');
      return;
    }
    setTaskModalOpen(true);
  };

  const handleAssignTask = (payload: {
    empId: string;
    type: TaskType;
    title: string;
    location: string;
    due: string;
    notes: string;
    attachment?: string;
  }) => {
    const newTask = {
      id: `t-${Date.now()}`,
      type: payload.type,
      title: payload.title,
      location: payload.location,
      due: payload.due,
      status: 'Pending' as TaskStatus,
      notes: payload.notes || undefined,
      attachment: payload.attachment,
    };
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((emp) =>
        emp.id === payload.empId ? { ...emp, tasks: [newTask, ...emp.tasks] } : emp
      ),
    }));
    setSelectedEmpId(payload.empId);
    const empName = state.employees.find((e) => e.id === payload.empId)?.name ?? payload.empId;
    showToast(`Assigned ${payload.type} task "${payload.title}" to ${empName} (Due ${payload.due}).`);
  };

  const handleCycleTaskStatus = (empId: string, taskId: string, nextStatus: TaskStatus) => {
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((emp) =>
        emp.id === empId
          ? {
              ...emp,
              tasks: emp.tasks.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)),
            }
          : emp
      ),
    }));
    showToast(`Task status updated to ${nextStatus}.`);
  };

  const handleReviewLeave = (id: string, decision: 'approved' | 'declined') => {
    const target = state.leaves.find((l) => l.id === id);
    setState((prev) => ({
      ...prev,
      leaves: prev.leaves.map((l) => (l.id === id ? { ...l, status: decision } : l)),
    }));
    if (target) {
      showToast(`${decision === 'approved' ? 'Approved' : 'Declined'} ${target.title}.`);
    }
  };

  const handleReviewPastAttendance = (id: string, decision: 'approved' | 'declined') => {
    const target = state.pastAttendance.find((p) => p.id === id);
    setState((prev) => ({
      ...prev,
      pastAttendance: prev.pastAttendance.map((p) =>
        p.id === id ? { ...p, status: decision } : p
      ),
    }));
    if (target) {
      showToast(`${decision === 'approved' ? 'Approved' : 'Declined'} ${target.title}.`);
    }
  };

  const handleReviewExpense = (id: string, decision: 'approved' | 'declined') => {
    const target = state.expenses.find((e) => e.id === id);
    setState((prev) => {
      const updatedExpenses = prev.expenses.map((e) =>
        e.id === id ? { ...e, status: decision } : e
      );
      const updatedEmployees =
        decision === 'approved' && target
          ? prev.employees.map((emp) => {
              if (emp.id !== target.empId) return emp;
              const nextReimb = Number((emp.reimb + target.amount).toFixed(2));
              const nextNet = Number((emp.basePay + emp.overtimePay + emp.allowance + nextReimb).toFixed(2));
              return { ...emp, reimb: nextReimb, netPay: nextNet };
            })
          : prev.employees;
      return {
        ...prev,
        expenses: updatedExpenses,
        employees: updatedEmployees,
      };
    });
    if (target) {
      showToast(
        `${decision === 'approved' ? 'Approved' : 'Declined'} ${target.title} (${formatCurrency(target.amount)}).`
      );
    }
  };

  const handleUploadExpenseReceipt = (id: string, fileName: string) => {
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.map((e) => (e.id === id ? { ...e, uploadedFile: fileName } : e)),
    }));
    const claim = state.expenses.find((e) => e.id === id);
    showToast(`Uploaded receipt "${fileName}" for ${claim?.empName ?? 'expense claim'}.`);
  };

  const handleExportAttendance = () => {
    if (state.employees.length === 0) {
      showToast('No attendance records to export yet. Add employees first.');
      return;
    }
    downloadCsv(
      'dreamz-attendance-gps-dec-20-2026.csv',
      [
        'Employee',
        'Role',
        'Territory',
        'Status',
        'Check-In',
        'GPS Lock',
        'Distance (km)',
        'Rate (₹/km)',
        'Conveyance (₹)',
        'Accrued Pay (₹)',
      ],
      state.employees.map((e) => [
        e.name,
        e.role,
        e.territory,
        e.statusLabel,
        e.checkinLine,
        e.gpsEnabled ? e.lockLine : 'Device GPS Off',
        e.distanceKm.toFixed(1),
        e.rate.toFixed(2),
        e.conveyanceTotal.toFixed(2),
        e.netPay.toFixed(2),
      ])
    );
    showToast('Attendance & GPS summary exported as CSV.');
  };

  const handleRunPayroll = () => {
    if (state.employees.length === 0) {
      showToast('Add employees before running payroll.');
      return;
    }
    const newRun = {
      id: `pr-${Date.now()}`,
      cycle: 'Dec 1–31, 2026',
      runAt: `Dec 20, 2026 · ${new Date().toTimeString().slice(0, 5)}`,
      employeeCount: state.employees.length,
      totalAmount: Math.round(totalPayrollAccrued),
      status: 'Queued' as const,
      initiatedBy: authUser.email,
    };
    setState((prev) => ({
      ...prev,
      payrollRuns: [newRun, ...prev.payrollRuns],
    }));
    showToast(
      `December payroll batch queued for ${state.employees.length} employee${state.employees.length === 1 ? '' : 's'} (${formatCurrency(totalPayrollAccrued)}).`
    );
  };

  const handleTriggerGpsAlert = () => {
    const target = state.employees[0];
    if (!target) {
      showToast('No employees added yet. Add an employee to test GPS guardrail alerts.');
      return;
    }
    const nowTime = new Date().toTimeString().slice(0, 5);
    setState((prev) => ({
      ...prev,
      gpsAlert: {
        visible: true,
        empId: target.id,
        empName: target.name,
        territory: target.territory,
        time: nowTime,
        message: `Employee disabled device GPS at ${nowTime}. Employee App is automatically locked until location is re-enabled.`,
      },
    }));
    showToast('Live GPS Guardrail Alert triggered.');
  };

  const handlePingGpsEmp = (emp?: Employee) => {
    const targetName = emp ? emp.name : state.gpsAlert.empName;
    showToast(`Mandatory GPS re-enable prompt pushed to ${targetName}’s Employee App.`);
  };

  const handleDismissGpsAlert = () => {
    setState((prev) => ({
      ...prev,
      gpsAlert: {
        ...prev.gpsAlert,
        visible: false,
      },
    }));
  };

  const handleTogglePermission = (userId: string, key: keyof SubUser['permissions']) => {
    setState((prev) => ({
      ...prev,
      subUsers: prev.subUsers.map((u) =>
        u.id === userId
          ? { ...u, permissions: { ...u.permissions, [key]: !u.permissions[key] } }
          : u
      ),
    }));
    showToast('Sub-user permission updated.');
  };

  const handleToggleSubUserActive = (userId: string) => {
    setState((prev) => ({
      ...prev,
      subUsers: prev.subUsers.map((u) => (u.id === userId ? { ...u, active: !u.active } : u)),
    }));
    showToast('Sub-user access status updated.');
  };

  const handleAddSubUser = (user: SubUser) => {
    setState((prev) => ({
      ...prev,
      subUsers: [user, ...prev.subUsers],
    }));
    showToast(`Added authorized sub-user ${user.name}.`);
  };

  const handleBookShipment = (shipment: Omit<Shipment, 'id' | 'orderCode' | 'status'>) => {
    const orderCode = `SH-${9043 + state.shipments.length}`;
    const newShipment: Shipment = {
      ...shipment,
      id: `sh-${Date.now()}`,
      orderCode,
      status: 'Booked',
    };
    const syncedTask = {
      id: `t-sh-${Date.now()}`,
      type: shipment.type as TaskType,
      title: `${shipment.client} #${orderCode}`,
      location: shipment.hub,
      due: shipment.scheduledTime,
      status: 'Pending' as TaskStatus,
      attachment: shipment.manifestFile,
    };
    setState((prev) => ({
      ...prev,
      shipments: [newShipment, ...prev.shipments],
      employees: prev.employees.map((emp) =>
        emp.id === shipment.empId ? { ...emp, tasks: [syncedTask, ...emp.tasks] } : emp
      ),
    }));
    showToast(`Booked ${orderCode} and assigned to ${shipment.empName}.`);
  };

  const handleAdvanceShipmentStatus = (shipmentId: string, status: ShipmentStatus) => {
    setState((prev) => ({
      ...prev,
      shipments: prev.shipments.map((s) => (s.id === shipmentId ? { ...s, status } : s)),
    }));
    showToast(`Shipment status updated to ${status}.`);
  };

  const handleToggleDeviceGps = (empId: string, enabled: boolean) => {
    const emp = state.employees.find((e) => e.id === empId);
    const nowTime = new Date().toTimeString().slice(0, 5);
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((item) => {
        if (item.id !== empId) return item;
        if (!enabled) {
          return {
            ...item,
            gpsEnabled: false,
            status: 'geo-mismatch',
            statusLabel: 'Blocked',
            badge: 'GPS Off · Locked',
            lockLine: 'Device GPS Off · App Locked',
            zone: 'Device GPS Off (Guardrail Triggered)',
          };
        }
        return {
          ...item,
          gpsEnabled: true,
          status: 'on-duty',
          statusLabel: 'On Duty',
          badge: 'Geo-Verified',
          lockLine: 'Face Verified · Locked Zone',
          zone: `Face OK · ${item.territory} Zone`,
          ping: 'Updated just now',
        };
      }),
      gpsAlert: !enabled && emp
        ? {
            visible: true,
            empId: emp.id,
            empName: emp.name,
            territory: emp.territory,
            time: nowTime,
            message: `Employee disabled device GPS at ${nowTime}. Employee App is automatically locked until location is re-enabled.`,
          }
        : prev.gpsAlert.empId === empId
          ? { ...prev.gpsAlert, visible: false }
          : prev.gpsAlert,
    }));
    if (emp) {
      showToast(
        enabled
          ? `${emp.name} re-enabled device GPS. App guardrail unlocked.`
          : `GPS disabled for ${emp.name}. Admin alert banner triggered and check-in locked.`
      );
    }
  };

  const handleSubmitCheckIn = (payload: {
    empId: string;
    startKm: number | null;
    endKm: number | null;
    time: string;
    photoName?: string;
    faceVerified: boolean;
  }) => {
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((emp) => {
        if (emp.id !== payload.empId) return emp;
        const km =
          payload.startKm !== null && payload.endKm !== null
            ? Math.max(0, payload.endKm - payload.startKm)
            : 0;
        const allowanceAdd = Number((km * emp.rate).toFixed(2));
        const nextConveyance = Number((emp.conveyanceTotal + allowanceAdd).toFixed(2));
        const nextReimb = Number((emp.reimb + allowanceAdd).toFixed(2));
        const nextNet = Number((emp.basePay + emp.overtimePay + emp.allowance + nextReimb).toFixed(2));
        const isLate = payload.time > '09:10';
        return {
          ...emp,
          status: isLate ? 'late' : 'on-duty',
          statusLabel: isLate ? 'Late Check-In' : 'On Duty',
          badge: payload.faceVerified ? 'Face + Lock OK' : 'Geo-Verified',
          checkinLine: `${payload.time} · ${isLate ? 'Late' : 'On Time'}`,
          checkinDetail: `${payload.time} (Verified)`,
          lockLine: payload.faceVerified ? 'Face Verified · Locked Zone' : 'GPS Locked Zone',
          zone: `Face OK · ${emp.territory} Territory`,
          ping: 'Updated just now',
          odometerStart: payload.startKm,
          odometerEnd: payload.endKm,
          distanceKm: Number((emp.distanceKm + km).toFixed(1)),
          conveyanceTotal: nextConveyance,
          reimb: nextReimb,
          netPay: nextNet,
          expenseSummary:
            payload.startKm !== null && payload.endKm !== null
              ? `${payload.startKm.toLocaleString()} → ${payload.endKm.toLocaleString()} km`
              : '—',
          expenseNote:
            emp.category === 'Office / Hub Staff'
              ? 'Office / Hub Staff · No odometer required'
              : `${payload.photoName ? 'Photo' : 'Manual'} · ₹${emp.rate.toFixed(2)}/km (+${formatCurrency(allowanceAdd)})`,
        };
      }),
    }));
    const empName = state.employees.find((e) => e.id === payload.empId)?.name ?? payload.empId;
    showToast(`Verified check-in recorded for ${empName} at ${payload.time}.`);
  };

  const handleSubmitPastAttendance = (payload: {
    empId: string;
    date: string;
    window: string;
    reason: string;
  }) => {
    const emp = state.employees.find((e) => e.id === payload.empId);
    if (!emp) return;
    setState((prev) => ({
      ...prev,
      pastAttendance: [
        {
          id: `pa-${Date.now()}`,
          empId: emp.id,
          empName: emp.name,
          title: `${emp.name} · ${payload.date} (${payload.window})`,
          date: payload.date,
          window: payload.window,
          reason: payload.reason,
          status: 'pending',
        },
        ...prev.pastAttendance,
      ],
    }));
    showToast(`Past-day attendance correction queued for ${emp.name}.`);
  };

  const handleSubmitLeave = (payload: {
    empId: string;
    type: 'Sick' | 'Casual' | 'Emergency';
    startDate: string;
    endDate: string;
    reason: string;
    retroactive: boolean;
  }) => {
    const emp = state.employees.find((e) => e.id === payload.empId);
    if (!emp) return;
    const fmt = (iso: string) =>
      new Date(`${iso}T12:00:00`).toLocaleDateString('en-IN', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    const range =
      payload.startDate === payload.endDate
        ? fmt(payload.startDate)
        : `${fmt(payload.startDate)} – ${fmt(payload.endDate)}`;
    setState((prev) => ({
      ...prev,
      leaves: [
        {
          id: `lv-${Date.now()}`,
          empId: emp.id,
          empName: emp.name,
          title: `${emp.name} · ${payload.retroactive ? 'Past-Day ' : ''}${payload.type} Leave`,
          type: payload.type,
          dateRange: range,
          details: `${range} · ${payload.reason}`,
          retroactive: payload.retroactive,
          retroLabel: payload.retroactive ? `Retroactive · ${fmt(payload.startDate).split(',')[0]}` : undefined,
          status: 'pending',
        },
        ...prev.leaves,
      ],
    }));
    showToast(`Leave request submitted for ${emp.name} (${range}).`);
  };

  const handleSubmitExpense = (payload: {
    empId: string;
    category: ExpenseClaim['category'];
    title: string;
    amount: number;
    details: string;
    uploadedFile?: string;
  }) => {
    const emp = state.employees.find((e) => e.id === payload.empId);
    if (!emp) return;
    const receiptCode = `#VF-${Math.floor(8850 + Math.random() * 140)}`;
    setState((prev) => ({
      ...prev,
      expenses: [
        {
          id: `ex-${Date.now()}`,
          empId: emp.id,
          empName: emp.name,
          title: `${emp.name} · ${payload.title}`,
          category: payload.category,
          details: `${payload.details} · Receipt ${receiptCode}`,
          receiptCode,
          amount: Number(payload.amount.toFixed(2)),
          uploadedFile: payload.uploadedFile,
          date: 'Dec 20, 2026',
          status: 'pending',
        },
        ...prev.expenses,
      ],
    }));
    showToast(`Expense claim (${formatCurrency(payload.amount)}) submitted for ${emp.name}.`);
  };

  // Strictly render the Employee Portal for employee sessions
  if (authUser.role === 'employee') {
    const matchedEmployee =
      state.employees.find((e) => e.id === authUser.empId) ??
      state.employees.find((e) => e.email?.toLowerCase() === authUser.email.toLowerCase()) ??
      null;
    const empId = matchedEmployee?.id;
    return (
      <EmployeePortal
        employee={matchedEmployee}
        userEmail={authUser.email}
        userName={authUser.name}
        leaves={empId ? state.leaves.filter((l) => l.empId === empId) : []}
        pastAttendance={empId ? state.pastAttendance.filter((p) => p.empId === empId) : []}
        expenses={empId ? state.expenses.filter((ex) => ex.empId === empId) : []}
        shipments={empId ? state.shipments.filter((sh) => sh.empId === empId) : []}
        onToggleGps={handleToggleDeviceGps}
        onSubmitCheckIn={handleSubmitCheckIn}
        onSubmitPastAttendance={handleSubmitPastAttendance}
        onSubmitLeave={handleSubmitLeave}
        onSubmitExpense={handleSubmitExpense}
        onUploadExpenseReceipt={handleUploadExpenseReceipt}
        onCycleTaskStatus={handleCycleTaskStatus}
        onLogout={handleLogout}
      />
    );
  }

  const pageMeta = PAGE_TITLES[activeSection];
  const effectiveEmpId = state.employees.some((e) => e.id === selectedEmpId)
    ? selectedEmpId
    : state.employees[0]?.id ?? '';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface text-light-on-surface">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        pendingLeavesCount={pendingLeavesCount}
        pendingExpensesCount={pendingExpensesCount}
        activeGpsCount={onDutyCountTotal}
        userName={authUser.name}
        userEmail={authUser.email}
        onLogout={handleLogout}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Command Bar */}
        <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-6 py-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div className="flex flex-col gap-0.5 min-w-0">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              {pageMeta.title}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {pageMeta.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search
                className="w-4 h-4 text-light-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search rep or territory..."
                aria-label="Search employee or territory"
                className="pl-8 pr-3 py-1.5 w-48 sm:w-52 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleTriggerGpsAlert}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-sm bg-light-error-container border border-light-error text-light-on-error-container font-label text-label-lg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-error transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              <MapPinOff className="w-[17px] h-[17px] text-light-error" aria-hidden="true" />
              <span>GPS Guardrail Alert</span>
            </button>

            <button
              type="button"
              onClick={handleOpenTaskModal}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              <ClipboardPlus className="w-[17px] h-[17px] text-light-primary" aria-hidden="true" />
              <span>Assign Task</span>
            </button>

            <button
              type="button"
              onClick={handleExportAttendance}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              <Download className="w-[17px] h-[17px] text-light-secondary" aria-hidden="true" />
              <span>Export</span>
            </button>

            <button
              type="button"
              onClick={handleRunPayroll}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-light-primary text-light-on-primary border border-light-outline font-label text-label-lg hover:opacity-90 active:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              <span>Run Payroll</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-sm border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg hover:bg-light-error-container hover:border-light-error hover:text-light-on-error-container transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-[16px] h-[16px]" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        {/* Admin GPS-Disabled Guardrail Notification Banner */}
        {state.gpsAlert.visible && (
          <div
            className="mx-6 mt-4 px-4 py-3 rounded-md bg-light-error-container border border-light-error text-light-on-error-container flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            role="alert"
          >
            <div className="flex items-start sm:items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-light-error shrink-0" aria-hidden="true" />
              <div>
                <p className="font-title text-title-md">
                  Device GPS Off Alert · {state.gpsAlert.empName} ({state.gpsAlert.territory})
                </p>
                <p className="font-body text-body-md">{state.gpsAlert.message}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handlePingGpsEmp()}
                className="px-3 py-1.5 rounded-sm bg-light-error text-light-on-primary font-label text-label-sm hover:opacity-90 whitespace-nowrap"
              >
                Send Re-Enable Prompt
              </button>
              <button
                type="button"
                onClick={handleDismissGpsAlert}
                className="px-2.5 py-1.5 rounded-sm border border-light-error text-light-on-error-container font-label text-label-sm hover:bg-light-surface-container-lowest whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Feedback Toast Banner */}
        {toastMsg && (
          <div
            role="status"
            className="mx-6 mt-4 px-4 py-2.5 rounded-sm bg-success-container border border-success text-on-success-container flex items-center justify-between gap-3"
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

        {/* Active View */}
        <main className="p-6 flex flex-col gap-6">
          {activeSection === 'overview' && (
            <OverviewView
              employees={state.employees}
              leaves={state.leaves}
              pastAttendance={state.pastAttendance}
              expenses={state.expenses}
              selectedEmpId={effectiveEmpId}
              onSelectEmp={setSelectedEmpId}
              searchQuery={searchQuery}
              onSaveRateCategory={handleSaveRateCategory}
              onUpdateEmployeeCredentials={handleUpdateEmployeeCredentials}
              onOpenTaskModal={handleOpenTaskModal}
              onOpenAddEmployeeModal={() => setAddEmployeeModalOpen(true)}
              onCycleTaskStatus={handleCycleTaskStatus}
              onReviewLeave={handleReviewLeave}
              onReviewPastAttendance={handleReviewPastAttendance}
              onReviewExpense={handleReviewExpense}
              onUploadExpenseReceipt={handleUploadExpenseReceipt}
              totalPayrollAccrued={totalPayrollAccrued}
              onDutyCountTotal={onDutyCountTotal}
            />
          )}

          {activeSection === 'permissions' && (
            <PermissionsView
              subUsers={state.subUsers}
              searchQuery={searchQuery}
              onTogglePermission={handleTogglePermission}
              onToggleActive={handleToggleSubUserActive}
              onAddSubUser={handleAddSubUser}
            />
          )}

          {activeSection === 'shipments' && (
            <ShipmentsView
              shipments={state.shipments}
              employees={state.employees}
              searchQuery={searchQuery}
              onBookShipment={handleBookShipment}
              onAdvanceStatus={handleAdvanceShipmentStatus}
            />
          )}

          {activeSection === 'checkin' && (
            <CheckInView
              employees={state.employees}
              selectedEmpId={effectiveEmpId}
              onSelectEmp={setSelectedEmpId}
              onToggleGps={handleToggleDeviceGps}
              onSubmitCheckIn={handleSubmitCheckIn}
              onSubmitPastAttendance={handleSubmitPastAttendance}
            />
          )}

          {activeSection === 'gps' && (
            <LiveGpsView
              employees={state.employees}
              selectedEmpId={effectiveEmpId}
              onSelectEmp={setSelectedEmpId}
              onPingGpsPrompt={handlePingGpsEmp}
              onOpenTaskModal={handleOpenTaskModal}
            />
          )}

          {activeSection === 'attendance' && (
            <AttendanceView
              employees={state.employees}
              leaves={state.leaves}
              pastAttendance={state.pastAttendance}
              onSubmitLeave={handleSubmitLeave}
            />
          )}

          {activeSection === 'expenses' && (
            <ExpensesView
              employees={state.employees}
              expenses={state.expenses}
              onSubmitExpense={handleSubmitExpense}
              onUploadReceipt={handleUploadExpenseReceipt}
            />
          )}

          {activeSection === 'payroll' && (
            <PayrollView
              employees={state.employees}
              payrollRuns={state.payrollRuns}
              totalPayrollAccrued={totalPayrollAccrued}
              onRunPayroll={handleRunPayroll}
            />
          )}
        </main>
      </div>

      <AddEmployeeModal
        open={addEmployeeModalOpen}
        onClose={() => setAddEmployeeModalOpen(false)}
        onAdd={handleAddEmployee}
      />

      <AssignTaskModal
        open={taskModalOpen}
        employees={state.employees}
        defaultEmpId={effectiveEmpId}
        onClose={() => setTaskModalOpen(false)}
        onSubmit={handleAssignTask}
      />
    </div>
  );
}
