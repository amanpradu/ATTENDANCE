import type { IncomingMessage, ServerResponse } from 'node:http';
import { requestPasswordResetOtp } from '../../server/authService.js';

type ApiReq = IncomingMessage & {
  body?: { email?: string };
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
  const { email } = req.body ?? {};
  const result = await requestPasswordResetOtp(email);
  if (!result.ok) {
    res.status(result.error?.includes('wait') ? 429 : 400).json(result);
    return;
  }
  res.status(200).json(result);
}
