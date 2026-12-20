import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { BRAND_LOGO_URL } from '../data/seed';

export interface AuthUser {
  email: string;
  role: 'admin' | 'employee';
  name: string;
  empId?: string;
}

interface LoginViewProps {
  onAuthenticated: (token: string, user: AuthUser) => void;
  onEmployeePasswordReset?: (email: string, credentialToken: string, empId?: string) => void;
  employeeCredentialTokens?: string[];
  initialMode?: 'login' | 'request-otp';
  initialMessage?: string | null;
  cloudSyncEmail?: string | null;
  onConnectCloudSync?: () => void;
  onDisconnectCloudSync?: () => void;
}

type AuthMode = 'login' | 'request-otp' | 'verify-otp';

export function LoginView({
  onAuthenticated,
  onEmployeePasswordReset,
  employeeCredentialTokens = [],
  initialMode = 'login',
  initialMessage = null,
  cloudSyncEmail = null,
  onConnectCloudSync,
  onDisconnectCloudSync,
}: LoginViewProps) {
  const [roleTab, setRoleTab] = useState<'admin' | 'employee'>('admin');
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [logoFailed, setLogoFailed] = useState(false);

  const [adminEmailDefault, setAdminEmailDefault] = useState('admin@dreamzservices.in');
  const [email, setEmail] = useState('admin@dreamzservices.in');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [otpChallenge, setOtpChallenge] = useState<string | undefined>(undefined);
  const [recoveryEmail, setRecoveryEmail] = useState('aman@dreamzservices.in');
  const [otpRecipient, setOtpRecipient] = useState('');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(initialMessage);

  useEffect(() => {
    fetch('/api/auth/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.recoveryEmail) setRecoveryEmail(data.recoveryEmail);
        if (data?.adminEmail) {
          setAdminEmailDefault(data.adminEmail);
          setEmail((prev) => (prev === 'admin@dreamzservices.in' ? data.adminEmail : prev));
        }
      })
      .catch(() => {
        // Keep defaults if offline
      });
  }, []);

  const handleSwitchRole = (nextRole: 'admin' | 'employee') => {
    setRoleTab(nextRole);
    setMode('login');
    setError(null);
    setSuccessMsg(null);
    setPassword('');
    setEmail(nextRole === 'admin' ? adminEmailDefault : '');
  };

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          password,
          role: roleTab,
          credentialTokens: roleTab === 'employee' ? employeeCredentialTokens : undefined,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        token?: string;
        user?: AuthUser;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.token || !data.user) {
        setError(data.error || 'Unable to sign in. Please check your credentials.');
        return;
      }
      onAuthenticated(data.token, data.user);
    } catch {
      setError('Unable to reach authentication server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async (e?: FormEvent) => {
    e?.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          role: roleTab,
          credentialTokens: roleTab === 'employee' ? employeeCredentialTokens : undefined,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        emailSent?: boolean;
        recipient?: string;
        otpChallenge?: string;
        previewOtp?: string;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not send OTP. Please try again.');
        return;
      }
      if (roleTab === 'admin' && data.recipient) {
        setRecoveryEmail(data.recipient);
      }
      const nextRecipient =
        data.recipient || (roleTab === 'employee' ? email.trim().toLowerCase() : recoveryEmail);
      setOtpRecipient(nextRecipient);
      setOtpChallenge(data.otpChallenge);
      setEmailSent(Boolean(data.emailSent));
      setPreviewOtp(data.previewOtp || null);
      setCooldown(30);
      setMode('verify-otp');
      setSuccessMsg(data.message || `OTP generated for ${nextRecipient}.`);
    } catch {
      setError('Unable to reach authentication server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    const minLen = roleTab === 'employee' ? 6 : 8;
    if (newPassword.length < minLen) {
      setError(`New password must be at least ${minLen} characters long.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          otp: otp.trim(),
          newPassword,
          role: roleTab,
          otpChallenge,
          credentialTokens: roleTab === 'employee' ? employeeCredentialTokens : undefined,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        email?: string;
        empId?: string;
        credentialToken?: string;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Password reset failed.');
        return;
      }
      if (roleTab === 'employee' && data.credentialToken) {
        onEmployeePasswordReset?.(
          data.email || email.trim().toLowerCase(),
          data.credentialToken,
          data.empId
        );
      }
      setPassword('');
      setOtp('');
      setNewPassword('');
      setConfirmPassword('');
      setPreviewOtp(null);
      setOtpChallenge(undefined);
      setOtpRecipient('');
      setMode('login');
      setSuccessMsg(data.message || 'Password updated. Please sign in with your new password.');
    } catch {
      setError('Unable to reach authentication server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface flex flex-col lg:flex-row items-stretch">
      {/* Left Brand Panel */}
      <div className="lg:w-[46%] bg-light-surface-container-low border-b lg:border-b-0 lg:border-r border-light-outline-variant p-8 lg:p-14 flex flex-col justify-between gap-10">
        <div className="flex flex-col gap-3">
          {!logoFailed ? (
            <img
              src={BRAND_LOGO_URL}
              alt="Dreamz Services"
              referrerPolicy="no-referrer"
              onError={() => setLogoFailed(true)}
              className="h-9 w-auto object-contain object-left self-start"
            />
          ) : (
            <span className="font-headline text-headline-lg text-light-primary tracking-tight">
              Dreamz Services
            </span>
          )}
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Field Ops &amp; Payroll Command
          </span>
        </div>

        <div className="flex flex-col gap-6 max-w-md">
          <h1 className="font-display text-display-lg text-light-on-surface [text-wrap:balance]">
            One command workspace for Admin and Field Staff.
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant">
            {roleTab === 'admin'
              ? 'Sign in with your administrator credentials to onboard employees, monitor live GPS routes, review attendance and expense claims, book shipments, and run payroll.'
              : 'Sign in with your employee login to record check-ins, log odometer readings, manage your assigned tasks, apply for leave, submit expenses, and download your payslip.'}
          </p>

          {/* Subtle Branded Territory Graphic */}
          <div className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-4 overflow-hidden">
            <svg
              viewBox="0 0 380 120"
              className="w-full h-28 block"
              role="img"
              aria-label="Operations territory overview graphic"
            >
              <rect width="380" height="120" fill="#FAF4EF" />
              <path
                d="M0 30 H380 M0 70 H380 M0 100 H380 M65 0 V120 M165 0 V120 M280 0 V120"
                stroke="#E5D9CF"
                strokeWidth="1.2"
              />
              <path
                d="M18 106 Q 115 62 195 56 T 360 22"
                fill="none"
                stroke="#96286E"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="195" cy="56" r="28" fill="#96286E" fillOpacity="0.08" stroke="#96286E" strokeWidth="1.2" strokeDasharray="4 3" />
              <circle cx="195" cy="56" r="10" fill="#C2410C" fillOpacity="0.18" />
              <circle cx="195" cy="56" r="5" fill="#C2410C" stroke="#FFFFFF" strokeWidth="2" />
              <circle cx="96" cy="74" r="4" fill="#5A4B42" stroke="#FFFFFF" strokeWidth="1.5" />
              <circle cx="300" cy="36" r="4" fill="#5A4B42" stroke="#FFFFFF" strokeWidth="1.5" />
            </svg>
          </div>
        </div>

        <div className="flex items-center gap-2 font-label text-label-sm text-light-on-surface-variant">
          <ShieldCheck className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
          <span>
            {roleTab === 'admin'
              ? `Admin password reset OTP routed exclusively to ${recoveryEmail}`
              : 'Employee password reset OTP sent directly to your registered email'}
          </span>
        </div>
      </div>

      {/* Right Auth Card Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-7 sm:p-8 flex flex-col gap-6">
          {mode === 'login' && (
            <div
              role="tablist"
              aria-label="Sign in role"
              className="grid grid-cols-2 p-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant gap-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={roleTab === 'admin'}
                onClick={() => handleSwitchRole('admin')}
                className={`py-2 px-3 rounded-sm font-label text-label-md transition-colors ${
                  roleTab === 'admin'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Admin Login
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={roleTab === 'employee'}
                onClick={() => handleSwitchRole('employee')}
                className={`py-2 px-3 rounded-sm font-label text-label-md transition-colors ${
                  roleTab === 'employee'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Employee Login
              </button>
            </div>
          )}

          <div className="flex flex-col gap-1">
            {mode !== 'login' && (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setSuccessMsg(null);
                }}
                className="self-start inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface mb-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back to Sign In</span>
              </button>
            )}
            <span className="font-label text-label-sm text-light-secondary">
              {mode === 'login'
                ? roleTab === 'admin'
                  ? 'Administrator Sign In'
                  : 'Employee Self-Service Portal'
                : mode === 'request-otp'
                  ? 'Password Recovery'
                  : 'Verify OTP & Reset'}
            </span>
            <h2 className="font-headline text-headline-lg text-light-on-surface">
              {mode === 'login'
                ? roleTab === 'admin'
                  ? 'Operations Command'
                  : 'Employee Portal'
                : mode === 'request-otp'
                  ? roleTab === 'admin'
                    ? 'Reset Admin Password'
                    : 'Reset Employee Password'
                  : 'Enter 6-Digit OTP'}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {mode === 'login'
                ? roleTab === 'admin'
                  ? 'Enter your Admin ID and password to open the workspace.'
                  : 'Enter the email and password provided by your Admin to view your own records.'
                : mode === 'request-otp'
                  ? roleTab === 'admin'
                    ? `A one-time verification code will be sent to ${recoveryEmail}.`
                    : 'A one-time verification code will be sent directly to your registered employee email.'
                  : `Verify the 6-digit code sent to ${otpRecipient || (roleTab === 'admin' ? recoveryEmail : email)} and choose a new password.`}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-sm bg-light-error-container border border-light-error text-light-on-error-container flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 text-light-error shrink-0 mt-0.5" aria-hidden="true" />
              <span className="font-body text-body-md">{error}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className={`px-3.5 py-2.5 rounded-sm border flex items-start gap-2 ${
                previewOtp && !emailSent
                  ? 'bg-warning-container border-warning text-on-warning-container'
                  : 'bg-success-container border-success text-on-success-container'
              }`}
            >
              {previewOtp && !emailSent ? (
                <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div className="flex flex-col gap-1 min-w-0">
                <span className="font-body text-body-md">{successMsg}</span>
                {previewOtp && !emailSent && (
                  <span className="font-mono text-mono-md font-medium tabular-nums">
                    Preview OTP: {previewOtp}
                  </span>
                )}
              </div>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  {roleTab === 'admin' ? 'Admin ID (Email)' : 'Employee Email'}
                </span>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      roleTab === 'admin' ? 'admin@dreamzservices.in' : 'employee@dreamzservices.in'
                    }
                    className="w-full pl-9 pr-3 py-2.5 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-light-on-surface">Password</span>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('request-otp');
                      setError(null);
                      setSuccessMsg(null);
                    }}
                    className="font-label text-label-sm text-light-primary hover:underline"
                  >
                    Reset Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-9 pr-10 py-2.5 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-on-surface p-1"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>

              {roleTab === 'employee' && (
                <div className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant">
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Use the email and password provided by your Admin. Forgot your password? Click <strong>Reset Password?</strong> above to receive an OTP on your email.
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="mt-1 w-full py-2.5 px-5 rounded-full bg-light-primary text-light-on-primary border border-light-outline font-label text-label-lg hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                {loading
                  ? 'Signing in...'
                  : roleTab === 'admin'
                    ? 'Sign In as Admin'
                    : 'Sign In to Employee Portal'}
              </button>

              {onConnectCloudSync && (
                <div className="pt-3 border-t border-light-outline-variant flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    {cloudSyncEmail ? (
                      <Cloud className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
                    ) : (
                      <CloudOff className="w-4 h-4 text-light-on-surface-variant shrink-0" aria-hidden="true" />
                    )}
                    <span className="font-label text-label-sm text-light-on-surface-variant truncate">
                      {cloudSyncEmail
                        ? `Cloud Sync: ${cloudSyncEmail}`
                        : 'Optional: Enable live cloud sync'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={cloudSyncEmail ? onDisconnectCloudSync : onConnectCloudSync}
                    className="font-label text-label-sm text-light-primary hover:underline whitespace-nowrap shrink-0"
                  >
                    {cloudSyncEmail ? 'Disconnect' : 'Connect Google'}
                  </button>
                </div>
              )}
            </form>
          )}

          {mode === 'request-otp' && (
            <form onSubmit={handleRequestOtp} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  {roleTab === 'admin' ? 'Admin Account Email' : 'Employee Account Email'}
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    roleTab === 'admin' ? 'admin@dreamzservices.in' : 'employee@dreamzservices.in'
                  }
                  className="w-full px-3 py-2.5 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </label>

              <div className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex items-start gap-2.5">
                <KeyRound className="w-4 h-4 text-light-secondary shrink-0 mt-0.5" aria-hidden="true" />
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {roleTab === 'admin' ? (
                    <>
                      For security, the 6-digit password reset OTP is always routed to{' '}
                      <strong className="text-light-on-surface">{recoveryEmail}</strong>.
                    </>
                  ) : (
                    <>
                      A 6-digit password reset OTP will be sent from{' '}
                      <strong className="text-light-on-surface">noreply@dreamzservices.in</strong>{' '}
                      directly to your registered employee email.
                    </>
                  )}
                </p>
              </div>

              <button
                type="submit"
                disabled={loading || cooldown > 0}
                className="w-full py-2.5 px-5 rounded-full bg-light-primary text-light-on-primary border border-light-outline font-label text-label-lg hover:opacity-90 disabled:opacity-50"
              >
                {loading
                  ? 'Sending OTP...'
                  : cooldown > 0
                    ? `Resend in ${cooldown}s`
                    : 'Send Reset OTP'}
              </button>
            </form>
          )}

          {mode === 'verify-otp' && (
            <form onSubmit={handleResetPassword} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">6-Digit OTP</span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full px-3 py-2.5 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-mono text-headline-md tracking-[0.35em] text-center tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">New Password</span>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={roleTab === 'employee' ? 6 : 8}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={`Minimum ${roleTab === 'employee' ? 6 : 8} characters`}
                    className="w-full pl-3 pr-10 py-2.5 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-on-surface p-1"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Confirm New Password</span>
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  minLength={roleTab === 'employee' ? 6 : 8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full px-3 py-2.5 rounded-sm border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </label>

              <div className="flex items-center justify-between gap-2 text-label-sm font-label">
                <span className="text-light-on-surface-variant">Expires in 10 minutes</span>
                <button
                  type="button"
                  disabled={loading || cooldown > 0}
                  onClick={() => handleRequestOtp()}
                  className="text-light-primary hover:underline disabled:opacity-50"
                >
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-5 rounded-full bg-light-primary text-light-on-primary border border-light-outline font-label text-label-lg hover:opacity-90 disabled:opacity-50"
              >
                {loading ? 'Updating Password...' : 'Verify OTP & Update Password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
