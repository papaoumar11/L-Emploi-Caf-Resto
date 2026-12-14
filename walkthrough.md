# Security Summary

- **Scope & Files Reviewed**: Audited and hardened the full codebase (`server.ts`, `firestore.rules`, `firestore.rules.test.ts`, `security_spec.md`, `firebase-blueprint.json`, `index.html`, `src/lib/firebase.ts`, `src/context/AuthContext.tsx`, `src/services/firestoreService.ts`, `src/services/apiClient.ts`, `src/components/ProtectedRoute.tsx`, and all dashboard/public pages).
- **Overall Architecture Posture**: Migrated the application from an unprotected static client prototype (`localStorage` alerts, simulated client-side AI, unauthenticated profiles, placeholder AdSense script) to a strict Firebase Auth + Firestore RBAC architecture backed by an authenticated Express server proxy for Gemini AI, Stripe billing, and transactional email alerts.

| Vulnerability / Gap Identified | Severity | Mitigation Implemented | Verification Status |
|---|---|---|---|
| Unauthenticated / Client-only AI stubs & potential key exposure | High | Moved all Gemini API calls (`gemini-4-hydrogen`) exclusively behind `/api/ai/*` routes in `server.ts` protected by `requireAuth` (`firebase-admin/auth` `verifyIdToken`), input sanitization, and per-user rate limiting (20 req / 5 min). No secret keys in `src/`. | Verified via live `curl` (`HTTP 401` on unauthenticated & forged-token requests) & grep secret scan. |
| Missing database access controls & PII exposure | Critical | Separated private user PII (`email`, `phone`, `planId`) into `/users/{userId}` (owner-only read/write) from recruiter-viewable `/candidateProfiles/{userId}` (authenticated read, zero direct email/phone). Enforced default-deny (`allow read, write: if false`) and immutable ownership fields in `firestore.rules`. | Validated with `npx eslint firestore.rules` (0 errors) and deployed to Firebase; 12 Dirty Dozen cases documented in `firestore.rules.test.ts`. |
| Client-side subscription / privilege escalation | High | `firestore.rules` enforces `planId == 'free'` on `/users/{userId}` creation and `/subscriptions/{userId}` initialization (`offerLimit == 1`), blocks `planId` mutation on `/users/{userId}`, and forbids client updates/deletes on `/subscriptions/{userId}`. Server enforces Stripe Checkout + raw-body HMAC signature verification (`stripe.webhooks.constructEvent`) on `/api/billing/webhook`. | Verified `/api/billing/checkout` returns `HTTP 401` unauthenticated; `/api/billing/webhook` validates raw body & signature before `express.json()`. |
| Unauthenticated email alert abuse / HTML injection | Medium | `/api/notifications/send-alert-email` requires valid Firebase ID token, validates recipient email format, applies daily deduplication per `(uid, alertId, date)`, rate-limits (10 req / 10 min), and escapes all dynamic values via `escapeHtml()`. `/api/contact` validates fields and escapes HTML. | Verified `HTTP 401` on unauthenticated alert send and `HTTP 400` on invalid `/api/contact` payload. |
| Weak XSS / framing / server fingerprinting headers & unsafe `localStorage` | Low/Medium | Removed `X-Powered-By`, set `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`. Replaced `localStorage` alert/auth simulation with authenticated Firestore persistence (`alerts`, `favorites`, `documents`). Removed hardcoded placeholder `ca-pub-XXXXXXXXXXXXXXXX` script from `index.html`. | Verified HTTP headers via `curl -s -i http://127.0.0.1:3000/api/health`. |
| Third-party dependency advisories (`npm audit`) | Informational | Audited production dependency graph via `npm audit --omit=dev --audit-level=high` (`proxy-addr`, `body-parser`, `react-router`, `vite` transitive findings reported from base template). Note: `vite` is dev-only and `express` `trust proxy` is pinned to `1`. | Documented in verification output for maintenance tracking. |

## PoC Verification

1. **Unauthenticated & Forged-Token Access Rejection on Protected AI & Billing Routes (`server.ts`)**:
   - **Target**: `POST /api/ai/cover-letter`, `POST /api/ai/improve-cv`, `POST /api/billing/checkout`, `POST /api/notifications/send-alert-email`.
   - **Check**: Executed unauthenticated `POST` and `Authorization: Bearer invalid.jwt.token` requests against `http://127.0.0.1:3000`.
   - **Result**: All endpoints rejected access at `requireAuth` (`server.ts:149-174`) with `HTTP 401` (`Authentification requise pour accéder à ce service.` / `Session invalide ou expirée. Veuillez vous reconnecter.`).

2. **Input Validation & Honest Unconfigured Service Reporting (`server.ts`)**:
   - **Target**: `POST /api/contact`, `POST /api/billing/webhook`, `GET /api/health`.
   - **Check**: Submitted malformed `/api/contact` payload (`{"name":"X","email":"bad","message":"short"}`) and unsigned `/api/billing/webhook` request.
   - **Result**: `/api/contact` rejected invalid payload with `HTTP 400`; `/api/billing/webhook` returned honest `HTTP 503` when `STRIPE_WEBHOOK_SECRET` is absent (or `HTTP 400` on missing/invalid signature) without simulating success.

3. **Firestore RBAC & Plan Escalation Prevention (`firestore.rules` & `firestore.rules.test.ts`)**:
   - **Target**: `/users/{userId}`, `/candidateProfiles/{userId}`, `/subscriptions/{userId}`, `/applications/{applicationId}`, `/jobs/{jobId}`.
   - **Check**: Static security-rules audit via `@firebase/eslint-plugin-security-rules` (`npx eslint firestore.rules`) and deployment via Firebase RPC `DeployRules`.
   - **Result**: `npx eslint firestore.rules` exited with status `0` (0 errors, 0 warnings); rules deployed cleanly to project `juicy-time-h6tp2` (database `ai-studio-lemploicafresto-aa159ecb-e5d8-4651-b0cd-47c46c1f1ff7`). Cross-user reads of `/users/{otherUid}` and client writes updating `planId` on `/subscriptions/{uid}` are denied by rule clauses.
