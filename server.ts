import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getAdminEmail,
  getRecoveryEmail,
  registerEmployeeCredential,
  requestPasswordResetOtp,
  resetPasswordWithOtp,
  sendEmployeeOnboardingNotifications,
  verifyLogin,
  verifySessionToken,
} from './server/authService';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

app.use(express.json({ limit: '64kb' }));

app.get('/api/auth/config', (_req, res) => {
  res.json({
    adminEmail: getAdminEmail(),
    recoveryEmail: getRecoveryEmail(),
    emailProviderConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
  });
});

app.get('/api/auth/me', (req, res) => {
  const session = verifySessionToken(req.headers.authorization);
  if (!session) {
    res.status(401).json({ ok: false, error: 'Unauthorized' });
    return;
  }
  res.json({ ok: true, user: session });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password, role, credentialTokens } = req.body ?? {};
  const result = verifyLogin(email, password, role, credentialTokens);
  if (!result.ok) {
    res.status(401).json(result);
    return;
  }
  res.json(result);
});

app.post('/api/auth/register-employee', async (req, res) => {
  const authHeader =
    req.headers.authorization || (req.headers as Record<string, string | undefined>).Authorization;
  const session = verifySessionToken(authHeader);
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
    portalUrl,
    isPasswordReset,
    sendEmail,
  } = req.body ?? {};
  const result = registerEmployeeCredential({ empId, email, name, password });
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  const notifications = await sendEmployeeOnboardingNotifications({
    name,
    email,
    password,
    phone,
    role,
    territory,
    portalUrl,
    isPasswordReset: Boolean(isPasswordReset),
    sendEmail,
  });
  res.json({ ...result, phone: notifications.phoneNormalized || phone || '', notifications });
});

app.post('/api/auth/request-otp', async (req, res) => {
  const { email, role, credentialTokens } = req.body ?? {};
  const result = await requestPasswordResetOtp(email, role, credentialTokens);
  if (!result.ok) {
    res.status(result.error?.includes('wait') ? 429 : 400).json(result);
    return;
  }
  res.json(result);
});

app.post('/api/auth/reset-password', (req, res) => {
  const { email, otp, newPassword, role, otpChallenge, credentialTokens } = req.body ?? {};
  const result = resetPasswordWithOtp({
    email,
    otp,
    newPassword,
    role,
    otpChallenge,
    credentialTokens,
  });
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.json(result);
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get(/.*/, (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Dreamz Operations Command running on http://localhost:${PORT}`);
  });
}

startServer();
