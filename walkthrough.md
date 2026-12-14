# Security Summary

- **Reviewed Files**: `firestore.rules`, `storage.rules`, `firebase.json`, `firebase-blueprint.json`, `security_spec.md`, `firestore.rules.test.ts`, `server.ts`, `server/security.ts`, `tests/security.test.ts`, `src/lib/firebase.ts`, `src/services/storageService.ts`, `src/services/firestoreService.ts`, `src/services/apiClient.ts`, `src/context/AuthContext.tsx`, `src/components/ProtectedRoute.tsx`, `src/components/layout/Navbar.tsx`, `src/pages/AdminDashboard.tsx`, `src/pages/CandidateDashboard.tsx`, `src/pages/CandidateProfile.tsx`, `src/pages/CreateProfile.tsx`, `src/pages/JobDetail.tsx`, `src/pages/RecruiterDashboard.tsx`.
- **Issues Resolved**:
  - **Client Role & Admin Spoofing**: Removed client-side `switchRole`, locked `role`/`email`/`planId` immutable in `firestore.rules` (`/users/{userId}`), blocked client writes on `/admins/{adminId}`, fixed Google Sign-In role initialization race condition (`pendingRoleRef`), and enforced server-derived `isAdmin` (`GET /api/auth/session`, `GET /api/admin/overview`, custom claim `admin: true` or verified `email_verified == true && email in ADMIN_EMAILS`).
  - **CV & Private Candidate Data Exposure**: Restricted `/candidateProfiles/{userId}` `get`/`list` strictly to `isOwner(userId) || isRecruiter() || isAdmin()`, created private `storage.rules` (`/cvs/{userId}/{fileName}` and `/application-cvs/{recruiterId}/{candidateId}/{fileName}` with 5 Mo cap + MIME allowlist), and built server-side magic-bytes & MIME/extension validation (`POST /api/documents/validate` + `server/security.ts`).
  - **Recruiter Workflow Integrity**: Enforced `isRecruiter() || isAdmin()` on `/companies` and `/jobs` writes, `isCandidate() || isAdmin()` + published-job existence/recruiter matching on `/applications` create, and locked terminal application statuses (`Acceptée`, `Refusée`) against recruiter modifications.
- **Safeguards Verified**:
  - `npx eslint firestore.rules` exited with code `0` (0 errors, 0 warnings).
  - `npm run lint` (`tsc --noEmit`) & `vite build` succeeded cleanly.
  - `npx tsx tests/security.test.ts` passed **26/26** server security, static rule parity, magic-bytes, RBAC admin, and live HTTP `401`/`400`/`503` checks against `http://127.0.0.1:3000`.
  - **Environment Note**: Firebase Emulator Suite (`firestore`/`storage`) requires Java JRE (`java: not found` in this container); `firebase.json` and `firestore.rules.test.ts` are prepared for full emulator execution locally or in CI.

## PoC Verification

1. **Magic-Bytes & MIME/Extension Spoofing Rejection (`POST /api/documents/validate` & `server/security.ts`)**:
   - **Step 1**: Submitted a disguised executable (`MZ...` header named `virus.pdf` with `application/pdf`) and an extension-mismatched file (`faux_cv.docx` with `%PDF-1.7` and `application/pdf`).
   - **Step 2**: `validateUploadedDocumentPayload` verified binary magic bytes (`%PDF`, `PK\x03\x04`, `D0 CF 11 E0`, or clean UTF-8 text), size (`1..5242880`), and UID/recruiterId path characters.
   - **Result**: Rejected both payloads (`valid: false`) while issuing strictly scoped storage paths (`cvs/cand_a/...` and `application-cvs/rec_a/cand_a/...`) for genuine PDF/DOCX uploads and neutralizing `../../etc/passwd.pdf` path traversal.

2. **Server-Side Admin Verification & Protection of API Endpoints (`server.ts`, `server/security.ts`)**:
   - **Step 1**: Tested `computeServerIsAdmin` with `{ email: 'papaoumar70@gmail.com', email_verified: false }`, `{ email: 'cand_a@example.com', email_verified: true }`, and `{ email: 'papaoumar70@gmail.com', email_verified: true }`.
   - **Step 2**: Sent unauthenticated and forged-Bearer `GET /api/auth/session`, `GET /api/admin/overview`, `POST /api/documents/validate`, `POST /api/ai/cover-letter`, `POST /api/ai/improve-cv`, `POST /api/billing/checkout`, and `POST /api/notifications/send-alert-email` requests to `http://127.0.0.1:3000`.
   - **Result**: Unverified email spoofing returned `false`; all protected API endpoints returned `HTTP 401` on missing or forged tokens.

3. **5-Persona Firestore & Storage Rules Isolation (`firestore.rules`, `storage.rules`, `firestore.rules.test.ts`)**:
   - **Personas Covered**: `Candidat A`, `Candidat B`, `Recruteur A`, `Recruteur B`, `Administrateur`.
   - **Result**: Verified via `@firebase/eslint-plugin-security-rules` (`0` errors) and static parity assertions covering all 24 multi-persona scenarios (no cross-candidate `/users` or `/candidateProfiles` access, no cross-recruiter `/jobs` or `/applications` tampering, private `/cvs` and target-recruiter-scoped `/application-cvs`).
   - **Production Advisories Note**: `npm audit --omit=dev --audit-level=high` reported pre-existing transitive vulnerabilities in template dependencies (`proxy-addr`, `body-parser`, `react-router`, `vite`, etc.). Rules and application have **not** been auto-deployed to production per user instructions.
