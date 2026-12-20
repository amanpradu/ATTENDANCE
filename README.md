# Dreamz Services — Operations Command

Fresh field operations, live GPS tracking, attendance, conveyance, expense approvals, shipment booking, and payroll command dashboard with Admin login and OTP password reset.

## Admin Login & Password Reset

- **Admin ID**: `admin@dreamzservices.in`
- **Starting Password**: set via `ADMIN_INITIAL_PASSWORD` in your environment (defaults to the configured starter password for initial sign-in).
- **Password Reset OTP Recipient**: `aman@dreamzservices.in`
- **Logout**: available from both the top command bar and the sidebar footer (desktop and mobile).

## Environment Variables (`.env.example`)

Configure these in **Vercel → Project Settings → Environment Variables** (or AI Studio Secrets):

- `ADMIN_EMAIL` — Admin login ID (default: `admin@dreamzservices.in`)
- `ADMIN_RECOVERY_EMAIL` — Recipient for password reset OTP emails (default: `aman@dreamzservices.in`)
- `ADMIN_INITIAL_PASSWORD` — Initial admin password override
- `SESSION_SECRET` — Random secret string for signing session & OTP challenge tokens
- `RESEND_API_KEY` — Optional Resend API key for **live email delivery** of 6-digit reset OTPs to `aman@dreamzservices.in`
- `OTP_FROM_EMAIL` — Verified sender address for Resend (e.g., `Dreamz Services <noreply@dreamzservices.in>`)

> When `RESEND_API_KEY` is not yet configured, the password reset screen transparently displays a preview OTP so you can test the reset flow right away. Once `RESEND_API_KEY` is set, OTPs are delivered solely by email to `aman@dreamzservices.in`.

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
2. Import into Vercel (settings are auto-loaded from `vercel.json`):
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - Serverless auth routes in `/api/auth/*` deploy automatically.
3. Add `SESSION_SECRET`, `ADMIN_INITIAL_PASSWORD`, `RESEND_API_KEY`, and `OTP_FROM_EMAIL` in Vercel Environment Variables before sharing publicly.
