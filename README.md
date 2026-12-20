# Dreamz Services — Operations Command

Fresh field operations, live GPS tracking, attendance, conveyance, expense approvals, shipment booking, and payroll command dashboard for India (INR / ₹) with separate **Admin Panel** and **Employee Self-Service Portal**.

## Features

- **Admin Panel**: Fresh command dashboard, separate **Employees** directory (add/remove, rates, logins, mobile numbers), sub-user permissions, shipment booking, check-in & odometer monitoring, live GPS alerts, leave & expense approvals, and payroll batch runs in INR (`₹`).
- **Employee Portal**: Separate login tab with self-service email OTP password reset where each employee sees only their own overview, territory pin, check-in & odometer logger, assigned tasks & shipments, leave applications, expense claims with receipt upload, and downloadable payslip CSV.
- **Admin Login & Password Reset**:
  - Default Admin ID: `admin@dreamzservices.in` (override with `ADMIN_EMAIL`)
  - Starting password: set via `ADMIN_INITIAL_PASSWORD`
  - Password reset 6-digit OTP routed exclusively to `aman@dreamzservices.in` (override with `ADMIN_RECOVERY_EMAIL`)
  - Logout button in both the top bar and sidebar (desktop & mobile)
- **Employee Onboarding Confirmations**: Captures mobile number (`+91` auto-formatting) and sends onboarding & OTP emails from `noreply@dreamzservices.in` via Resend.
- **Live Cloud Sync (Firebase Firestore)**: Click **Cloud Sync** (Google Sign-In) from the Login screen, Admin Panel, or Employee Portal to sync employees, attendance, leaves, expenses, shipments, GPS alerts, and payroll live across devices. Access is enforced by role- and email-scoped rules in `firestore.rules`.

## Environment Variables (`.env.example`)

Configure these in **Vercel → Project Settings → Environment Variables** (or AI Studio Secrets):

- `ADMIN_EMAIL` — Admin login ID (default: `admin@dreamzservices.in`)
- `ADMIN_RECOVERY_EMAIL` — Recipient for password reset OTP emails (default: `aman@dreamzservices.in`)
- `ADMIN_INITIAL_PASSWORD` — Initial admin password override
- `SESSION_SECRET` — Random secret string for signing session, OTP, and employee credential tokens (recommended on Vercel!)
- `RESEND_API_KEY` — Live email delivery via Resend (OTP resets + employee onboarding emails)
- `OTP_FROM_EMAIL` — Verified sender address for Resend (defaults to `Dreamz Services <noreply@dreamzservices.in>`)

## Local Development

```bash
npm install
npm run dev
```

Starts Express + Vite middleware at `http://localhost:3000`.

## Build & Verify

```bash
npm run lint
npm run build
```

## Deploy to Vercel

1. Push this repository to GitHub.
2. Import into Vercel (settings auto-loaded from `vercel.json`):
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - Serverless auth routes in `/api/auth/*` deploy automatically.
3. Add `SESSION_SECRET`, `ADMIN_INITIAL_PASSWORD`, `RESEND_API_KEY`, and `OTP_FROM_EMAIL` in Vercel Environment Variables and redeploy.
