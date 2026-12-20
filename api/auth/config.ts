import type { IncomingMessage, ServerResponse } from 'node:http';
import { getAdminEmail, getRecoveryEmail } from '../../server/authService.js';

type ApiRes = ServerResponse & {
  status: (code: number) => ApiRes;
  json: (body: unknown) => void;
};

export default function handler(_req: IncomingMessage, res: ApiRes) {
  res.status(200).json({
    adminEmail: getAdminEmail(),
    recoveryEmail: getRecoveryEmail(),
    emailProviderConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
  });
}
