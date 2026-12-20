# Dreamz Services — Firestore Security Specification

## 1. Data Invariants
- Only verified Admin users (`email_verified == true` and email in `{aman@dreamzservices.in, admin@dreamzservices.in}`, OR present in `/admins/{uid}`) may create/delete employees, modify payroll/rates/categories, approve/decline leaves/expenses/past attendance, manage sub-users, manage shipments, or run payroll batches.
- Employees (`email_verified == true`) may ONLY read their own `employees`, `leaves`, `pastAttendance`, `expenses`, and `shipments` documents (where `resource.data.email` or `resource.data.empEmail` equals `request.auth.token.email`).
- Employees may ONLY create `leaves`, `pastAttendance`, and `expenses` with `status == 'pending'` and `empEmail == request.auth.token.email`.
- Employees updating their own `employees/{empId}` record may only affect operational check-in/GPS/task fields (`status`, `statusLabel`, `badge`, `checkinLine`, `lockLine`, `checkinDetail`, `zone`, `ping`, `gpsEnabled`, `odometerStart`, `odometerEnd`, `distanceKm`, `conveyanceTotal`, `reimb`, `netPay`, `expenseSummary`, `expenseNote`, `tasks`, `updatedAt`) — never `email`, `phone`, `rate`, `basePay`, `overtimePay`, `allowance`, `category`, `conveyance`, `credentialToken`, or `id`.
- Every `id` path variable is validated with `^[a-zA-Z0-9_\-]+$` and bounded `<= 128` chars.
- Every string field enforces `.size() <= MAX`.
- Every `tasks` list is bounded to `<= 50` items.
- Every write enforces `updatedAt == request.time`.

## 2. Dirty Dozen Attack Payloads (All MUST Return `PERMISSION_DENIED`)
1. Unauthenticated read of `/employees/emp-1`
2. Unverified email spoofing `admin@dreamzservices.in` with `email_verified: false`
3. Employee A reading Employee B's `/employees/emp-b` document (PII isolation)
4. Employee A running unrestricted `list` query on `/expenses`
5. Employee A creating an expense claim with `status: 'approved'` (approval bypass)
6. Employee A modifying `rate` or `basePay` on their own `/employees/emp-a` doc
7. Employee A injecting a shadow/ghost field `isAdmin: true` into `/leaves/lv-1`
8. Employee A deleting a `/payrollRuns/pr-1` record
9. Employee A reading `/subUsers`
10. Attacker passing a 500-character junk document ID to `/employees/{id}`
11. Employee A updating a leave request already in terminal state `approved`
12. Client passing forged future `updatedAt` timestamp instead of `request.time`
