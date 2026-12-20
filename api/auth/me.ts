import type { IncomingMessage, ServerResponse } from 'node:http';
import { verifyRequestSession } from '../../server/authService.js';

type ApiRes = ServerResponse & {
  status: (code: number) => ApiRes;
  json: (body: unknown) => void;
};

export default function handler(req: IncomingMessage, res: ApiRes) {
  const session = verifyRequestSession(req.headers);
  if (!session) {
    res.status(401).json({ ok: false, error: 'Unauthorized' });
    return;
  }
  res.status(200).json({ ok: true, user: session });
}
