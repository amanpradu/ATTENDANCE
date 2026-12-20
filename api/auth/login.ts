import type { IncomingMessage, ServerResponse } from 'node:http';
import { verifyLogin } from '../../server/authService.js';

type ApiReq = IncomingMessage & {
  body?: {
    email?: string;
    password?: string;
    role?: 'admin' | 'employee';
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
  const { email, password, role, credentialTokens } = req.body ?? {};
  const result = verifyLogin(email ?? '', password ?? '', role, credentialTokens);
  if (!result.ok) {
    res.status(401).json(result);
    return;
  }
  res.status(200).json(result);
}
