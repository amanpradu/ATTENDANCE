# Dreamz Services — Operations Command

Field operations, live GPS tracking, attendance, conveyance, expense approvals, shipment booking, and payroll command dashboard built with React, Vite, TypeScript, and Tailwind CSS v4.

## Local Development

```bash
npm install
npm run dev
```

The dev server starts at `http://localhost:3000`.

## Build & Verify

```bash
npm run lint
npm run build
npm run preview
```

## Deploy to Vercel

No environment variables are required—the application runs completely client-side and persists edits in browser `localStorage`.

### Option 1: Vercel Git Integration (Recommended)
1. Push this repository to GitHub, GitLab, or Bitbucket.
2. In Vercel, click **Add New → Project** and import the repository.
3. Vercel automatically detects the settings from `vercel.json`:
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Click **Deploy**.

### Option 2: Vercel CLI
```bash
npm i -g vercel
vercel --prod
```

## Included Routes & Modules
- **Admin Overview**: Field workforce ledger, search & status filters, live GPS & payroll inspector, category & petrol/km rate editor, task dispatch modal, GPS guardrail alert banner, and leave/past-attendance/expense approvals.
- **Sub-Users & Access**: Role-based permission toggles and sub-user management.
- **Shipment Booking**: Pickup/delivery booking synced to rep field tasks.
- **Check-In & Odometer**: Biometric face lock simulation, GPS guardrail toggle, odometer conveyance calculator, and past-day manual attendance submission.
- **Live GPS Tracking**: Fleet-wide SVG territory map with clickable pins and route overlay.
- **Attendance & Leaves**: Leave balances, retroactive emergency leave submission, and correction history.
- **Expenses**: Expense claim submission, receipt attachment, and status ledger.
- **Salary & Payroll**: December cycle payroll breakdown, CSV exports, and batch history.
