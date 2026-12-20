import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPlus,
  Cloud,
  CloudOff,
  Copy,
  Download,
  LogOut,
  MapPinOff,
  Search,
} from 'lucide-react';
import { AddEmployeeModal, type NotifyOptions } from './components/AddEmployeeModal';
import { AssignTaskModal } from './components/AssignTaskModal';
import { AttendanceView } from './components/AttendanceView';
import { CheckInView, type CheckInSubmissionPayload } from './components/CheckInView';
import { EmployeePortal } from './components/EmployeePortal';
import { EmployeesView } from './components/EmployeesView';
import { ExpensesView } from './components/ExpensesView';
import { LiveGpsView } from './components/LiveGpsView';
import { LoginView, type AuthUser } from './components/LoginView';
import { OverviewView } from './components/OverviewView';
import { PayrollView } from './components/PayrollView';
import { PermissionsView } from './components/PermissionsView';
import { ShipmentsView } from './components/ShipmentsView';
import { Sidebar } from './components/Sidebar';
import { INITIAL_OPS_STATE } from './data/seed';
import { auth, googleProvider, isFirebaseConfigured, testConnection } from './lib/firebase';
import {
  checkIsCloudAdmin,
  deleteEmployeeDoc,
  hideGpsAlertDoc,
  normalizeEmail,
  saveEmployeeDoc,
  saveExpenseDoc,
  saveGpsAlertDoc,
  saveLeaveDoc,
  savePastAttendanceDoc,
  savePayrollRunDoc,
  saveShipmentDoc,
  saveSubUserDoc,
  subscribeOpsCollections,
  updateEmployeeFields,
  updateExpenseDoc,
  updateLeaveStatusDoc,
  updatePastAttendanceStatusDoc,
  updateShipmentStatusDoc,
  updateSubUserDoc,
} from './lib/firestoreSync';
import type {
  ConveyanceType,
  Employee,
  EmployeeCategory,
  ExpenseClaim,
  GpsTrackPoint,
  LeaveRequest,
  NavSection,
  OnboardingNotifications,
  OpsState,
  PastAttendanceRequest,
  Shipment,
  ShipmentStatus,
  SubUser,
  TaskStatus,
  TaskType,
} from './types/ops';
import { downloadCsv, formatCurrency } from './utils/format';
import { formatCoords, haversineKm, isInsideGeofence } from './utils/geo';

const LEGACY_STORAGE_KEY = 'dreamz-ops-command-v1';
const STORAGE_KEY = 'dreamz-ops-command-fresh-v2';

const PAGE_TITLES: Record<NavSection, { title: string; subtitle: string }> = {
  overview: {
    title: 'Operations Command',
    subtitle: 'Dec 20, 2026 · Fresh Operations Panel · Cycle Dec 1–31',
  },
  employees: {
    title: 'Employees',
    subtitle: 'Manage employee directory, Employee Portal logins, and petrol/km rates (₹)',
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
  const [onboardingAlert, setOnboardingAlert] = useState<{
    empName: string;
    email: string;
    notifications: OnboardingNotifications;
  } | null>(null);
  const [taskModalOpen, setTaskModalOpen] = useState<boolean>(false);
  const [addEmployeeModalOpen, setAddEmployeeModalOpen] = useState<boolean>(false);

  // Optional Google Sign-In state powering live cross-device Firestore sync
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [cloudRole, setCloudRole] = useState<'admin' | 'employee' | null>(null);

  useEffect(() => {
    void testConnection();
    if (!isFirebaseConfigured) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setCloudRole(null);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !authReady || !firebaseUser || !firebaseUser.email) {
      setCloudRole(null);
      return;
    }
    if (!firebaseUser.emailVerified) {
      setCloudRole(null);
      setToastMsg('Please verify your Google email address to enable cloud sync.');
      return;
    }

    let cancelled = false;
    let unsubscribeData: (() => void) | null = null;
    const fbEmail = normalizeEmail(firebaseUser.email);

    void (async () => {
      const isCloudAdmin = await checkIsCloudAdmin(firebaseUser.uid, fbEmail);
      if (cancelled) return;

      if (!authUser) {
        setCloudRole(isCloudAdmin ? 'admin' : 'employee');
        return;
      }

      if (authUser.role === 'admin' && !isCloudAdmin) {
        setCloudRole(null);
        setToastMsg(
          `Google account ${fbEmail} is not an Admin. Connect with aman@dreamzservices.in for Admin cloud sync.`
        );
        return;
      }

      const activeCloudRole: 'admin' | 'employee' =
        authUser.role === 'admin' && isCloudAdmin ? 'admin' : 'employee';
      setCloudRole(activeCloudRole);

      if (
        activeCloudRole === 'employee' &&
        normalizeEmail(authUser.email) !== fbEmail
      ) {
        setToastMsg(
          `Google Cloud Sync connected as ${fbEmail}, which differs from ${authUser.email}. Records are scoped to ${fbEmail}.`
        );
      }

      unsubscribeData = subscribeOpsCollections(activeCloudRole, fbEmail, {
        onEmployees: (employees) => {
          setState((prev) => ({ ...prev, employees }));
        },
        onLeaves: (leaves) => {
          setState((prev) => ({ ...prev, leaves }));
        },
        onPastAttendance: (pastAttendance) => {
          setState((prev) => ({ ...prev, pastAttendance }));
        },
        onExpenses: (expenses) => {
          setState((prev) => ({ ...prev, expenses }));
        },
        onShipments: (shipments) => {
          setState((prev) => ({ ...prev, shipments }));
        },
        onSubUsers:
          activeCloudRole === 'admin'
            ? (subUsers) => {
                if (subUsers.length > 0) {
                  setState((prev) => ({ ...prev, subUsers }));
                }
              }
            : undefined,
        onPayrollRuns:
          activeCloudRole === 'admin'
            ? (payrollRuns) => {
                setState((prev) => ({ ...prev, payrollRuns }));
              }
            : undefined,
        onGpsAlert:
          activeCloudRole === 'admin'
            ? (gpsAlert) => {
                setState((prev) => ({ ...prev, gpsAlert }));
              }
            : undefined,
        onError: () => {
          setToastMsg('Cloud sync encountered a permission or connection issue.');
        },
      });
    })();

    return () => {
      cancelled = true;
      unsubscribeData?.();
    };
  }, [authReady, firebaseUser, authUser]);

  const cloudSyncActive = Boolean(
    isFirebaseConfigured &&
      authReady &&
      firebaseUser &&
      firebaseUser.emailVerified &&
      cloudRole
  );
  const cloudSyncEmail =
    cloudSyncActive && firebaseUser?.email ? firebaseUser.email : null;

  const runCloudWrite = (task: Promise<unknown>, fallbackMsg: string) => {
    task.catch(() => {
      setToastMsg(fallbackMsg);
    });
  };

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

  const handleConnectGoogleSync = async () => {
    if (!isFirebaseConfigured) {
      showToast('Cloud sync is not configured in this environment.');
      return;
    }
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.email) {
        showToast(`Connected Google Cloud Sync as ${cred.user.email}.`);
      }
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      showToast('Could not connect Google Cloud Sync. Please allow popups and try again.');
    }
  };

  const handleDisconnectGoogleSync = async () => {
    try {
      await signOut(auth);
      setCloudRole(null);
      showToast('Google Cloud Sync disconnected.');
    } catch {
      showToast('Could not disconnect Google Cloud Sync.');
    }
  };

  const handleAuthenticated = (token: string, user: AuthUser) => {
    setAuthToken(token);
    setAuthUser(user);
    setLogoutMessage(null);
    setActiveSection('overview');
  };

  const handleLogout = () => {
    if (firebaseUser) {
      void signOut(auth).catch(() => {});
    }
    setCloudRole(null);
    setAuthToken(null);
    setAuthUser(null);
    setToastMsg(null);
    setOnboardingAlert(null);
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

  const handleEmployeePasswordReset = (
    email: string,
    credentialToken: string,
    empId?: string
  ) => {
    const normalized = normalizeEmail(email);
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((emp) =>
        (empId && emp.id === empId) || normalizeEmail(emp.email) === normalized
          ? { ...emp, credentialToken }
          : emp
      ),
    }));
  };

  if (!authToken || !authUser) {
    const credentialTokens = state.employees
      .map((e) => e.credentialToken)
      .filter((t): t is string => Boolean(t));
    return (
      <LoginView
        onAuthenticated={handleAuthenticated}
        onEmployeePasswordReset={handleEmployeePasswordReset}
        employeeCredentialTokens={credentialTokens}
        initialMessage={logoutMessage}
        cloudSyncEmail={firebaseUser?.email ?? null}
        onConnectCloudSync={isFirebaseConfigured ? handleConnectGoogleSync : undefined}
        onDisconnectCloudSync={isFirebaseConfigured ? handleDisconnectGoogleSync : undefined}
      />
    );
  }

  const registerEmployeeCredentials = async (payload: {
    empId: string;
    email: string;
    name: string;
    password?: string;
    phone?: string;
    role?: string;
    territory?: string;
    city?: string;
    pinCode?: string;
    portalUrl?: string;
    isPasswordReset?: boolean;
    sendEmail?: boolean;
  }): Promise<{
    ok: boolean;
    email?: string;
    phone?: string;
    credentialToken?: string;
    notifications?: OnboardingNotifications;
    error?: string;
  }> => {
    try {
      const res = await fetch('/api/auth/register-employee', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Dreamz-Session': authToken,
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          ...payload,
          sessionToken: authToken,
          portalUrl: payload.portalUrl || window.location.origin,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        code?: string;
        email?: string;
        phone?: string;
        credentialToken?: string;
        notifications?: OnboardingNotifications;
        error?: string;
      };
      if (
        res.status === 401 ||
        data.code === 'SESSION_EXPIRED' ||
        (res.status === 403 && /admin authorization required/i.test(data.error || ''))
      ) {
        setAuthToken(null);
        setAuthUser(null);
        setOnboardingAlert(null);
        setAddEmployeeModalOpen(false);
        setTaskModalOpen(false);
        setLogoutMessage('Your Admin session expired. Please sign in again as Admin.');
        return { ok: false, error: 'Your Admin session expired. Please sign in again as Admin.' };
      }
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
    notify: NotifyOptions
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!employee.email) {
      return { ok: false, error: 'Employee email ID is required.' };
    }
    const duplicate = state.employees.some(
      (e) => e.email && e.email.toLowerCase() === employee.email!.toLowerCase()
    );
    if (duplicate) {
      return { ok: false, error: 'An employee with this email ID already exists.' };
    }
    const reg = await registerEmployeeCredentials({
      empId: employee.id,
      email: employee.email,
      name: employee.name,
      phone: employee.phone,
      role: employee.roleShort,
      territory: employee.territory,
      city: employee.city,
      pinCode: employee.pinCode,
      isPasswordReset: false,
      sendEmail: notify.sendEmail,
    });
    if (!reg.ok || !reg.credentialToken) {
      return { ok: false, error: reg.error || 'Could not create employee account.' };
    }
    const created: Employee = {
      ...employee,
      email: normalizeEmail(reg.email || employee.email),
      phone: reg.phone || employee.phone,
      credentialToken: reg.credentialToken,
    };
    setState((prev) => ({
      ...prev,
      employees: [created, ...prev.employees],
    }));
    setSelectedEmpId(created.id);
    if (cloudSyncActive && cloudRole === 'admin') {
      runCloudWrite(saveEmployeeDoc(created), 'Saved locally, but could not sync employee to cloud.');
    }
    if (reg.notifications) {
      setOnboardingAlert({
        empName: created.name,
        email: created.email || '',
        notifications: reg.notifications,
      });
    }
    showToast(
      `Onboarded ${created.name} (${created.city || created.territory}). Configure conveyance and salary in Employees & Payroll tabs.`
    );
    return { ok: true };
  };

  const handleUpdateEmployeeCredentials = async (
    empId: string,
    email: string,
    password: string,
    phone?: string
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
    const nextPhone = phone !== undefined && phone.trim() ? phone.trim() : target.phone;
    const reg = await registerEmployeeCredentials({
      empId,
      email,
      name: target.name,
      password,
      phone: nextPhone,
      role: target.roleShort,
      territory: target.territory,
      isPasswordReset: true,
      sendEmail: true,
    });
    if (!reg.ok || !reg.credentialToken) {
      return { ok: false, error: reg.error || 'Could not update employee login.' };
    }
    const normalizedEmail = normalizeEmail(reg.email || email);
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((e) =>
        e.id === empId
          ? {
              ...e,
              email: normalizedEmail,
              phone: reg.phone || nextPhone,
              credentialToken: reg.credentialToken,
            }
          : e
      ),
    }));
    if (cloudSyncActive && cloudRole === 'admin') {
      runCloudWrite(
        updateEmployeeFields(empId, {
          email: normalizedEmail,
          phone: reg.phone || nextPhone,
          credentialToken: reg.credentialToken,
        }),
        'Updated locally, but could not sync credentials to cloud.'
      );
    }
    if (reg.notifications) {
      setOnboardingAlert({
        empName: target.name,
        email: normalizedEmail,
        notifications: reg.notifications,
      });
    }
    showToast(`Updated Employee Portal login credentials for ${target.name}.`);
    return { ok: true };
  };

  const handleDeleteEmployee = (empId: string) => {
    const target = state.employees.find((e) => e.id === empId);
    setState((prev) => ({
      ...prev,
      employees: prev.employees.filter((e) => e.id !== empId),
    }));
    if (selectedEmpId === empId) {
      const remaining = state.employees.filter((e) => e.id !== empId);
      setSelectedEmpId(remaining[0]?.id ?? '');
    }
    if (cloudSyncActive && cloudRole === 'admin') {
      runCloudWrite(deleteEmployeeDoc(empId), 'Removed locally, but could not delete from cloud.');
    }
    if (target) {
      showToast(`Removed employee ${target.name}.`);
    }
  };

  const handleSaveRateCategory = (
    empId: string,
    category: EmployeeCategory,
    conveyance: ConveyanceType,
    rate: number
  ) => {
    const fixedRate = Number(rate.toFixed(2));
    const expenseNote =
      category === 'Office / Hub Staff'
        ? 'Office / Hub Staff · No odometer required'
        : `Fixed Rate · ₹${fixedRate.toFixed(2)}/km (${conveyance})`;
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((emp) => {
        if (emp.id !== empId) return emp;
        return {
          ...emp,
          category,
          conveyance,
          rate: fixedRate,
          expenseNote,
        };
      }),
    }));
    if (cloudSyncActive && cloudRole === 'admin') {
      runCloudWrite(
        updateEmployeeFields(empId, { category, conveyance, rate: fixedRate, expenseNote }),
        'Rate saved locally, but could not sync to cloud.'
      );
    }
    const empName = state.employees.find((e) => e.id === empId)?.name ?? empId;
    showToast(
      `Saved for ${empName}: ${category} · ${conveyance} at ₹${fixedRate.toFixed(2)}/km.`
    );
  };

  const handleSaveSalary = (
    empId: string,
    basePay: number,
    allowance: number,
    overtimePay: number
  ) => {
    const cleanBase = Number(Math.max(0, basePay).toFixed(2));
    const cleanAllowance = Number(Math.max(0, allowance).toFixed(2));
    const cleanOvertime = Number(Math.max(0, overtimePay).toFixed(2));
    const target = state.employees.find((e) => e.id === empId);
    const nextNet = Number(
      (cleanBase + cleanOvertime + cleanAllowance + (target?.reimb ?? 0)).toFixed(2)
    );

    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((emp) => {
        if (emp.id !== empId) return emp;
        const netPay = Number((cleanBase + cleanOvertime + cleanAllowance + emp.reimb).toFixed(2));
        return {
          ...emp,
          basePay: cleanBase,
          allowance: cleanAllowance,
          overtimePay: cleanOvertime,
          netPay,
        };
      }),
    }));

    if (cloudSyncActive && cloudRole === 'admin') {
      runCloudWrite(
        updateEmployeeFields(empId, {
          basePay: cleanBase,
          allowance: cleanAllowance,
          overtimePay: cleanOvertime,
          netPay: nextNet,
        }),
        'Salary saved locally, but could not sync to cloud.'
      );
    }

    showToast(
      `Updated salary for ${target?.name ?? empId}: Base ${formatCurrency(cleanBase)}, Allowance ${formatCurrency(cleanAllowance)}, Net ${formatCurrency(nextNet)}.`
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
    const targetEmp = state.employees.find((e) => e.id === payload.empId);
    const nextTasks = targetEmp ? [newTask, ...targetEmp.tasks] : [newTask];
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((emp) =>
        emp.id === payload.empId ? { ...emp, tasks: [newTask, ...emp.tasks] } : emp
      ),
    }));
    setSelectedEmpId(payload.empId);
    if (cloudSyncActive && cloudRole === 'admin') {
      runCloudWrite(
        updateEmployeeFields(payload.empId, { tasks: nextTasks }),
        'Task assigned locally, but could not sync to cloud.'
      );
    }
    const empName = targetEmp?.name ?? payload.empId;
    showToast(`Assigned ${payload.type} task "${payload.title}" to ${empName} (Due ${payload.due}).`);
  };

  const handleCycleTaskStatus = (empId: string, taskId: string, nextStatus: TaskStatus) => {
    const targetEmp = state.employees.find((e) => e.id === empId);
    const nextTasks = targetEmp
      ? targetEmp.tasks.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t))
      : null;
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
    if (cloudSyncActive && nextTasks) {
      runCloudWrite(
        updateEmployeeFields(empId, { tasks: nextTasks }),
        'Task updated locally, but could not sync to cloud.'
      );
    }
    showToast(`Task status updated to ${nextStatus}.`);
  };

  const handleReviewLeave = (id: string, decision: 'approved' | 'declined') => {
    const target = state.leaves.find((l) => l.id === id);
    setState((prev) => ({
      ...prev,
      leaves: prev.leaves.map((l) => (l.id === id ? { ...l, status: decision } : l)),
    }));
    if (cloudSyncActive && cloudRole === 'admin') {
      runCloudWrite(
        updateLeaveStatusDoc(id, decision),
        'Leave updated locally, but could not sync to cloud.'
      );
    }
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
    if (cloudSyncActive && cloudRole === 'admin') {
      runCloudWrite(
        updatePastAttendanceStatusDoc(id, decision),
        'Attendance updated locally, but could not sync to cloud.'
      );
    }
    if (target) {
      showToast(`${decision === 'approved' ? 'Approved' : 'Declined'} ${target.title}.`);
    }
  };

  const handleReviewExpense = (id: string, decision: 'approved' | 'declined') => {
    const target = state.expenses.find((e) => e.id === id);
    const targetEmp = target ? state.employees.find((emp) => emp.id === target.empId) : undefined;
    const nextReimb =
      decision === 'approved' && target && targetEmp
        ? Number((targetEmp.reimb + target.amount).toFixed(2))
        : undefined;
    const nextNet =
      decision === 'approved' && targetEmp && nextReimb !== undefined
        ? Number((targetEmp.basePay + targetEmp.overtimePay + targetEmp.allowance + nextReimb).toFixed(2))
        : undefined;

    setState((prev) => {
      const updatedExpenses = prev.expenses.map((e) =>
        e.id === id ? { ...e, status: decision } : e
      );
      const updatedEmployees =
        decision === 'approved' && target
          ? prev.employees.map((emp) => {
              if (emp.id !== target.empId) return emp;
              const reimb = Number((emp.reimb + target.amount).toFixed(2));
              const netPay = Number((emp.basePay + emp.overtimePay + emp.allowance + reimb).toFixed(2));
              return { ...emp, reimb, netPay };
            })
          : prev.employees;
      return {
        ...prev,
        expenses: updatedExpenses,
        employees: updatedEmployees,
      };
    });
    if (cloudSyncActive && cloudRole === 'admin') {
      runCloudWrite(
        updateExpenseDoc(id, { status: decision }),
        'Expense updated locally, but could not sync to cloud.'
      );
      if (decision === 'approved' && targetEmp && nextReimb !== undefined && nextNet !== undefined) {
        runCloudWrite(
          updateEmployeeFields(targetEmp.id, { reimb: nextReimb, netPay: nextNet }),
          'Payroll reimbursement updated locally, but could not sync to cloud.'
        );
      }
    }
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
    if (cloudSyncActive) {
      runCloudWrite(
        updateExpenseDoc(id, { uploadedFile: fileName }),
        'Receipt saved locally, but could not sync to cloud.'
      );
    }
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
        'Email',
        'Mobile',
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
        e.email || '',
        e.phone || '',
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
    if (cloudSyncActive && cloudRole === 'admin') {
      runCloudWrite(
        savePayrollRunDoc(newRun),
        'Payroll queued locally, but could not sync to cloud.'
      );
    }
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
    const alert = {
      visible: true,
      empId: target.id,
      empEmail: target.email ? normalizeEmail(target.email) : undefined,
      empName: target.name,
      territory: target.territory,
      time: nowTime,
      message: `Employee disabled device GPS at ${nowTime}. Employee App is automatically locked until location is re-enabled.`,
    };
    setState((prev) => ({
      ...prev,
      gpsAlert: alert,
    }));
    if (cloudSyncActive && cloudRole === 'admin') {
      runCloudWrite(saveGpsAlertDoc(alert), 'Alert triggered locally, but could not sync to cloud.');
    }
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
    if (cloudSyncActive && cloudRole === 'admin') {
      void hideGpsAlertDoc();
    }
  };

  const handleTogglePermission = (userId: string, key: keyof SubUser['permissions']) => {
    const target = state.subUsers.find((u) => u.id === userId);
    const nextPermissions = target
      ? { ...target.permissions, [key]: !target.permissions[key] }
      : null;
    setState((prev) => ({
      ...prev,
      subUsers: prev.subUsers.map((u) =>
        u.id === userId
          ? { ...u, permissions: { ...u.permissions, [key]: !u.permissions[key] } }
          : u
      ),
    }));
    if (cloudSyncActive && cloudRole === 'admin' && nextPermissions) {
      runCloudWrite(
        updateSubUserDoc(userId, { permissions: nextPermissions }),
        'Permission updated locally, but could not sync to cloud.'
      );
    }
    showToast('Sub-user permission updated.');
  };

  const handleToggleSubUserActive = (userId: string) => {
    const target = state.subUsers.find((u) => u.id === userId);
    const nextActive = target ? !target.active : undefined;
    setState((prev) => ({
      ...prev,
      subUsers: prev.subUsers.map((u) => (u.id === userId ? { ...u, active: !u.active } : u)),
    }));
    if (cloudSyncActive && cloudRole === 'admin' && nextActive !== undefined) {
      runCloudWrite(
        updateSubUserDoc(userId, { active: nextActive }),
        'Access status updated locally, but could not sync to cloud.'
      );
    }
    showToast('Sub-user access status updated.');
  };

  const handleAddSubUser = (user: SubUser) => {
    setState((prev) => ({
      ...prev,
      subUsers: [user, ...prev.subUsers],
    }));
    if (cloudSyncActive && cloudRole === 'admin') {
      runCloudWrite(
        saveSubUserDoc(user),
        'Sub-user added locally, but could not sync to cloud.'
      );
    }
    showToast(`Added authorized sub-user ${user.name}.`);
  };

  const handleBookShipment = (shipment: Omit<Shipment, 'id' | 'orderCode' | 'status'>) => {
    const emp = state.employees.find((e) => e.id === shipment.empId);
    const orderCode = `SH-${9043 + state.shipments.length}`;
    const newShipment: Shipment = {
      ...shipment,
      id: `sh-${Date.now()}`,
      orderCode,
      empEmail: emp?.email ? normalizeEmail(emp.email) : undefined,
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
    const nextTasks = emp ? [syncedTask, ...emp.tasks] : [syncedTask];
    setState((prev) => ({
      ...prev,
      shipments: [newShipment, ...prev.shipments],
      employees: prev.employees.map((item) =>
        item.id === shipment.empId ? { ...item, tasks: [syncedTask, ...item.tasks] } : item
      ),
    }));
    if (cloudSyncActive && cloudRole === 'admin') {
      runCloudWrite(
        saveShipmentDoc(newShipment),
        'Shipment booked locally, but could not sync to cloud.'
      );
      if (emp) {
        runCloudWrite(
          updateEmployeeFields(emp.id, { tasks: nextTasks }),
          'Task synced locally, but could not sync to cloud.'
        );
      }
    }
    showToast(`Booked ${orderCode} and assigned to ${shipment.empName}.`);
  };

  const handleAdvanceShipmentStatus = (shipmentId: string, status: ShipmentStatus) => {
    setState((prev) => ({
      ...prev,
      shipments: prev.shipments.map((s) => (s.id === shipmentId ? { ...s, status } : s)),
    }));
    if (cloudSyncActive && cloudRole === 'admin') {
      runCloudWrite(
        updateShipmentStatusDoc(shipmentId, status),
        'Shipment status updated locally, but could not sync to cloud.'
      );
    }
    showToast(`Shipment status updated to ${status}.`);
  };

  const handleToggleDeviceGps = (empId: string, enabled: boolean) => {
    const emp = state.employees.find((e) => e.id === empId);
    const nowTime = new Date().toTimeString().slice(0, 5);
    const empPatch = !enabled
      ? {
          gpsEnabled: false,
          status: 'geo-mismatch' as const,
          statusLabel: 'Blocked',
          badge: 'GPS Off · Locked',
          lockLine: 'Device GPS Off · App Locked',
          zone: 'Device GPS Off (Guardrail Triggered)',
        }
      : {
          gpsEnabled: true,
          status: 'on-duty' as const,
          statusLabel: 'On Duty',
          badge: 'Geo-Verified',
          lockLine: 'Face Verified · Locked Zone',
          zone: `Face OK · ${emp?.territory ?? 'Assigned'} Zone`,
          ping: 'Updated just now',
        };
    const nextAlert =
      !enabled && emp
        ? {
            visible: true,
            empId: emp.id,
            empEmail: emp.email ? normalizeEmail(emp.email) : undefined,
            empName: emp.name,
            territory: emp.territory,
            time: nowTime,
            message: `Employee disabled device GPS at ${nowTime}. Employee App is automatically locked until location is re-enabled.`,
          }
        : null;

    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((item) =>
        item.id !== empId ? item : { ...item, ...empPatch }
      ),
      gpsAlert: nextAlert
        ? nextAlert
        : prev.gpsAlert.empId === empId
          ? { ...prev.gpsAlert, visible: false }
          : prev.gpsAlert,
    }));
    if (cloudSyncActive) {
      runCloudWrite(
        updateEmployeeFields(empId, empPatch),
        'GPS status updated locally, but could not sync to cloud.'
      );
      if (nextAlert) {
        runCloudWrite(
          saveGpsAlertDoc(nextAlert),
          'GPS alert triggered locally, but could not sync to cloud.'
        );
      } else if (state.gpsAlert.empId === empId) {
        void hideGpsAlertDoc();
      }
    }
    if (emp) {
      showToast(
        enabled
          ? `${emp.name} re-enabled device GPS. App guardrail unlocked.`
          : `GPS disabled for ${emp.name}. Admin alert banner triggered and check-in locked.`
      );
    }
  };

  const handleEnrollFace = (empId: string, descriptor: number[]) => {
    const emp = state.employees.find((e) => e.id === empId);
    const nowLabel = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const patch: Partial<Employee> = {
      faceEnrolled: true,
      faceEnrolledAt: nowLabel,
      faceDescriptor: descriptor,
      badge: 'Face Enrolled',
      lockLine: `Face Biometric Enrolled (${nowLabel})`,
    };
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((item) =>
        item.id === empId ? { ...item, ...patch } : item
      ),
    }));
    if (cloudSyncActive) {
      runCloudWrite(
        updateEmployeeFields(empId, patch),
        'Face template saved locally, but could not sync to cloud.'
      );
    }
    if (emp) {
      showToast(`Face biometric enrolled for ${emp.name}.`);
    }
  };

  const handleSetTrackingLive = (empId: string, active: boolean) => {
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((item) =>
        item.id === empId
          ? {
              ...item,
              isTrackingLive: active,
              ping: active ? 'Live GPS active' : item.ping,
            }
          : item
      ),
    }));
    if (cloudSyncActive) {
      runCloudWrite(
        updateEmployeeFields(empId, {
          isTrackingLive: active,
          ping: active ? 'Live GPS active' : 'Tracking paused',
        }),
        'Tracking status updated locally, but could not sync to cloud.'
      );
    }
  };

  const handleRecordGpsPoint = (
    empId: string,
    point: GpsTrackPoint,
    battery?: string,
    signal?: string
  ) => {
    const targetEmp = state.employees.find((e) => e.id === empId);
    if (!targetEmp) return;

    const existingTrail = targetEmp.gpsTrail ?? [];
    const lastPt = existingTrail[existingTrail.length - 1];
    const deltaKm = lastPt
      ? haversineKm(lastPt.lat, lastPt.lng, point.lat, point.lng)
      : 0;
    // Ignore unrealistic GPS teleports (> 30 km in a single ping) and tiny jitter (< 0.015 km)
    const validDeltaKm = deltaKm >= 0.015 && deltaKm <= 30 ? deltaKm : 0;

    let geofenceStatus: Employee['geofenceStatus'] = targetEmp.geofenceStatus ?? 'unset';
    let zoneLine = `${targetEmp.city || targetEmp.territory} · Live GPS`;
    let nextStatus = targetEmp.status;
    let nextStatusLabel = targetEmp.statusLabel;

    if (
      typeof targetEmp.geofenceLat === 'number' &&
      typeof targetEmp.geofenceLng === 'number' &&
      Number.isFinite(targetEmp.geofenceLat) &&
      Number.isFinite(targetEmp.geofenceLng)
    ) {
      const radiusM = targetEmp.geofenceRadiusM || 300;
      const check = isInsideGeofence(
        point.lat,
        point.lng,
        targetEmp.geofenceLat,
        targetEmp.geofenceLng,
        radiusM
      );
      geofenceStatus = check.inside ? 'inside' : 'outside';
      zoneLine = check.inside
        ? `Inside Geofence (${check.distanceM}m from center)`
        : `Outside Geofence (${check.distanceM}m > ${radiusM}m limit)`;
      if (!check.inside) {
        nextStatus = 'geo-mismatch';
        nextStatusLabel = 'Geo-Alert';
      } else if (targetEmp.status === 'geo-mismatch' && targetEmp.gpsEnabled) {
        nextStatus = 'on-duty';
        nextStatusLabel = 'On Duty';
      }
    }

    const trailPoint: GpsTrackPoint = {
      ...point,
      label:
        geofenceStatus === 'outside'
          ? `${point.label || 'GPS Ping'} (Outside Zone)`
          : point.label || 'GPS Ping',
    };
    const nextTrail = [...existingTrail, trailPoint].slice(-50);
    const nextDistanceKm = Number((targetEmp.distanceKm + validDeltaKm).toFixed(2));
    const gpsConveyanceAdd =
      targetEmp.category !== 'Office / Hub Staff' && validDeltaKm > 0
        ? Number((validDeltaKm * targetEmp.rate).toFixed(2))
        : 0;
    const nextConveyance = Number((targetEmp.conveyanceTotal + gpsConveyanceAdd).toFixed(2));
    const nextReimb = Number((targetEmp.reimb + gpsConveyanceAdd).toFixed(2));
    const nextNet = Number(
      (targetEmp.basePay + targetEmp.overtimePay + targetEmp.allowance + nextReimb).toFixed(2)
    );

    const patch: Partial<Employee> = {
      lat: point.lat,
      lng: point.lng,
      gpsAccuracyM: point.accuracyM,
      coords: formatCoords(point.lat, point.lng),
      ping: `Live · ${point.timestamp}`,
      battery: battery || targetEmp.battery,
      signal: signal || targetEmp.signal,
      geofenceStatus,
      zone: zoneLine,
      status: nextStatus,
      statusLabel: nextStatusLabel,
      distanceKm: nextDistanceKm,
      conveyanceTotal: nextConveyance,
      reimb: nextReimb,
      netPay: nextNet,
      gpsTrail: nextTrail,
    };

    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((item) =>
        item.id === empId ? { ...item, ...patch } : item
      ),
    }));

    if (cloudSyncActive) {
      runCloudWrite(
        updateEmployeeFields(empId, patch),
        'Live GPS point saved locally, but could not sync to cloud.'
      );
    }
  };

  const handleSaveGeofence = (
    empId: string,
    lat: number | null,
    lng: number | null,
    radiusM: number
  ) => {
    const targetEmp = state.employees.find((e) => e.id === empId);
    if (!targetEmp) return;

    let geofenceStatus: Employee['geofenceStatus'] = 'unset';
    let zone = `${targetEmp.city || targetEmp.territory}`;
    if (lat !== null && lng !== null && typeof targetEmp.lat === 'number' && typeof targetEmp.lng === 'number') {
      const check = isInsideGeofence(targetEmp.lat, targetEmp.lng, lat, lng, radiusM);
      geofenceStatus = check.inside ? 'inside' : 'outside';
      zone = check.inside
        ? `Inside Geofence (${check.distanceM}m from center)`
        : `Outside Geofence (${check.distanceM}m > ${radiusM}m limit)`;
    }

    const patch: Partial<Employee> = {
      geofenceLat: lat,
      geofenceLng: lng,
      geofenceRadiusM: radiusM,
      geofenceStatus,
      zone,
    };

    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((item) =>
        item.id === empId ? { ...item, ...patch } : item
      ),
    }));

    if (cloudSyncActive && cloudRole === 'admin') {
      runCloudWrite(
        updateEmployeeFields(empId, patch),
        'Geofence saved locally, but could not sync to cloud.'
      );
    }

    showToast(
      lat === null || lng === null
        ? `Cleared geofence for ${targetEmp.name}.`
        : `Saved ${radiusM}m geofence for ${targetEmp.name} (${formatCoords(lat, lng)}).`
    );
  };

  const handleSubmitCheckIn = (payload: CheckInSubmissionPayload) => {
    const targetEmp = state.employees.find((e) => e.id === payload.empId);
    const computedPatch = targetEmp
      ? (() => {
          const km =
            payload.startKm !== null && payload.endKm !== null
              ? Math.max(0, payload.endKm - payload.startKm)
              : 0;
          const allowanceAdd = Number((km * targetEmp.rate).toFixed(2));
          const nextConveyance = Number((targetEmp.conveyanceTotal + allowanceAdd).toFixed(2));
          const nextReimb = Number((targetEmp.reimb + allowanceAdd).toFixed(2));
          const nextNet = Number(
            (targetEmp.basePay + targetEmp.overtimePay + targetEmp.allowance + nextReimb).toFixed(2)
          );
          const isPunchOut = payload.action === 'punch-out';
          const isLate = !isPunchOut && payload.time > '09:10';
          const scoreLabel =
            typeof payload.faceMatchScore === 'number'
              ? `Face ${payload.faceMatchScore}% OK`
              : payload.faceVerified
                ? 'Face Verified'
                : 'GPS Verified';

          let geofenceStatus = targetEmp.geofenceStatus ?? 'unset';
          let zoneLine = `${scoreLabel} · ${targetEmp.city || targetEmp.territory}`;
          let status: Employee['status'] = isLate ? 'late' : 'on-duty';
          let statusLabel = isPunchOut ? 'Punched Out' : isLate ? 'Late Check-In' : 'On Duty';

          if (
            typeof payload.lat === 'number' &&
            typeof payload.lng === 'number' &&
            typeof targetEmp.geofenceLat === 'number' &&
            typeof targetEmp.geofenceLng === 'number'
          ) {
            const radiusM = targetEmp.geofenceRadiusM || 300;
            const check = isInsideGeofence(
              payload.lat,
              payload.lng,
              targetEmp.geofenceLat,
              targetEmp.geofenceLng,
              radiusM
            );
            geofenceStatus = check.inside ? 'inside' : 'outside';
            if (!check.inside) {
              status = 'geo-mismatch';
              statusLabel = 'Geo-Alert';
              zoneLine = `Outside Geofence (${check.distanceM}m > ${radiusM}m)`;
            } else {
              zoneLine = `${scoreLabel} · Inside Geofence (${check.distanceM}m)`;
            }
          }

          const existingTrail = targetEmp.gpsTrail ?? [];
          const nextTrail: GpsTrackPoint[] =
            typeof payload.lat === 'number' && typeof payload.lng === 'number'
              ? [
                  ...existingTrail,
                  {
                    lat: payload.lat,
                    lng: payload.lng,
                    timestamp: payload.time,
                    accuracyM: payload.accuracyM,
                    label: isPunchOut
                      ? `Punch-Out (${scoreLabel})`
                      : `Punch-In (${scoreLabel})`,
                  },
                ].slice(-50)
              : existingTrail;

          return {
            status,
            statusLabel,
            badge: scoreLabel,
            punchStatus: (isPunchOut ? 'punched-out' : 'punched-in') as Employee['punchStatus'],
            punchInTime: isPunchOut ? targetEmp.punchInTime ?? payload.time : payload.time,
            punchOutTime: isPunchOut ? payload.time : targetEmp.punchOutTime,
            isTrackingLive: !isPunchOut,
            lastFaceMatchScore: payload.faceMatchScore ?? targetEmp.lastFaceMatchScore,
            lastFaceVerifiedAt: payload.time,
            checkinLine: isPunchOut
              ? `Out ${payload.time} · Shift Complete`
              : `In ${payload.time} · ${isLate ? 'Late' : 'On Time'}`,
            checkinDetail: isPunchOut
              ? `Out ${payload.time} (${scoreLabel})`
              : `In ${payload.time} (${scoreLabel})`,
            lockLine: `${scoreLabel} · ${geofenceStatus === 'outside' ? 'Outside Geofence' : 'GPS Verified'}`,
            zone: zoneLine,
            coords:
              typeof payload.lat === 'number' && typeof payload.lng === 'number'
                ? formatCoords(payload.lat, payload.lng)
                : targetEmp.coords,
            lat: payload.lat ?? targetEmp.lat,
            lng: payload.lng ?? targetEmp.lng,
            gpsAccuracyM: payload.accuracyM ?? targetEmp.gpsAccuracyM,
            geofenceStatus,
            battery: payload.battery ?? targetEmp.battery,
            signal: payload.signal ?? targetEmp.signal,
            ping: `Updated at ${payload.time}`,
            odometerStart: payload.startKm,
            odometerEnd: payload.endKm,
            distanceKm: Number((targetEmp.distanceKm + km).toFixed(2)),
            conveyanceTotal: nextConveyance,
            reimb: nextReimb,
            netPay: nextNet,
            gpsTrail: nextTrail,
            expenseSummary:
              payload.startKm !== null && payload.endKm !== null
                ? `${payload.startKm.toLocaleString()} → ${payload.endKm.toLocaleString()} km`
                : '—',
            expenseNote:
              targetEmp.category === 'Office / Hub Staff'
                ? 'Office / Hub Staff · No odometer required'
                : `${payload.photoName ? 'Photo' : 'Manual'} · ₹${targetEmp.rate.toFixed(2)}/km (+${formatCurrency(allowanceAdd)})`,
          };
        })()
      : null;

    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((emp) =>
        emp.id !== payload.empId || !computedPatch ? emp : { ...emp, ...computedPatch }
      ),
    }));
    if (cloudSyncActive && computedPatch) {
      runCloudWrite(
        updateEmployeeFields(payload.empId, computedPatch),
        'Punch saved locally, but could not sync to cloud.'
      );
    }
    const empName = targetEmp?.name ?? payload.empId;
    showToast(
      `${payload.action === 'punch-out' ? 'Face-verified Punch-Out' : 'Face-verified Punch-In'} recorded for ${empName} at ${payload.time}${
        payload.faceMatchScore ? ` (${payload.faceMatchScore}% match)` : ''
      }.`
    );
  };

  const handleSubmitPastAttendance = (payload: {
    empId: string;
    date: string;
    window: string;
    reason: string;
  }) => {
    const emp = state.employees.find((e) => e.id === payload.empId);
    if (!emp) return;
    const newReq: PastAttendanceRequest = {
      id: `pa-${Date.now()}`,
      empId: emp.id,
      empEmail: emp.email ? normalizeEmail(emp.email) : undefined,
      empName: emp.name,
      title: `${emp.name} · ${payload.date} (${payload.window})`,
      date: payload.date,
      window: payload.window,
      reason: payload.reason,
      status: 'pending',
    };
    setState((prev) => ({
      ...prev,
      pastAttendance: [newReq, ...prev.pastAttendance],
    }));
    if (cloudSyncActive) {
      runCloudWrite(
        savePastAttendanceDoc(newReq),
        'Attendance request saved locally, but could not sync to cloud.'
      );
    }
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
    const newLeave: LeaveRequest = {
      id: `lv-${Date.now()}`,
      empId: emp.id,
      empEmail: emp.email ? normalizeEmail(emp.email) : undefined,
      empName: emp.name,
      title: `${emp.name} · ${payload.retroactive ? 'Past-Day ' : ''}${payload.type} Leave`,
      type: payload.type,
      dateRange: range,
      details: `${range} · ${payload.reason}`,
      retroactive: payload.retroactive,
      retroLabel: payload.retroactive
        ? `Retroactive · ${fmt(payload.startDate).split(',')[0]}`
        : undefined,
      status: 'pending',
    };
    setState((prev) => ({
      ...prev,
      leaves: [newLeave, ...prev.leaves],
    }));
    if (cloudSyncActive) {
      runCloudWrite(
        saveLeaveDoc(newLeave),
        'Leave request saved locally, but could not sync to cloud.'
      );
    }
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
    const newClaim: ExpenseClaim = {
      id: `ex-${Date.now()}`,
      empId: emp.id,
      empEmail: emp.email ? normalizeEmail(emp.email) : undefined,
      empName: emp.name,
      title: `${emp.name} · ${payload.title}`,
      category: payload.category,
      details: `${payload.details} · Receipt ${receiptCode}`,
      receiptCode,
      amount: Number(payload.amount.toFixed(2)),
      uploadedFile: payload.uploadedFile,
      date: 'Dec 20, 2026',
      status: 'pending',
    };
    setState((prev) => ({
      ...prev,
      expenses: [newClaim, ...prev.expenses],
    }));
    if (cloudSyncActive) {
      runCloudWrite(
        saveExpenseDoc(newClaim),
        'Expense claim saved locally, but could not sync to cloud.'
      );
    }
    showToast(`Expense claim (${formatCurrency(payload.amount)}) submitted for ${emp.name}.`);
  };

  // Strictly render the Employee Portal for employee sessions
  if (authUser.role === 'employee') {
    const matchedEmployee =
      state.employees.find((e) => e.id === authUser.empId) ??
      state.employees.find((e) => normalizeEmail(e.email) === normalizeEmail(authUser.email)) ??
      (cloudSyncEmail
        ? state.employees.find((e) => normalizeEmail(e.email) === normalizeEmail(cloudSyncEmail))
        : undefined) ??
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
        onEnrollFace={handleEnrollFace}
        onRecordGpsPoint={handleRecordGpsPoint}
        onSetTrackingLive={handleSetTrackingLive}
        onSubmitCheckIn={handleSubmitCheckIn}
        onSubmitPastAttendance={handleSubmitPastAttendance}
        onSubmitLeave={handleSubmitLeave}
        onSubmitExpense={handleSubmitExpense}
        onUploadExpenseReceipt={handleUploadExpenseReceipt}
        onCycleTaskStatus={handleCycleTaskStatus}
        onLogout={handleLogout}
        cloudSyncEmail={cloudSyncEmail}
        onConnectCloudSync={isFirebaseConfigured ? handleConnectGoogleSync : undefined}
        onDisconnectCloudSync={isFirebaseConfigured ? handleDisconnectGoogleSync : undefined}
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
        employeesCount={state.employees.length}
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

            {isFirebaseConfigured && (
              <button
                type="button"
                onClick={cloudSyncEmail ? handleDisconnectGoogleSync : handleConnectGoogleSync}
                title={
                  cloudSyncEmail
                    ? `Live Firestore sync active (${cloudSyncEmail}). Click to disconnect.`
                    : 'Connect Google account for live cross-device Firestore sync'
                }
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-sm border font-label text-label-lg transition-colors whitespace-nowrap shrink-0 ${
                  cloudSyncEmail
                    ? 'border-success bg-success-container text-on-success-container hover:opacity-90'
                    : 'border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low'
                }`}
              >
                {cloudSyncEmail ? (
                  <>
                    <Cloud className="w-[16px] h-[16px]" aria-hidden="true" />
                    <span>Cloud Synced</span>
                  </>
                ) : (
                  <>
                    <CloudOff className="w-[16px] h-[16px] text-light-secondary" aria-hidden="true" />
                    <span>Cloud Sync</span>
                  </>
                )}
              </button>
            )}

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

        {/* Employee Onboarding Confirmation Delivery Banner */}
        {onboardingAlert && (
          <div
            role="status"
            className="mx-6 mt-4 p-4 rounded-md bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-title text-title-md text-light-on-surface">
                  Onboarding Confirmation Status · {onboardingAlert.empName}
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {onboardingAlert.email}
                  {onboardingAlert.notifications.phoneNormalized
                    ? ` · ${onboardingAlert.notifications.phoneNormalized}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOnboardingAlert(null)}
                className="font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface underline"
              >
                Dismiss
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              <div
                className={`p-3 rounded-sm border text-body-md ${
                  onboardingAlert.notifications.email.sent
                    ? 'bg-success-container border-success text-on-success-container'
                    : 'bg-warning-container border-warning text-on-warning-container'
                }`}
              >
                <span className="font-label text-label-sm block">
                  Email Confirmation:{' '}
                  {onboardingAlert.notifications.email.sent ? 'Sent' : 'Not Sent'}
                </span>
                <span className="font-body text-label-sm block">
                  {onboardingAlert.notifications.email.message}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard
                    ?.writeText(onboardingAlert.notifications.messagePreview)
                    .then(() => showToast('Login details copied to clipboard.'))
                    .catch(() => showToast('Copy unavailable in this browser.'));
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-sm hover:bg-light-surface-container"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copy Login Message</span>
              </button>
            </div>
          </div>
        )}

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

          {activeSection === 'employees' && (
            <EmployeesView
              employees={state.employees}
              selectedEmpId={effectiveEmpId}
              onSelectEmp={setSelectedEmpId}
              searchQuery={searchQuery}
              onOpenAddEmployeeModal={() => setAddEmployeeModalOpen(true)}
              onSaveRateCategory={handleSaveRateCategory}
              onUpdateEmployeeCredentials={handleUpdateEmployeeCredentials}
              onDeleteEmployee={handleDeleteEmployee}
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
              onEnrollFace={handleEnrollFace}
              onRecordGpsPoint={handleRecordGpsPoint}
              onSetTrackingLive={handleSetTrackingLive}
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
              onSaveGeofence={handleSaveGeofence}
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
              onSaveSalary={handleSaveSalary}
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
