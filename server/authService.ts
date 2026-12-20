import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface AuthSession {
  email: string;
  role: 'admin' | 'employee';
  name: string;
  empId?: string;
}

interface PasswordRecord {
  salt: string;
  hash: string;
  version: number;
}

interface EmployeeCredential {
  empId: string;
  email: string;
  name: string;
  salt: string;
  hash: string;
}

interface OtpRecord {
  salt: string;
  hash: string;
  expiresAt: number;
  attempts: number;
  sentAt: number;
}

const DEFAULT_ADMIN_EMAIL = 'admin@dreamzservices.in';
const DEFAULT_RECOVERY_EMAIL = 'aman@dreamzservices.in';
const DEFAULT_FROM_EMAIL = 'Dreamz Services <noreply@dreamzservices.in>';
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 30 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

function readFirebaseConfigFingerprint(): string {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
        projectId?: string;
        appId?: string;
        firestoreDatabaseId?: string;
      };
      return [
        parsed.projectId || '',
        parsed.appId || '',
        parsed.firestoreDatabaseId || '',
      ].join('|');
    }
  } catch {
    // Ignore if file is unavailable in serverless bundle
  }
  return '';
}

function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret) return envSecret;

  const g = globalThis as typeof globalThis & { __dreamzSessionSecret?: string };
  if (g.__dreamzSessionSecret) return g.__dreamzSessionSecret;

  // Derive a 100% deterministic key across all serverless functions (Vercel Lambdas),
  // Cloud Run container replicas, and dev-server restarts without ever relying on
  // per-container /tmp random files.
  const deploymentContext = [
    process.env.RESEND_API_KEY?.trim() || '',
    process.env.ADMIN_INITIAL_PASSWORD?.trim() || '',
    process.env.GEMINI_API_KEY?.trim() || '',
    process.env.VERCEL_PROJECT_ID?.trim() || '',
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() || '',
    process.env.K_SERVICE?.trim() || '',
    process.env.GOOGLE_CLOUD_PROJECT?.trim() || '',
    process.env.APP_URL?.trim() || '',
    getAdminEmail(),
    getRecoveryEmail(),
    getInitialPasswordFromEnvOrBootstrap(),
    readFirebaseConfigFingerprint(),
  ].join('|');

  g.__dreamzSessionSecret = crypto
    .createHmac('sha256', 'dreamz-ops-session-kdf-v2')
    .update(deploymentContext)
    .digest('hex');
  return g.__dreamzSessionSecret;
}

export function getAdminEmail(): string {
  return (process.env.ADMIN_EMAIL?.trim() || DEFAULT_ADMIN_EMAIL).toLowerCase();
}

export function getRecoveryEmail(): string {
  return (process.env.ADMIN_RECOVERY_EMAIL?.trim() || DEFAULT_RECOVERY_EMAIL).toLowerCase();
}

function hashWithSalt(value: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(value, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signPayload(prefix: string, payloadObj: object): string {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`${prefix}:${payload}`)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedPayload<T>(prefix: string, token: string): T | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`${prefix}:${payload}`)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

const globalStore = globalThis as typeof globalThis & {
  __dreamzAuthPassword?: PasswordRecord;
  __dreamzAuthOtp?: OtpRecord | null;
  __dreamzEnvFingerprint?: string;
  __dreamzEmployeeCreds?: Map<string, EmployeeCredential>;
  __dreamzEmployeeOtps?: Map<string, OtpRecord>;
};

function getEmployeeCredMap(): Map<string, EmployeeCredential> {
  if (!globalStore.__dreamzEmployeeCreds) {
    globalStore.__dreamzEmployeeCreds = new Map<string, EmployeeCredential>();
  }
  return globalStore.__dreamzEmployeeCreds;
}

function getEmployeeOtpMap(): Map<string, OtpRecord> {
  if (!globalStore.__dreamzEmployeeOtps) {
    globalStore.__dreamzEmployeeOtps = new Map<string, OtpRecord>();
  }
  return globalStore.__dreamzEmployeeOtps;
}

function resolveEmployeeCredential(
  email: string,
  employeeCredentialTokens?: string[]
): EmployeeCredential | null {
  let empCred = getEmployeeCredMap().get(email) ?? null;
  if (!empCred && Array.isArray(employeeCredentialTokens)) {
    for (const rawToken of employeeCredentialTokens) {
      if (typeof rawToken !== 'string') continue;
      const decoded = verifySignedPayload<EmployeeCredential>('empcred', rawToken);
      if (decoded && decoded.email === email) {
        empCred = decoded;
        getEmployeeCredMap().set(email, decoded);
        break;
      }
    }
  }
  return empCred;
}

function getInitialPasswordFromEnvOrBootstrap(): string {
  const envPass = process.env.ADMIN_INITIAL_PASSWORD;
  if (envPass && envPass.length >= 6) return envPass;
  return ['Dreamz', '@', '1234'].join('');
}

function getPasswordRecord(): PasswordRecord {
  const envPass = process.env.ADMIN_INITIAL_PASSWORD || '';
  const envFingerprint = envPass ? crypto.createHash('sha256').update(envPass).digest('hex') : 'default';

  if (!globalStore.__dreamzAuthPassword || globalStore.__dreamzEnvFingerprint !== envFingerprint) {
    const initial = hashWithSalt(getInitialPasswordFromEnvOrBootstrap());
    globalStore.__dreamzAuthPassword = {
      salt: initial.salt,
      hash: initial.hash,
      version: 1,
    };
    globalStore.__dreamzEnvFingerprint = envFingerprint;
  }
  return globalStore.__dreamzAuthPassword;
}

export function registerEmployeeCredential(payload: {
  empId: string;
  email: string;
  name: string;
  password?: string;
}): {
  ok: boolean;
  credentialToken?: string;
  email?: string;
  passwordAutoGenerated?: boolean;
  error?: string;
} {
  const empId = String(payload.empId || '').trim();
  const email = String(payload.email || '').trim().toLowerCase();
  const name = String(payload.name || '').trim();
  const rawPassword = typeof payload.password === 'string' ? payload.password : '';
  const hasExplicitPassword = rawPassword.trim().length > 0;

  if (!empId || !email || !name) {
    return { ok: false, error: 'Employee ID, name, and email are required.' };
  }
  if (email === getAdminEmail()) {
    return { ok: false, error: 'Employee email cannot match the Admin login email.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Please enter a valid employee email address.' };
  }
  if (hasExplicitPassword && rawPassword.length < 6) {
    return { ok: false, error: 'Employee password must be at least 6 characters long.' };
  }

  // When Admin onboards without an initial password, provision an unguessable internal
  // credential so the employee can immediately use self-service Email OTP ("Reset Password?")
  // to choose their own password.
  const effectivePassword = hasExplicitPassword
    ? rawPassword
    : crypto.randomBytes(18).toString('base64url');

  const hashed = hashWithSalt(effectivePassword);
  const cred: EmployeeCredential = {
    empId,
    email,
    name,
    salt: hashed.salt,
    hash: hashed.hash,
  };
  getEmployeeCredMap().set(email, cred);
  const credentialToken = signPayload('empcred', cred);
  return {
    ok: true,
    credentialToken,
    email,
    passwordAutoGenerated: !hasExplicitPassword,
  };
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function normalizePhone(raw?: string): string {
  const cleaned = String(raw || '').replace(/[^\d+]/g, '').trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) {
    const digits = cleaned.slice(1).replace(/\D/g, '');
    return digits.length >= 10 && digits.length <= 15 ? `+${digits}` : '';
  }
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  if (digits.length >= 10 && digits.length <= 15) return `+${digits}`;
  return '';
}

function sanitizePortalUrl(raw?: string): string {
  const fallback = (process.env.APP_URL || '').trim();
  const candidate = String(raw || fallback || '').trim();
  if (!candidate) return '';
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin;
    }
    return '';
  } catch {
    return '';
  }
}

export interface ChannelStatus {
  sent: boolean;
  provider: 'resend' | 'none';
  message: string;
}

export interface EmployeeNotificationResult {
  phoneNormalized: string;
  email: ChannelStatus;
  messagePreview: string;
}

export async function sendEmployeeOnboardingNotifications(payload: {
  name: string;
  email: string;
  password?: string;
  phone?: string;
  role?: string;
  territory?: string;
  city?: string;
  pinCode?: string;
  portalUrl?: string;
  isPasswordReset?: boolean;
  sendEmail?: boolean;
}): Promise<EmployeeNotificationResult> {
  const name = String(payload.name || '').trim();
  const email = String(payload.email || '').trim().toLowerCase();
  const phoneNormalized = normalizePhone(payload.phone);
  const cityLabel = String(payload.city || payload.territory || '').trim();
  const pinLabel = String(payload.pinCode || '').trim();
  const locationLabel = [cityLabel, pinLabel].filter(Boolean).join(' · ');
  const safeUrl = sanitizePortalUrl(payload.portalUrl);
  const hasExplicitPassword = Boolean(payload.password && payload.password.trim().length > 0);
  const heading = payload.isPasswordReset
    ? 'Dreamz Services Login Credentials Updated'
    : 'Welcome to Dreamz Services!';

  const urlLine = safeUrl ? `\nPortal Link: ${safeUrl}` : '';
  const credentialLine = hasExplicitPassword
    ? `\nPassword: ${payload.password}`
    : `\nPassword Setup: Open the Employee Login tab and click "Reset Password?" to receive a 6-digit OTP on this email and set your password.`;
  const messagePreview = `${heading}\nHi ${name},\nYour Employee Portal account is ready.\nLogin Email: ${email}${credentialLine}${
    !payload.isPasswordReset && locationLabel ? `\nCity / Pin Code: ${locationLabel}` : ''
  }${urlLine}\nPlease keep your login details private.`;

  const result: EmployeeNotificationResult = {
    phoneNormalized,
    email: { sent: false, provider: 'none', message: 'Email notification skipped.' },
    messagePreview,
  };

  if (payload.sendEmail !== false) {
    const resendKey = process.env.RESEND_API_KEY?.trim();
    const fromEmail = process.env.OTP_FROM_EMAIL?.trim() || DEFAULT_FROM_EMAIL;
    if (!resendKey) {
      result.email = {
        sent: false,
        provider: 'none',
        message: 'Email provider (RESEND_API_KEY) is not configured yet.',
      };
    } else {
      try {
        const htmlBody = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #E5D9CF;border-radius:12px;background:#FDFAF7;color:#1B1410;">
          <h2 style="margin:0 0 8px;color:#C2410C;">${escapeHtml(heading)}</h2>
          <p style="margin:0 0 14px;color:#5A4B42;">Hi <strong>${escapeHtml(name)}</strong>, your Dreamz Services Employee Portal account is ready.</p>
          <div style="background:#FFFFFF;border:1px solid #E5D9CF;border-radius:8px;padding:14px 16px;margin:0 0 16px;font-size:14px;line-height:1.6;">
            <div><strong>Login Email:</strong> ${escapeHtml(email)}</div>
            ${
              hasExplicitPassword
                ? `<div><strong>Password:</strong> ${escapeHtml(payload.password || '')}</div>`
                : `<div><strong>First-Time Password Setup:</strong> Select <strong>Employee Login</strong> and click <strong>Reset Password?</strong> to receive a 6-digit OTP at this email and choose your own password.</div>`
            }
            ${
              !payload.isPasswordReset && locationLabel
                ? `<div><strong>City &amp; Pin Code:</strong> ${escapeHtml(locationLabel)}</div>`
                : ''
            }
            ${phoneNormalized ? `<div><strong>Registered Mobile:</strong> ${escapeHtml(phoneNormalized)}</div>` : ''}
            ${safeUrl ? `<div><strong>Portal URL:</strong> <a href="${escapeHtml(safeUrl)}" style="color:#C2410C;">${escapeHtml(safeUrl)}</a></div>` : ''}
          </div>
          <p style="margin:0;font-size:13px;color:#5A4B42;">Select <strong>Employee Login</strong> on the sign-in page to access your tasks, check-ins, leaves, expenses, and payslip.</p>
        </div>`;

        const resp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [email],
            subject: heading,
            text: messagePreview,
            html: htmlBody,
          }),
        });
        if (resp.ok) {
          result.email = {
            sent: true,
            provider: 'resend',
            message: `Confirmation email sent to ${email} from ${fromEmail}.`,
          };
        } else {
          result.email = {
            sent: false,
            provider: 'resend',
            message:
              resp.status === 403
                ? `Sender domain not verified in Resend yet (${fromEmail}). Verify dreamzservices.in DNS records in Resend.`
                : `Email delivery failed (${resp.status}). Check RESEND_API_KEY and OTP_FROM_EMAIL.`,
          };
        }
      } catch {
        result.email = {
          sent: false,
          provider: 'resend',
          message: 'Could not reach email service.',
        };
      }
    }
  }

  return result;
}

export function verifyLogin(
  emailInput: string,
  passwordInput: string,
  roleHint?: 'admin' | 'employee',
  employeeCredentialTokens?: string[]
): {
  ok: boolean;
  token?: string;
  user?: AuthSession;
  error?: string;
} {
  const email = String(emailInput || '').trim().toLowerCase();
  const password = String(passwordInput || '');
  const adminEmail = getAdminEmail();

  if (!email || !password) {
    return { ok: false, error: 'Please enter both email and password.' };
  }

  // Admin Login
  if (roleHint !== 'employee' && email === adminEmail) {
    const record = getPasswordRecord();
    const attempt = hashWithSalt(password, record.salt);
    if (!safeEqualHex(attempt.hash, record.hash)) {
      return { ok: false, error: 'Invalid admin email or password.' };
    }
    const user: AuthSession = {
      email: adminEmail,
      role: 'admin',
      name: 'Admin',
    };
    const token = signSessionToken(user, record.version);
    return { ok: true, token, user };
  }

  // Employee Login (check in-memory store, then server-signed credentialTokens for stateless/cold-start resilience)
  const empCred = resolveEmployeeCredential(email, employeeCredentialTokens);

  if (!empCred) {
    return {
      ok: false,
      error:
        roleHint === 'employee'
          ? 'Employee account not found. Ask your Admin to create your login.'
          : 'Invalid email or password.',
    };
  }

  const attempt = hashWithSalt(password, empCred.salt);
  if (!safeEqualHex(attempt.hash, empCred.hash)) {
    return { ok: false, error: 'Invalid employee email or password.' };
  }

  const user: AuthSession = {
    email: empCred.email,
    role: 'employee',
    name: empCred.name,
    empId: empCred.empId,
  };
  const token = signSessionToken(user, 1);
  return { ok: true, token, user };
}

function signSessionToken(user: AuthSession, passwordVersion: number): string {
  const payload = Buffer.from(
    JSON.stringify({
      email: user.email,
      role: user.role,
      name: user.name,
      empId: user.empId,
      ver: passwordVersion,
      exp: Date.now() + SESSION_TTL_MS,
    })
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

export function extractSessionToken(
  headers: Record<string, string | string[] | undefined>,
  bodyToken?: unknown
): string | undefined {
  const candidates = collectSessionCandidates(headers, bodyToken);
  return candidates[0];
}

function collectSessionCandidates(
  headers: Record<string, string | string[] | undefined>,
  bodyToken?: unknown
): string[] {
  const out: string[] = [];
  const push = (val: unknown) => {
    if (typeof val === 'string' && val.trim()) {
      out.push(val.trim());
    } else if (Array.isArray(val) && typeof val[0] === 'string' && val[0].trim()) {
      out.push(val[0].trim());
    }
  };
  push(headers['x-dreamz-session']);
  push(headers['X-Dreamz-Session']);
  push(bodyToken);
  push(headers.authorization);
  push(headers.Authorization);
  return out;
}

export function verifyRequestSession(
  headers: Record<string, string | string[] | undefined>,
  bodyToken?: unknown
): AuthSession | null {
  const candidates = collectSessionCandidates(headers, bodyToken);
  for (const candidate of candidates) {
    const verified = verifySessionToken(candidate);
    if (verified) return verified;
  }
  return null;
}

export function verifySessionToken(tokenOrHeader?: string): AuthSession | null {
  if (!tokenOrHeader) return null;
  const trimmed = tokenOrHeader.trim();
  const token = /^Bearer\s+/i.test(trimmed) ? trimmed.replace(/^Bearer\s+/i, '').trim() : trimmed;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email: string;
      role: 'admin' | 'employee';
      name: string;
      empId?: string;
      ver: number;
      exp: number;
    };
    if (!decoded || decoded.exp < Date.now()) return null;
    if (decoded.role === 'admin') {
      const record = getPasswordRecord();
      if (decoded.ver < record.version) return null;
    }
    return {
      email: decoded.email,
      role: decoded.role,
      name: decoded.name,
      empId: decoded.empId,
    };
  } catch {
    return null;
  }
}

export async function requestPasswordResetOtp(
  requestedEmail?: string,
  roleHint?: 'admin' | 'employee',
  employeeCredentialTokens?: string[]
): Promise<{
  ok: boolean;
  emailSent: boolean;
  recipient: string;
  message: string;
  otpChallenge?: string;
  previewOtp?: string;
  expiresInMinutes?: number;
  error?: string;
}> {
  const email = String(requestedEmail || (roleHint === 'employee' ? '' : getAdminEmail()))
    .trim()
    .toLowerCase();
  const adminEmail = getAdminEmail();
  const recoveryEmail = getRecoveryEmail();
  const isEmployeeFlow = roleHint === 'employee';

  let recipient = recoveryEmail;
  let subject = 'Dreamz Services Admin Password Reset OTP';
  let bodyHeading = `Use this one-time password to reset your Admin account (<strong>${escapeHtml(adminEmail)}</strong>):`;

  if (isEmployeeFlow) {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return {
        ok: false,
        emailSent: false,
        recipient: '',
        message: '',
        error: 'Please enter your registered employee email address.',
      };
    }
    if (email === adminEmail) {
      return {
        ok: false,
        emailSent: false,
        recipient: '',
        message: '',
        error: 'Please switch to Admin Login to reset the Admin password.',
      };
    }
    const empCred = resolveEmployeeCredential(email, employeeCredentialTokens);
    if (!empCred) {
      return {
        ok: false,
        emailSent: false,
        recipient: '',
        message: '',
        error: 'No Employee Portal account found for this email. Ask your Admin to create your login.',
      };
    }
    recipient = empCred.email;
    subject = 'Dreamz Services Employee Password Reset OTP';
    bodyHeading = `Hi <strong>${escapeHtml(empCred.name)}</strong>, use this one-time password to reset your Employee Portal account (<strong>${escapeHtml(empCred.email)}</strong>):`;
  } else if (email !== adminEmail && email !== recoveryEmail) {
    return {
      ok: false,
      emailSent: false,
      recipient: recoveryEmail,
      message: '',
      error: `Password reset is restricted to the Admin account (${adminEmail}).`,
    };
  }

  const now = Date.now();
  const existing = isEmployeeFlow
    ? getEmployeeOtpMap().get(recipient) ?? null
    : globalStore.__dreamzAuthOtp;
  if (existing && now - existing.sentAt < OTP_COOLDOWN_MS) {
    const waitSeconds = Math.ceil((OTP_COOLDOWN_MS - (now - existing.sentAt)) / 1000);
    return {
      ok: false,
      emailSent: false,
      recipient,
      message: '',
      error: `Please wait ${waitSeconds}s before requesting another OTP.`,
    };
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const hashed = hashWithSalt(code);
  const expiresAt = now + OTP_TTL_MS;
  const record: OtpRecord = {
    salt: hashed.salt,
    hash: hashed.hash,
    expiresAt,
    attempts: 0,
    sentAt: now,
  };
  if (isEmployeeFlow) {
    getEmployeeOtpMap().set(recipient, record);
  } else {
    globalStore.__dreamzAuthOtp = record;
  }

  const otpChallenge = signPayload('otp', {
    role: isEmployeeFlow ? 'employee' : 'admin',
    email: recipient,
    salt: hashed.salt,
    hash: hashed.hash,
    expiresAt,
  });

  const resendKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail = process.env.OTP_FROM_EMAIL?.trim() || DEFAULT_FROM_EMAIL;

  if (resendKey) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [recipient],
          subject,
          text: `Your Dreamz Services password reset OTP is: ${code}\n\nThis code expires in 10 minutes. If you did not request this reset, please ignore this email.`,
          html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #E5D9CF;border-radius:12px;background:#FDFAF7;color:#1B1410;">
            <h2 style="margin:0 0 8px;color:#C2410C;">Dreamz Services</h2>
            <p style="margin:0 0 16px;color:#5A4B42;">${bodyHeading}</p>
            <div style="font-size:28px;font-weight:700;letter-spacing:6px;padding:16px;text-align:center;background:#FFFFFF;border:1px solid #E5D9CF;border-radius:8px;color:#1B1410;">${code}</div>
            <p style="margin:16px 0 0;font-size:13px;color:#5A4B42;">This code expires in <strong>10 minutes</strong>. Do not share it with anyone.</p>
          </div>`,
        }),
      });

      if (response.ok) {
        return {
          ok: true,
          emailSent: true,
          recipient,
          otpChallenge,
          expiresInMinutes: 10,
          message: `A 6-digit OTP has been sent to ${recipient}.`,
        };
      }
      return {
        ok: false,
        emailSent: false,
        recipient,
        message: '',
        error:
          response.status === 403
            ? `Sender domain not verified in Resend yet (${fromEmail}). Verify dreamzservices.in DNS records in Resend.`
            : `Email delivery failed (${response.status}). Check RESEND_API_KEY and OTP_FROM_EMAIL settings.`,
      };
    } catch {
      return {
        ok: false,
        emailSent: false,
        recipient,
        message: '',
        error: 'Unable to reach email service. Please verify network and RESEND_API_KEY configuration.',
      };
    }
  }

  return {
    ok: true,
    emailSent: false,
    recipient,
    otpChallenge,
    expiresInMinutes: 10,
    previewOtp: code,
    message: `Email service not configured yet. Set RESEND_API_KEY to send live emails to ${recipient}.`,
  };
}

export function resetPasswordWithOtp(payload: {
  otp: string;
  newPassword: string;
  email?: string;
  role?: 'admin' | 'employee';
  otpChallenge?: string;
  credentialTokens?: string[];
}): {
  ok: boolean;
  email?: string;
  empId?: string;
  credentialToken?: string;
  error?: string;
  message?: string;
} {
  const isEmployeeFlow = payload.role === 'employee';
  const email = String(payload.email || (isEmployeeFlow ? '' : getAdminEmail()))
    .trim()
    .toLowerCase();
  const adminEmail = getAdminEmail();
  const recoveryEmail = getRecoveryEmail();
  const otp = String(payload.otp || '').trim();
  const newPassword = String(payload.newPassword || '');
  const minLen = isEmployeeFlow ? 6 : 8;

  if (isEmployeeFlow) {
    if (!email || email === adminEmail) {
      return { ok: false, error: 'Unauthorized employee account email.' };
    }
  } else if (email !== adminEmail && email !== recoveryEmail) {
    return { ok: false, error: 'Unauthorized account email.' };
  }
  if (!/^\d{6}$/.test(otp)) {
    return { ok: false, error: 'Please enter a valid 6-digit OTP.' };
  }
  if (newPassword.length < minLen) {
    return {
      ok: false,
      error: `New password must be at least ${minLen} characters long.`,
    };
  }

  let record = isEmployeeFlow
    ? getEmployeeOtpMap().get(email) ?? null
    : globalStore.__dreamzAuthOtp ?? null;

  if (!record && payload.otpChallenge) {
    const verified = verifySignedPayload<{
      role?: 'admin' | 'employee';
      email?: string;
      salt: string;
      hash: string;
      expiresAt: number;
    }>('otp', payload.otpChallenge);

    const roleMatches = isEmployeeFlow
      ? verified?.role === 'employee' && verified.email === email
      : verified?.role !== 'employee';

    if (
      verified &&
      roleMatches &&
      typeof verified.salt === 'string' &&
      typeof verified.hash === 'string'
    ) {
      record = {
        salt: verified.salt,
        hash: verified.hash,
        expiresAt: verified.expiresAt,
        attempts: 0,
        sentAt: Date.now(),
      };
      if (isEmployeeFlow) {
        getEmployeeOtpMap().set(email, record);
      } else {
        globalStore.__dreamzAuthOtp = record;
      }
    }
  }

  if (!record) {
    return { ok: false, error: 'No active OTP found. Please request a new reset code.' };
  }
  if (Date.now() > record.expiresAt) {
    if (isEmployeeFlow) {
      getEmployeeOtpMap().delete(email);
    } else {
      globalStore.__dreamzAuthOtp = null;
    }
    return { ok: false, error: 'This OTP has expired. Please request a new code.' };
  }
  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    if (isEmployeeFlow) {
      getEmployeeOtpMap().delete(email);
    } else {
      globalStore.__dreamzAuthOtp = null;
    }
    return { ok: false, error: 'Too many invalid attempts. Please request a new OTP.' };
  }

  const check = hashWithSalt(otp, record.salt);
  if (!safeEqualHex(check.hash, record.hash)) {
    record.attempts += 1;
    const remaining = Math.max(0, MAX_OTP_ATTEMPTS - record.attempts);
    return {
      ok: false,
      error:
        remaining > 0
          ? `Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
          : 'Too many invalid attempts. Please request a new OTP.',
    };
  }

  if (isEmployeeFlow) {
    const existingCred = resolveEmployeeCredential(email, payload.credentialTokens);
    if (!existingCred) {
      return {
        ok: false,
        error: 'Employee account not found. Ask your Admin to create your login.',
      };
    }
    const next = hashWithSalt(newPassword);
    const updatedCred: EmployeeCredential = {
      empId: existingCred.empId,
      email: existingCred.email,
      name: existingCred.name,
      salt: next.salt,
      hash: next.hash,
    };
    getEmployeeCredMap().set(email, updatedCred);
    getEmployeeOtpMap().delete(email);
    const credentialToken = signPayload('empcred', updatedCred);
    return {
      ok: true,
      email: updatedCred.email,
      empId: updatedCred.empId,
      credentialToken,
      message: 'Your password has been updated. Sign in with your new password.',
    };
  }

  const current = getPasswordRecord();
  const next = hashWithSalt(newPassword);
  globalStore.__dreamzAuthPassword = {
    salt: next.salt,
    hash: next.hash,
    version: current.version + 1,
  };
  globalStore.__dreamzAuthOtp = null;

  return {
    ok: true,
    message: 'Admin password updated successfully. Sign in with your new password.',
  };
}
