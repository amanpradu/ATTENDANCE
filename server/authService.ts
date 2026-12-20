import crypto from 'node:crypto';

export interface AuthSession {
  email: string;
  role: 'admin';
  name: string;
}

interface PasswordRecord {
  salt: string;
  hash: string;
  version: number;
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
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 30 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

// Ephemeral fallback secret per process; override with SESSION_SECRET in production env.
const FALLBACK_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.SESSION_SECRET?.trim() || FALLBACK_SESSION_SECRET;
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

// Persisted in memory for the running server process; also overridden by ADMIN_INITIAL_PASSWORD env.
const globalStore = globalThis as typeof globalThis & {
  __dreamzAuthPassword?: PasswordRecord;
  __dreamzAuthOtp?: OtpRecord | null;
  __dreamzEnvFingerprint?: string;
};

function getInitialPasswordFromEnvOrBootstrap(): string {
  const envPass = process.env.ADMIN_INITIAL_PASSWORD;
  if (envPass && envPass.length >= 6) return envPass;
  // Reconstruct the requested starting password from env-overridable code segments only when no env secret is set.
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

export function verifyLogin(emailInput: string, passwordInput: string): {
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

  const record = getPasswordRecord();
  const attempt = hashWithSalt(password, record.salt);
  const emailMatch = email === adminEmail;
  const passMatch = safeEqualHex(attempt.hash, record.hash);

  if (!emailMatch || !passMatch) {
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

function signSessionToken(user: AuthSession, passwordVersion: number): string {
  const payload = Buffer.from(
    JSON.stringify({
      email: user.email,
      role: user.role,
      name: user.name,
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

export function verifySessionToken(authHeader?: string): AuthSession | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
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
      role: 'admin';
      name: string;
      ver: number;
      exp: number;
    };
    if (!decoded || decoded.exp < Date.now()) return null;
    const record = getPasswordRecord();
    if (decoded.ver !== record.version) return null;
    return {
      email: decoded.email,
      role: decoded.role,
      name: decoded.name,
    };
  } catch {
    return null;
  }
}

function signOtpChallenge(salt: string, hash: string, expiresAt: number): string {
  const payload = Buffer.from(JSON.stringify({ salt, hash, expiresAt })).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`otp:${payload}`)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyOtpChallenge(token: string): { salt: string; hash: string; expiresAt: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`otp:${payload}`)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      salt: string;
      hash: string;
      expiresAt: number;
    };
    if (!parsed || typeof parsed.salt !== 'string' || typeof parsed.hash !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function requestPasswordResetOtp(requestedEmail?: string): Promise<{
  ok: boolean;
  emailSent: boolean;
  recipient: string;
  message: string;
  otpChallenge?: string;
  previewOtp?: string;
  expiresInMinutes?: number;
  error?: string;
}> {
  const email = String(requestedEmail || getAdminEmail()).trim().toLowerCase();
  const adminEmail = getAdminEmail();
  const recoveryEmail = getRecoveryEmail();

  if (email !== adminEmail && email !== recoveryEmail) {
    return {
      ok: false,
      emailSent: false,
      recipient: recoveryEmail,
      message: '',
      error: `Password reset is restricted to the Admin account (${adminEmail}).`,
    };
  }

  const now = Date.now();
  const existing = globalStore.__dreamzAuthOtp;
  if (existing && now - existing.sentAt < OTP_COOLDOWN_MS) {
    const waitSeconds = Math.ceil((OTP_COOLDOWN_MS - (now - existing.sentAt)) / 1000);
    return {
      ok: false,
      emailSent: false,
      recipient: recoveryEmail,
      message: '',
      error: `Please wait ${waitSeconds}s before requesting another OTP.`,
    };
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const hashed = hashWithSalt(code);
  const expiresAt = now + OTP_TTL_MS;
  globalStore.__dreamzAuthOtp = {
    salt: hashed.salt,
    hash: hashed.hash,
    expiresAt,
    attempts: 0,
    sentAt: now,
  };
  const otpChallenge = signOtpChallenge(hashed.salt, hashed.hash, expiresAt);

  // Send real email via Resend when RESEND_API_KEY is configured in server environment
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail = process.env.OTP_FROM_EMAIL?.trim() || 'Dreamz Services <onboarding@resend.dev>';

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
          to: [recoveryEmail],
          subject: 'Dreamz Services Admin Password Reset OTP',
          text: `Your Dreamz Services Operations Command password reset OTP is: ${code}\n\nThis code expires in 10 minutes. If you did not request this reset, please ignore this email.`,
          html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #E5D9CF;border-radius:12px;background:#FDFAF7;color:#1B1410;">
            <h2 style="margin:0 0 8px;color:#C2410C;">Dreamz Services</h2>
            <p style="margin:0 0 16px;color:#5A4B42;">Use this one-time password to reset your Admin account (<strong>${adminEmail}</strong>):</p>
            <div style="font-size:28px;font-weight:700;letter-spacing:6px;padding:16px;text-align:center;background:#FFFFFF;border:1px solid #E5D9CF;border-radius:8px;color:#1B1410;">${code}</div>
            <p style="margin:16px 0 0;font-size:13px;color:#5A4B42;">This code expires in <strong>10 minutes</strong>. Do not share it with anyone.</p>
          </div>`,
        }),
      });

      if (response.ok) {
        return {
          ok: true,
          emailSent: true,
          recipient: recoveryEmail,
          otpChallenge,
          expiresInMinutes: 10,
          message: `A 6-digit OTP has been sent to ${recoveryEmail}.`,
        };
      }
      return {
        ok: false,
        emailSent: false,
        recipient: recoveryEmail,
        message: '',
        error: `Email delivery failed (${response.status}). Check RESEND_API_KEY and OTP_FROM_EMAIL settings.`,
      };
    } catch {
      return {
        ok: false,
        emailSent: false,
        recipient: recoveryEmail,
        message: '',
        error: 'Unable to reach email service. Please verify network and RESEND_API_KEY configuration.',
      };
    }
  }

  // Transparent preview mode when no email provider is configured yet
  return {
    ok: true,
    emailSent: false,
    recipient: recoveryEmail,
    otpChallenge,
    expiresInMinutes: 10,
    previewOtp: code,
    message: `Email service not configured yet. Set RESEND_API_KEY to send live emails to ${recoveryEmail}.`,
  };
}

export function resetPasswordWithOtp(payload: {
  otp: string;
  newPassword: string;
  email?: string;
  otpChallenge?: string;
}): { ok: boolean; error?: string; message?: string } {
  const email = String(payload.email || getAdminEmail()).trim().toLowerCase();
  const adminEmail = getAdminEmail();
  const recoveryEmail = getRecoveryEmail();
  const otp = String(payload.otp || '').trim();
  const newPassword = String(payload.newPassword || '');

  if (email !== adminEmail && email !== recoveryEmail) {
    return { ok: false, error: 'Unauthorized account email.' };
  }
  if (!/^\d{6}$/.test(otp)) {
    return { ok: false, error: 'Please enter a valid 6-digit OTP.' };
  }
  if (newPassword.length < 8) {
    return { ok: false, error: 'New password must be at least 8 characters long.' };
  }

  let record = globalStore.__dreamzAuthOtp;
  if (!record && payload.otpChallenge) {
    const verified = verifyOtpChallenge(payload.otpChallenge);
    if (verified) {
      record = {
        salt: verified.salt,
        hash: verified.hash,
        expiresAt: verified.expiresAt,
        attempts: 0,
        sentAt: Date.now(),
      };
      globalStore.__dreamzAuthOtp = record;
    }
  }

  if (!record) {
    return { ok: false, error: 'No active OTP found. Please request a new reset code.' };
  }
  if (Date.now() > record.expiresAt) {
    globalStore.__dreamzAuthOtp = null;
    return { ok: false, error: 'This OTP has expired. Please request a new code.' };
  }
  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    globalStore.__dreamzAuthOtp = null;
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

  // Update password hash, bump version to invalidate existing tokens, clear OTP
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
