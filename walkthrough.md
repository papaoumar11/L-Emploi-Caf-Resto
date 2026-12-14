# Security & Firebase Integration Summary

- **Reviewed & Updated Files**:
  - `src/lib/firebase.ts`, `database.rules.json`, `firebase.json`, `.env.example`
  - `src/services/sharedTypes.ts`, `src/services/authService.ts`, `src/services/userService.ts`, `src/services/jobService.ts`, `src/services/applicationService.ts`, `src/services/notificationService.ts`, `src/services/firestoreService.ts` (barrel re-export)
  - `src/context/AuthContext.tsx`, `src/pages/Login.tsx`, `src/pages/ForgotPassword.tsx`, `src/pages/CandidateDashboard.tsx`, `src/pages/Jobs.tsx`
  - `firestore.rules`, `storage.rules`, `firestore.rules.test.ts`, `server.ts`, `server/security.ts`, `tests/security.test.ts`
- **Issues Resolved**:
  - **Modular Firebase Architecture & Session Persistence**: Added `VITE_FIREBASE_*` overrides with safe `firebase-applet-config.json` fallback, explicit `browserLocalPersistence` -> `browserSessionPersistence`, conditional Realtime Database (`rtdb`) initialization, and friendly French error formatters (`formatFirebaseErrorFr`, `formatFirebaseAuthErrorFr`).
  - **Realtime Database & Presence/Notifications**: Created `database.rules.json` (deny-by-default root, authenticated owner-only `/presence/$uid`, private `/liveNotifications/$uid`) and wired `subscribeToLiveNotifications` + `syncUserPresence` with clean Firestore fallback when RTDB URL is unset.
  - **CV Storage Path Preservation & Login Role Routing**: Fixed `updateApplicationStatus` (`applicationService.ts` uses targeted `updateDoc` so `cvStoragePath` is preserved), fixed `CandidateDashboard.tsx` `handleSaveProfile` (`cvStoragePath` preserved), and updated `Login.tsx` email login to redirect based on real Firestore `profile.role` / server `isAdmin`.
  - **Firestore Views Hardening**: Required `isAuthenticated()` explicitly on the published job `views == existing().views + 1` branch in `firestore.rules`.
- **Safeguards Verified**:
  - `npx eslint firestore.rules`
  - `npm run lint` (`tsc --noEmit`) & `npm run build` (`vite build`)
  - `npx tsx tests/security.test.ts` (server RBAC, CV magic-bytes, static Firestore/Storage/RTDB rule checks, and live HTTP `401`/`400`/`503` checks against `http://127.0.0.1:3000`).
  - **Environment Note**: Firebase Emulator Suite (`firestore`/`storage`/`database`) requires Java JRE (`java: not found` in this container); rules and `firebase.json` are prepared for local/CI emulator runs. Rules have **not** been auto-deployed to production per user instructions.
