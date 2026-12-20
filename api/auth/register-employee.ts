import type { IncomingMessage, ServerResponse } from 'node:http';
import { registerEmployeeCredential, verifySessionToken } from '../../server/authService.js';

type ApiReq = IncomingMessage & {
  body?: { empId?: string; email?: string; name?: string; password?: string };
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
  const session = verifySessionToken(req.headers.authorization);
  if (!session || session.role !== 'admin') {
    res.status(403).json({ ok: false, error: 'Admin authorization required.' });
    return;
  }
  const { empId, email, name, password } = req.body ?? {};
  const result = registerEmployeeCredential({
    empId: empId ?? '',
    email: email ?? '',
    name: name ?? '',
    password: password ?? '',
  });
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.status(200).json(result);
}
