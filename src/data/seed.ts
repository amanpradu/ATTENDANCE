import type { OpsState } from '../types/ops';

export const BRAND_LOGO_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrBNosmWZl2bqaNFETPOF5KlkV_CwZ0_ZyGN00AtcJzqCsSJU07xk9GZW15w1cHthVnkR5fNvRQAwplWmBVpfw52Dcim8rPDww9ArbaTP-S-11HkFMReppJDf_reoeG282zHP2vTnez47lmafQZiHm94HG9R16BJqx2m2dGPWbNciEvnTE7jDvbvbHGjC6GEjyaOQsTDuOAOsyxp2FlLfaNEq9vCEv5RSwbI1BN7GfuUuyDuF_c';

export const INITIAL_OPS_STATE: OpsState = {
  employees: [],
  leaves: [],
  pastAttendance: [],
  expenses: [],
  subUsers: [
    {
      id: 'su-admin',
      name: 'Admin',
      initials: 'AD',
      email: 'admin@dreamzservices.in',
      roleTitle: 'Super Admin',
      territory: 'All Territories',
      active: true,
      lastActive: 'Active now',
      permissions: {
        approvePastAttendance: true,
        editRates: true,
        manageExpenses: true,
        assignTasks: true,
        exportPayroll: true,
        viewLiveGps: true,
      },
    },
  ],
  shipments: [],
  payrollRuns: [],
  gpsAlert: {
    visible: false,
    empId: '',
    empName: '',
    territory: '',
    time: '',
    message: '',
  },
};
