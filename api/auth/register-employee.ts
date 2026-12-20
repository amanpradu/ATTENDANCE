import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  extractSessionToken,
  registerEmployeeCredential,
  sendEmployeeOnboardingNotifications,
  verifySessionToken,
} from '../../server/authService.js';

type ApiReq = IncomingMessage & {
  body?: {
    empId?: string;
    email?: string;
    name?: string;
    password?: string;
    phone?: string;
    role?: string;
    territory?: string;
    city?: string;
    pinCode?: string;
    portalUrl?: string;
    isPasswordReset?: boolean;
    sendEmail?: boolean;
  };
  method?: string;
};
type ApiRes = ServerResponse & {
  status: (code: number) => ApiRes;
  json: (body: unknown) => void;
};

export default async function handler(req: ApiReq, res: ApiRes) {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }
  const session = verifySessionToken(extractSessionToken(req.headers));
  if (!session) {
    res.status(401).json({
      ok: false,
      code: 'SESSION_EXPIRED',
      error: 'Your session expired. Please sign in again as Admin.',
    });
    return;
  }
  if (session.role !== 'admin') {
    res.status(403).json({
      ok: false,
      code: 'FORBIDDEN',
      error: 'Admin authorization required. Please sign in on the Admin Login tab.',
    });
    return;
  }
  const {
    empId,
    email,
    name,
    password,
    phone,
    role,
    territory,
    city,
    pinCode,
    portalUrl,
    isPasswordReset,
    sendEmail,
  } = req.body ?? {};
  const result = registerEmployeeCredential({
    empId: empId ?? '',
    email: email ?? '',
    name: name ?? '',
    password,
  });
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  const notifications = await sendEmployeeOnboardingNotifications({
    name: name ?? '',
    email: email ?? '',
    password,
    phone,
    role,
    territory,
    city,
    pinCode,
    portalUrl,
    isPasswordReset: Boolean(isPasswordReset),
    sendEmail,
  });
  res.status(200).json({ ...result, phone: notifications.phoneNormalized || phone || '', notifications });
}
