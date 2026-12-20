import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  Employee,
  ExpenseClaim,
  FieldTask,
  GpsAlert,
  GpsTrackPoint,
  LeaveRequest,
  PastAttendanceRequest,
  PayrollRun,
  Shipment,
  ShipmentStatus,
  SubUser,
} from '../types/ops';
import { db, handleFirestoreError, OperationType } from './firebase';

const BOOTSTRAPPED_ADMIN_EMAILS = new Set([
  'aman@dreamzservices.in',
  'admin@dreamzservices.in',
]);

export function normalizeEmail(email: string | undefined | null): string {
  return (email ?? '').trim().toLowerCase();
}

export function isBootstrappedAdminEmail(email: string | undefined | null): boolean {
  return BOOTSTRAPPED_ADMIN_EMAILS.has(normalizeEmail(email));
}

function truncate(val: string | undefined, maxLen: number): string {
  if (!val) return '';
  return val.length > maxLen ? val.slice(0, maxLen) : val;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

function sanitizeTasks(tasks: FieldTask[] | undefined): Record<string, unknown>[] {
  if (!Array.isArray(tasks)) return [];
  return tasks.slice(0, 50).map((t) =>
    stripUndefined({
      id: truncate(t.id, 128),
      type: t.type,
      title: truncate(t.title, 200),
      location: truncate(t.location, 200),
      due: truncate(t.due, 80),
      status: t.status,
      notes: t.notes !== undefined ? truncate(t.notes, 1000) : undefined,
      attachment: t.attachment !== undefined ? truncate(t.attachment, 255) : undefined,
    })
  );
}

function sanitizeFaceDescriptor(desc: number[] | undefined): number[] | undefined {
  if (!Array.isArray(desc)) return undefined;
  return desc
    .slice(0, 64)
    .map((n) => (Number.isFinite(n) ? Number(Number(n).toFixed(4)) : 0));
}

function sanitizeGpsTrail(trail: GpsTrackPoint[] | undefined): Record<string, unknown>[] | undefined {
  if (!Array.isArray(trail)) return undefined;
  return trail.slice(-50).map((pt) =>
    stripUndefined({
      lat: Number.isFinite(pt.lat) ? Number(pt.lat.toFixed(6)) : 0,
      lng: Number.isFinite(pt.lng) ? Number(pt.lng.toFixed(6)) : 0,
      timestamp: truncate(pt.timestamp, 40),
      accuracyM:
        pt.accuracyM !== undefined && Number.isFinite(pt.accuracyM)
          ? Math.max(0, Math.round(pt.accuracyM))
          : undefined,
      speedKmh:
        pt.speedKmh !== undefined && Number.isFinite(pt.speedKmh)
          ? Number(Math.max(0, pt.speedKmh).toFixed(1))
          : undefined,
      label: pt.label !== undefined ? truncate(pt.label, 80) : undefined,
    })
  );
}

function sanitizeEmployee(emp: Employee): Record<string, unknown> {
  return stripUndefined({
    id: truncate(emp.id, 128),
    email: normalizeEmail(emp.email),
    phone: emp.phone !== undefined ? truncate(emp.phone, 32) : undefined,
    address: emp.address !== undefined ? truncate(emp.address, 300) : undefined,
    pinCode: emp.pinCode !== undefined ? truncate(emp.pinCode, 12) : undefined,
    city: emp.city !== undefined ? truncate(emp.city, 80) : undefined,
    credentialToken: emp.credentialToken !== undefined ? truncate(emp.credentialToken, 2048) : undefined,
    initials: truncate(emp.initials, 8),
    avatarTone: emp.avatarTone,
    name: truncate(emp.name, 120),
    roleShort: truncate(emp.roleShort, 160),
    role: truncate(emp.role, 200),
    territory: truncate(emp.territory, 80),
    status: emp.status,
    statusLabel: truncate(emp.statusLabel, 60),
    category: emp.category,
    conveyance: truncate(emp.conveyance, 80),
    rate: Number.isFinite(emp.rate) ? Number(emp.rate) : 0,
    badge: truncate(emp.badge, 60),
    checkinLine: truncate(emp.checkinLine, 80),
    lockLine: truncate(emp.lockLine, 120),
    conveyanceTotal: Number.isFinite(emp.conveyanceTotal) ? Number(emp.conveyanceTotal) : 0,
    coords: truncate(emp.coords, 120),
    ping: truncate(emp.ping, 80),
    distanceKm: Number.isFinite(emp.distanceKm) ? Number(emp.distanceKm) : 0,
    battery: truncate(emp.battery, 24),
    signal: truncate(emp.signal, 24),
    checkinDetail: truncate(emp.checkinDetail, 80),
    zone: truncate(emp.zone, 120),
    odometerStart: emp.odometerStart === null || Number.isFinite(emp.odometerStart) ? emp.odometerStart : null,
    odometerEnd: emp.odometerEnd === null || Number.isFinite(emp.odometerEnd) ? emp.odometerEnd : null,
    expenseSummary: truncate(emp.expenseSummary, 120),
    expenseNote: truncate(emp.expenseNote, 200),
    basePay: Number.isFinite(emp.basePay) ? Number(emp.basePay) : 0,
    overtimePay: Number.isFinite(emp.overtimePay) ? Number(emp.overtimePay) : 0,
    allowance: Number.isFinite(emp.allowance) ? Number(emp.allowance) : 0,
    reimb: Number.isFinite(emp.reimb) ? Number(emp.reimb) : 0,
    netPay: Number.isFinite(emp.netPay) ? Number(emp.netPay) : 0,
    workingDays: truncate(emp.workingDays, 60),
    pinX: Number.isFinite(emp.pinX) ? Number(emp.pinX) : 50,
    pinY: Number.isFinite(emp.pinY) ? Number(emp.pinY) : 50,
    routePath: truncate(emp.routePath, 500),
    gpsEnabled: Boolean(emp.gpsEnabled),
    lat: typeof emp.lat === 'number' && Number.isFinite(emp.lat) ? Number(emp.lat.toFixed(6)) : undefined,
    lng: typeof emp.lng === 'number' && Number.isFinite(emp.lng) ? Number(emp.lng.toFixed(6)) : undefined,
    gpsAccuracyM:
      typeof emp.gpsAccuracyM === 'number' && Number.isFinite(emp.gpsAccuracyM)
        ? Math.max(0, Math.round(emp.gpsAccuracyM))
        : undefined,
    isTrackingLive: emp.isTrackingLive !== undefined ? Boolean(emp.isTrackingLive) : undefined,
    geofenceLat:
      emp.geofenceLat === null
        ? null
        : typeof emp.geofenceLat === 'number' && Number.isFinite(emp.geofenceLat)
          ? Number(emp.geofenceLat.toFixed(6))
          : undefined,
    geofenceLng:
      emp.geofenceLng === null
        ? null
        : typeof emp.geofenceLng === 'number' && Number.isFinite(emp.geofenceLng)
          ? Number(emp.geofenceLng.toFixed(6))
          : undefined,
    geofenceRadiusM:
      typeof emp.geofenceRadiusM === 'number' && Number.isFinite(emp.geofenceRadiusM)
        ? Math.max(50, Math.min(10000, Math.round(emp.geofenceRadiusM)))
        : undefined,
    geofenceStatus: emp.geofenceStatus,
    faceEnrolled: emp.faceEnrolled !== undefined ? Boolean(emp.faceEnrolled) : undefined,
    faceEnrolledAt: emp.faceEnrolledAt !== undefined ? truncate(emp.faceEnrolledAt, 40) : undefined,
    faceDescriptor: sanitizeFaceDescriptor(emp.faceDescriptor),
    lastFaceMatchScore:
      typeof emp.lastFaceMatchScore === 'number' && Number.isFinite(emp.lastFaceMatchScore)
        ? Math.max(0, Math.min(100, Math.round(emp.lastFaceMatchScore)))
        : undefined,
    lastFaceVerifiedAt:
      emp.lastFaceVerifiedAt !== undefined ? truncate(emp.lastFaceVerifiedAt, 40) : undefined,
    punchStatus: emp.punchStatus,
    punchInTime: emp.punchInTime !== undefined ? truncate(emp.punchInTime, 40) : undefined,
    punchOutTime: emp.punchOutTime !== undefined ? truncate(emp.punchOutTime, 40) : undefined,
    gpsTrail: sanitizeGpsTrail(emp.gpsTrail),
    leaveBalance: {
      sick: Math.max(0, Number(emp.leaveBalance?.sick ?? 0)),
      casual: Math.max(0, Number(emp.leaveBalance?.casual ?? 0)),
    },
    tasks: sanitizeTasks(emp.tasks),
    updatedAt: serverTimestamp(),
  });
}

function stripDocMeta<T>(data: Record<string, unknown>): T {
  const clone = { ...data };
  delete clone.updatedAt;
  return clone as T;
}

export async function ensureAdminDoc(uid: string, email: string): Promise<boolean> {
  const normalized = normalizeEmail(email);
  const path = `admins/${uid}`;
  try {
    const ref = doc(db, 'admins', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) return true;
    if (!isBootstrappedAdminEmail(normalized)) return false;
    await setDoc(ref, {
      email: normalized,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function checkIsCloudAdmin(uid: string, email: string): Promise<boolean> {
  const normalized = normalizeEmail(email);
  if (isBootstrappedAdminEmail(normalized)) {
    try {
      await ensureAdminDoc(uid, normalized);
    } catch {
      // Bootstrapped admin email still satisfies isAdmin() in security rules
    }
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function saveEmployeeDoc(emp: Employee): Promise<void> {
  const email = normalizeEmail(emp.email);
  if (!email) return;
  const path = `employees/${emp.id}`;
  try {
    await setDoc(doc(db, 'employees', emp.id), sanitizeEmployee({ ...emp, email }));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateEmployeeFields(
  empId: string,
  fields: Partial<
    Pick<
      Employee,
      | 'status'
      | 'statusLabel'
      | 'badge'
      | 'checkinLine'
      | 'lockLine'
      | 'checkinDetail'
      | 'zone'
      | 'ping'
      | 'coords'
      | 'battery'
      | 'signal'
      | 'gpsEnabled'
      | 'lat'
      | 'lng'
      | 'gpsAccuracyM'
      | 'isTrackingLive'
      | 'geofenceLat'
      | 'geofenceLng'
      | 'geofenceRadiusM'
      | 'geofenceStatus'
      | 'faceEnrolled'
      | 'faceEnrolledAt'
      | 'faceDescriptor'
      | 'lastFaceMatchScore'
      | 'lastFaceVerifiedAt'
      | 'punchStatus'
      | 'punchInTime'
      | 'punchOutTime'
      | 'gpsTrail'
      | 'odometerStart'
      | 'odometerEnd'
      | 'distanceKm'
      | 'conveyanceTotal'
      | 'basePay'
      | 'overtimePay'
      | 'allowance'
      | 'reimb'
      | 'netPay'
      | 'expenseSummary'
      | 'expenseNote'
      | 'tasks'
      | 'category'
      | 'conveyance'
      | 'rate'
      | 'email'
      | 'phone'
      | 'address'
      | 'pinCode'
      | 'city'
      | 'territory'
      | 'role'
      | 'roleShort'
      | 'credentialToken'
    >
  >
): Promise<void> {
  const path = `employees/${empId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  for (const [key, val] of Object.entries(fields)) {
    if (val === undefined) continue;
    if (key === 'tasks') {
      payload.tasks = sanitizeTasks(val as FieldTask[]);
    } else if (key === 'faceDescriptor') {
      payload.faceDescriptor = sanitizeFaceDescriptor(val as number[]);
    } else if (key === 'gpsTrail') {
      payload.gpsTrail = sanitizeGpsTrail(val as GpsTrackPoint[]);
    } else if (key === 'email') {
      payload.email = normalizeEmail(val as string);
    } else if (key === 'address') {
      payload.address = truncate(val as string, 300);
    } else if (key === 'pinCode') {
      payload.pinCode = truncate(val as string, 12);
    } else if (key === 'city' || key === 'territory') {
      payload[key] = truncate(val as string, 80);
    } else if (key === 'coords') {
      payload.coords = truncate(val as string, 120);
    } else if (key === 'battery' || key === 'signal') {
      payload[key] = truncate(val as string, 24);
    } else if (
      key === 'faceEnrolledAt' ||
      key === 'lastFaceVerifiedAt' ||
      key === 'punchInTime' ||
      key === 'punchOutTime'
    ) {
      payload[key] = truncate(val as string, 40);
    } else {
      payload[key] = val;
    }
  }
  try {
    await updateDoc(doc(db, 'employees', empId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEmployeeDoc(empId: string): Promise<void> {
  const path = `employees/${empId}`;
  try {
    await deleteDoc(doc(db, 'employees', empId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveLeaveDoc(leave: LeaveRequest): Promise<void> {
  const path = `leaves/${leave.id}`;
  const empEmail = normalizeEmail(leave.empEmail);
  if (!empEmail) return;
  try {
    await setDoc(
      doc(db, 'leaves', leave.id),
      stripUndefined({
        id: truncate(leave.id, 128),
        empId: truncate(leave.empId, 128),
        empEmail,
        empName: truncate(leave.empName, 120),
        title: truncate(leave.title, 200),
        type: leave.type,
        dateRange: truncate(leave.dateRange, 100),
        details: truncate(leave.details, 1000),
        retroactive: leave.retroactive,
        retroLabel: leave.retroLabel !== undefined ? truncate(leave.retroLabel, 100) : undefined,
        status: leave.status,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateLeaveStatusDoc(
  leaveId: string,
  status: LeaveRequest['status']
): Promise<void> {
  const path = `leaves/${leaveId}`;
  try {
    await updateDoc(doc(db, 'leaves', leaveId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function savePastAttendanceDoc(req: PastAttendanceRequest): Promise<void> {
  const path = `pastAttendance/${req.id}`;
  const empEmail = normalizeEmail(req.empEmail);
  if (!empEmail) return;
  try {
    await setDoc(doc(db, 'pastAttendance', req.id), {
      id: truncate(req.id, 128),
      empId: truncate(req.empId, 128),
      empEmail,
      empName: truncate(req.empName, 120),
      title: truncate(req.title, 200),
      date: truncate(req.date, 40),
      window: truncate(req.window, 60),
      reason: truncate(req.reason, 1000),
      status: req.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePastAttendanceStatusDoc(
  reqId: string,
  status: PastAttendanceRequest['status']
): Promise<void> {
  const path = `pastAttendance/${reqId}`;
  try {
    await updateDoc(doc(db, 'pastAttendance', reqId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveExpenseDoc(claim: ExpenseClaim): Promise<void> {
  const path = `expenses/${claim.id}`;
  const empEmail = normalizeEmail(claim.empEmail);
  if (!empEmail) return;
  try {
    await setDoc(
      doc(db, 'expenses', claim.id),
      stripUndefined({
        id: truncate(claim.id, 128),
        empId: truncate(claim.empId, 128),
        empEmail,
        empName: truncate(claim.empName, 120),
        title: truncate(claim.title, 200),
        category: claim.category,
        details: truncate(claim.details, 1000),
        receiptCode: truncate(claim.receiptCode, 60),
        amount: Math.max(0.01, Number(claim.amount)),
        uploadedFile: claim.uploadedFile !== undefined ? truncate(claim.uploadedFile, 255) : undefined,
        date: truncate(claim.date, 40),
        status: claim.status,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateExpenseDoc(
  claimId: string,
  fields: { status?: ExpenseClaim['status']; uploadedFile?: string }
): Promise<void> {
  const path = `expenses/${claimId}`;
  try {
    await updateDoc(
      doc(db, 'expenses', claimId),
      stripUndefined({
        status: fields.status,
        uploadedFile: fields.uploadedFile !== undefined ? truncate(fields.uploadedFile, 255) : undefined,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveShipmentDoc(shipment: Shipment): Promise<void> {
  const path = `shipments/${shipment.id}`;
  const empEmail = normalizeEmail(shipment.empEmail);
  if (!empEmail) return;
  try {
    await setDoc(
      doc(db, 'shipments', shipment.id),
      stripUndefined({
        id: truncate(shipment.id, 128),
        orderCode: truncate(shipment.orderCode, 40),
        type: shipment.type,
        client: truncate(shipment.client, 160),
        hub: truncate(shipment.hub, 160),
        empId: truncate(shipment.empId, 128),
        empEmail,
        empName: truncate(shipment.empName, 120),
        scheduledTime: truncate(shipment.scheduledTime, 40),
        weightKg: Math.max(0, Number(shipment.weightKg)),
        coldChain: Boolean(shipment.coldChain),
        priority: shipment.priority,
        status: shipment.status,
        manifestFile: shipment.manifestFile !== undefined ? truncate(shipment.manifestFile, 255) : undefined,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateShipmentStatusDoc(
  shipmentId: string,
  status: ShipmentStatus
): Promise<void> {
  const path = `shipments/${shipmentId}`;
  try {
    await updateDoc(doc(db, 'shipments', shipmentId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveSubUserDoc(user: SubUser): Promise<void> {
  const path = `subUsers/${user.id}`;
  try {
    await setDoc(
      doc(db, 'subUsers', user.id),
      stripUndefined({
        id: truncate(user.id, 128),
        name: truncate(user.name, 120),
        initials: truncate(user.initials, 8),
        email: normalizeEmail(user.email),
        roleTitle: truncate(user.roleTitle, 120),
        territory: truncate(user.territory, 80),
        active: Boolean(user.active),
        lastActive: truncate(user.lastActive, 80),
        permissions: user.permissions,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSubUserDoc(
  userId: string,
  fields: { active?: boolean; permissions?: SubUser['permissions']; lastActive?: string }
): Promise<void> {
  const path = `subUsers/${userId}`;
  try {
    await updateDoc(
      doc(db, 'subUsers', userId),
      stripUndefined({
        active: fields.active,
        permissions: fields.permissions,
        lastActive: fields.lastActive !== undefined ? truncate(fields.lastActive, 80) : undefined,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function savePayrollRunDoc(run: PayrollRun): Promise<void> {
  const path = `payrollRuns/${run.id}`;
  try {
    await setDoc(doc(db, 'payrollRuns', run.id), {
      id: truncate(run.id, 128),
      cycle: truncate(run.cycle, 80),
      runAt: truncate(run.runAt, 80),
      employeeCount: Math.max(0, Number(run.employeeCount)),
      totalAmount: Math.max(0, Number(run.totalAmount)),
      status: run.status,
      initiatedBy: truncate(run.initiatedBy, 200),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveGpsAlertDoc(alert: GpsAlert): Promise<void> {
  const path = 'meta/gpsAlert';
  const empEmail = alert.empEmail ? normalizeEmail(alert.empEmail) : undefined;
  try {
    await setDoc(
      doc(db, 'meta', 'gpsAlert'),
      stripUndefined({
        visible: Boolean(alert.visible),
        empId: truncate(alert.empId, 128),
        empEmail: empEmail || undefined,
        empName: truncate(alert.empName, 120),
        territory: truncate(alert.territory, 80),
        time: truncate(alert.time, 40),
        message: truncate(alert.message, 500),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function hideGpsAlertDoc(): Promise<void> {
  const path = 'meta/gpsAlert';
  try {
    await updateDoc(doc(db, 'meta', 'gpsAlert'), {
      visible: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    // Ignore if document does not exist or employee does not own the alert
    console.warn('Could not hide GPS alert:', error);
  }
}

export interface SyncCallbacks {
  onEmployees: (employees: Employee[]) => void;
  onLeaves: (leaves: LeaveRequest[]) => void;
  onPastAttendance: (items: PastAttendanceRequest[]) => void;
  onExpenses: (items: ExpenseClaim[]) => void;
  onShipments: (items: Shipment[]) => void;
  onSubUsers?: (items: SubUser[]) => void;
  onPayrollRuns?: (items: PayrollRun[]) => void;
  onGpsAlert?: (alert: GpsAlert) => void;
  onError?: (err: unknown) => void;
}

export function subscribeOpsCollections(
  role: 'admin' | 'employee',
  email: string,
  callbacks: SyncCallbacks
): () => void {
  const normalized = normalizeEmail(email);
  const unsubs: Unsubscribe[] = [];

  const onSnapErr = (path: string) => (err: unknown) => {
    try {
      handleFirestoreError(err, OperationType.LIST, path);
    } catch (wrapped) {
      callbacks.onError?.(wrapped);
    }
  };

  if (role === 'admin') {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'employees'), limit(100)),
        (snap) => {
          callbacks.onEmployees(snap.docs.map((d) => stripDocMeta<Employee>(d.data())));
        },
        onSnapErr('employees')
      ),
      onSnapshot(
        query(collection(db, 'leaves'), limit(100)),
        (snap) => {
          callbacks.onLeaves(snap.docs.map((d) => stripDocMeta<LeaveRequest>(d.data())));
        },
        onSnapErr('leaves')
      ),
      onSnapshot(
        query(collection(db, 'pastAttendance'), limit(100)),
        (snap) => {
          callbacks.onPastAttendance(
            snap.docs.map((d) => stripDocMeta<PastAttendanceRequest>(d.data()))
          );
        },
        onSnapErr('pastAttendance')
      ),
      onSnapshot(
        query(collection(db, 'expenses'), limit(100)),
        (snap) => {
          callbacks.onExpenses(snap.docs.map((d) => stripDocMeta<ExpenseClaim>(d.data())));
        },
        onSnapErr('expenses')
      ),
      onSnapshot(
        query(collection(db, 'shipments'), limit(100)),
        (snap) => {
          callbacks.onShipments(snap.docs.map((d) => stripDocMeta<Shipment>(d.data())));
        },
        onSnapErr('shipments')
      )
    );

    if (callbacks.onSubUsers) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'subUsers'), limit(100)),
          (snap) => {
            const list = snap.docs.map((d) => stripDocMeta<SubUser>(d.data()));
            callbacks.onSubUsers?.(list);
          },
          onSnapErr('subUsers')
        )
      );
    }

    if (callbacks.onPayrollRuns) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'payrollRuns'), limit(100)),
          (snap) => {
            callbacks.onPayrollRuns?.(snap.docs.map((d) => stripDocMeta<PayrollRun>(d.data())));
          },
          onSnapErr('payrollRuns')
        )
      );
    }

    if (callbacks.onGpsAlert) {
      unsubs.push(
        onSnapshot(
          doc(db, 'meta', 'gpsAlert'),
          (snap) => {
            if (snap.exists()) {
              callbacks.onGpsAlert?.(stripDocMeta<GpsAlert>(snap.data()));
            }
          },
          (err) => {
            try {
              handleFirestoreError(err, OperationType.GET, 'meta/gpsAlert');
            } catch (wrapped) {
              callbacks.onError?.(wrapped);
            }
          }
        )
      );
    }
  } else {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'employees'), where('email', '==', normalized), limit(10)),
        (snap) => {
          callbacks.onEmployees(snap.docs.map((d) => stripDocMeta<Employee>(d.data())));
        },
        onSnapErr('employees')
      ),
      onSnapshot(
        query(collection(db, 'leaves'), where('empEmail', '==', normalized), limit(100)),
        (snap) => {
          callbacks.onLeaves(snap.docs.map((d) => stripDocMeta<LeaveRequest>(d.data())));
        },
        onSnapErr('leaves')
      ),
      onSnapshot(
        query(collection(db, 'pastAttendance'), where('empEmail', '==', normalized), limit(100)),
        (snap) => {
          callbacks.onPastAttendance(
            snap.docs.map((d) => stripDocMeta<PastAttendanceRequest>(d.data()))
          );
        },
        onSnapErr('pastAttendance')
      ),
      onSnapshot(
        query(collection(db, 'expenses'), where('empEmail', '==', normalized), limit(100)),
        (snap) => {
          callbacks.onExpenses(snap.docs.map((d) => stripDocMeta<ExpenseClaim>(d.data())));
        },
        onSnapErr('expenses')
      ),
      onSnapshot(
        query(collection(db, 'shipments'), where('empEmail', '==', normalized), limit(100)),
        (snap) => {
          callbacks.onShipments(snap.docs.map((d) => stripDocMeta<Shipment>(d.data())));
        },
        onSnapErr('shipments')
      )
    );
  }

  return () => {
    unsubs.forEach((u) => u());
  };
}
