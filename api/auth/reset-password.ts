import type { IncomingMessage, ServerResponse } from 'node:http';
import { resetPasswordWithOtp } from '../../server/authService.js';

type ApiReq = IncomingMessage & {
  body?: {
    email?: string;
    otp?: string;
    newPassword?: string;
    role?: 'admin' | 'employee';
    otpChallenge?: string;
    credentialTokens?: string[];
  };
  method?: string;
};
type ApiRes = ServerResponse & {
  status: (code: number) => ApiRes;
  json: (body: unknown) => void;
};

export default function handler(req: ApiReq, res: ApiRes) {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }
  const { email, otp, newPassword, role, otpChallenge, credentialTokens } = req.body ?? {};
  const result = resetPasswordWithOtp({
    email,
    otp: otp ?? '',
    newPassword: newPassword ?? '',
    role,
    otpChallenge,
    credentialTokens,
  });
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.status(200).json(result);
}
