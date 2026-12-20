export type NavSection =
  | 'overview'
  | 'employees'
  | 'permissions'
  | 'shipments'
  | 'checkin'
  | 'gps'
  | 'attendance'
  | 'expenses'
  | 'payroll';

export type EmployeeStatus = 'on-duty' | 'late' | 'on-leave' | 'geo-mismatch';

export type EmployeeCategory =
  | 'Field Staff'
  | 'Courier Rider'
  | 'Office / Hub Staff';

export type ConveyanceType =
  | 'Petrol Two-Wheeler'
  | 'Petrol Scooter'
  | 'Four-Wheeler / Van'
  | 'Electric Two-Wheeler'
  | 'Public Transit / Fixed';

export type TaskType = 'Pickup' | 'Delivery' | 'Client Visit' | 'Site Audit';
export type TaskStatus = 'Pending' | 'In Progress' | 'Completed' | 'Blocked';

export interface FieldTask {
  id: string;
  type: TaskType;
  title: string;
  location: string;
  due: string;
  status: TaskStatus;
  notes?: string;
  attachment?: string;
}

export interface GpsTrackPoint {
  lat: number;
  lng: number;
  timestamp: string;
  accuracyM?: number;
  speedKmh?: number;
  label?: string;
}

export interface Employee {
  id: string;
  email?: string;
  phone?: string;
  address?: string;
  pinCode?: string;
  city?: string;
  credentialToken?: string;
  initials: string;
  avatarTone: 'secondary' | 'warning' | 'error' | 'neutral';
  name: string;
  roleShort: string;
  role: string;
  territory: string;
  status: EmployeeStatus;
  statusLabel: string;
  category: EmployeeCategory;
  conveyance: ConveyanceType;
  rate: number;
  badge: string;
  checkinLine: string;
  lockLine: string;
  conveyanceTotal: number;
  coords: string;
  ping: string;
  distanceKm: number;
  battery: string;
  signal: string;
  checkinDetail: string;
  zone: string;
  odometerStart: number | null;
  odometerEnd: number | null;
  expenseSummary: string;
  expenseNote: string;
  basePay: number;
  overtimePay: number;
  allowance: number;
  reimb: number;
  netPay: number;
  workingDays: string;
  pinX: number;
  pinY: number;
  routePath: string;
  gpsEnabled: boolean;
  lat?: number;
  lng?: number;
  gpsAccuracyM?: number;
  isTrackingLive?: boolean;
  geofenceLat?: number | null;
  geofenceLng?: number | null;
  geofenceRadiusM?: number;
  geofenceStatus?: 'inside' | 'outside' | 'unset';
  faceEnrolled?: boolean;
  faceEnrolledAt?: string;
  faceDescriptor?: number[];
  lastFaceMatchScore?: number;
  lastFaceVerifiedAt?: string;
  punchStatus?: 'not-punched' | 'punched-in' | 'punched-out';
  punchInTime?: string;
  punchOutTime?: string;
  gpsTrail?: GpsTrackPoint[];
  leaveBalance: {
    sick: number;
    casual: number;
  };
  tasks: FieldTask[];
}

export type ApprovalStatus = 'pending' | 'approved' | 'declined';

export interface LeaveRequest {
  id: string;
  empId: string;
  empEmail?: string;
  empName: string;
  title: string;
  type: 'Sick' | 'Casual' | 'Emergency';
  dateRange: string;
  details: string;
  retroactive?: boolean;
  retroLabel?: string;
  status: ApprovalStatus;
}

export interface PastAttendanceRequest {
  id: string;
  empId: string;
  empEmail?: string;
  empName: string;
  title: string;
  date: string;
  window: string;
  reason: string;
  status: ApprovalStatus;
}

export interface ExpenseClaim {
  id: string;
  empId: string;
  empEmail?: string;
  empName: string;
  title: string;
  category: 'Fuel & Tolls' | 'Meals & Parking' | 'Lodging' | 'Maintenance';
  details: string;
  receiptCode: string;
  amount: number;
  uploadedFile?: string;
  date: string;
  status: ApprovalStatus;
}

export interface SubUser {
  id: string;
  name: string;
  initials: string;
  email: string;
  roleTitle: string;
  territory: string;
  active: boolean;
  lastActive: string;
  permissions: {
    approvePastAttendance: boolean;
    editRates: boolean;
    manageExpenses: boolean;
    assignTasks: boolean;
    exportPayroll: boolean;
    viewLiveGps: boolean;
  };
}

export type ShipmentStatus = 'Booked' | 'Dispatched' | 'In Transit' | 'Delivered';

export interface Shipment {
  id: string;
  orderCode: string;
  type: 'Pickup' | 'Delivery';
  client: string;
  hub: string;
  empId: string;
  empEmail?: string;
  empName: string;
  scheduledTime: string;
  weightKg: number;
  coldChain: boolean;
  priority: 'Standard' | 'Urgent';
  status: ShipmentStatus;
  manifestFile?: string;
}

export interface PayrollRun {
  id: string;
  cycle: string;
  runAt: string;
  employeeCount: number;
  totalAmount: number;
  status: 'Queued' | 'Processed';
  initiatedBy: string;
}

export interface GpsAlert {
  visible: boolean;
  empId: string;
  empEmail?: string;
  empName: string;
  territory: string;
  time: string;
  message: string;
}

export interface OpsState {
  employees: Employee[];
  leaves: LeaveRequest[];
  pastAttendance: PastAttendanceRequest[];
  expenses: ExpenseClaim[];
  subUsers: SubUser[];
  shipments: Shipment[];
  payrollRuns: PayrollRun[];
  gpsAlert: GpsAlert;
}

export interface OnboardingNotificationChannel {
  sent: boolean;
  provider: 'resend' | 'none';
  message: string;
}

export interface OnboardingNotifications {
  phoneNormalized: string;
  email: OnboardingNotificationChannel;
  messagePreview: string;
}
