import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  computeServerIsAdmin,
  sanitizeStorageFileName,
  validateUploadedDocumentPayload,
} from '../server/security';
import { MULTI_PERSONA_SECURITY_SCENARIOS } from '../firestore.rules.test';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

let passed = 0;
let failed = 0;

async function runTest(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed += 1;
    console.log(`✅ [PASS] ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`❌ [FAIL] ${name}`);
    console.error(err);
  }
}

async function main() {
  console.log('\n=== 1. TESTS DE SÉCURITÉ SERVEUR (validation CV, magic-bytes, RBAC admin) ===');

  await runTest('Candidat A: PDF valide (%PDF-) accepté dans coffre-fort /cvs/cand_a/', () => {
    const pdfMagic = Buffer.from('%PDF-1.7\n1 0 obj\n', 'utf8').toString('base64');
    const res = validateUploadedDocumentPayload({
      uid: 'cand_a',
      fileName: 'Mon CV Barista.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 245_000,
      magicBase64: pdfMagic,
      scope: 'personal',
    });
    assert.equal(res.valid, true);
    assert.ok(res.storagePath?.startsWith('cvs/cand_a/'));
    assert.ok(res.storagePath?.endsWith('_Mon_CV_Barista.pdf'));
  });

  await runTest('Candidat A: DOCX valide (PK\\x03\\x04) scoping candidature Recruteur A', () => {
    const docxMagic = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]).toString('base64');
    const res = validateUploadedDocumentPayload({
      uid: 'cand_a',
      fileName: 'CV_Chef.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      sizeBytes: 120_000,
      magicBase64: docxMagic,
      scope: 'application',
      recruiterId: 'rec_a',
    });
    assert.equal(res.valid, true);
    assert.ok(res.storagePath?.startsWith('application-cvs/rec_a/cand_a/'));
  });

  await runTest('Candidat A: exécutable MZ renommé en .pdf rejeté par magic-bytes', () => {
    const exeMagic = Buffer.from('MZ\x90\x00\x03\x00', 'binary').toString('base64');
    const res = validateUploadedDocumentPayload({
      uid: 'cand_a',
      fileName: 'virus.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 10_240,
      magicBase64: exeMagic,
      scope: 'personal',
    });
    assert.equal(res.valid, false);
    assert.ok(res.error?.includes('contenu réel'));
  });

  await runTest('Candidat B: incohérence extension (.docx) et MIME (application/pdf) rejetée', () => {
    const pdfMagic = Buffer.from('%PDF-1.7', 'utf8').toString('base64');
    const res = validateUploadedDocumentPayload({
      uid: 'cand_b',
      fileName: 'faux_cv.docx',
      mimeType: 'application/pdf',
      sizeBytes: 1024,
      magicBase64: pdfMagic,
    });
    assert.equal(res.valid, false);
  });

  await runTest('Candidat B: fichier > 5 Mo rejeté', () => {
    const pdfMagic = Buffer.from('%PDF-1.7', 'utf8').toString('base64');
    const res = validateUploadedDocumentPayload({
      uid: 'cand_b',
      fileName: 'trop_lourd.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 6 * 1024 * 1024,
      magicBase64: pdfMagic,
    });
    assert.equal(res.valid, false);
  });

  await runTest('Traversée de chemin dans fileName neutralisée, UID invalide bloqué', () => {
    const safe = sanitizeStorageFileName('../../etc/passwd.pdf');
    assert.equal(safe, 'passwd.pdf');

    const pdfMagic = Buffer.from('%PDF-1.7', 'utf8').toString('base64');
    const badUid = validateUploadedDocumentPayload({
      uid: '../admin',
      fileName: 'cv.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2048,
      magicBase64: pdfMagic,
    });
    assert.equal(badUid.valid, false);
  });

  await runTest('Admin RBAC serveur: email_verified=false refuse accès admin même sur email autorisé', () => {
    assert.equal(
      computeServerIsAdmin({ email: 'papaoumar70@gmail.com', email_verified: false }),
      false
    );
    assert.equal(
      computeServerIsAdmin({ email: 'cand_a@example.com', email_verified: true }),
      false
    );
    assert.equal(
      computeServerIsAdmin({ email: 'papaoumar70@gmail.com', email_verified: true }),
      true
    );
    assert.equal(computeServerIsAdmin({ admin: true }), true);
  });

  console.log('\n=== 2. AUDIT STATIQUE DES RÈGLES FIRESTORE, STORAGE, RTDB & SERVICES ===');

  const firestoreRules = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
  const storageRules = fs.readFileSync(path.resolve('storage.rules'), 'utf8');
  const databaseRulesRaw = fs.readFileSync(path.resolve('database.rules.json'), 'utf8');

  await runTest('Vérification des clauses d’isolation dans firestore.rules (24 scénarios + vues authentifiées)', () => {
    assert.ok(firestoreRules.includes('allow read, write: if false;'));
    assert.ok(firestoreRules.includes('match /admins/{adminId}') && firestoreRules.includes('allow write: if false;'));
    assert.ok(firestoreRules.includes('allow get: if isValidId(userId) && (isOwner(userId) || isAdmin());'));
    assert.ok(firestoreRules.includes('allow list: if isAdmin();'));
    assert.ok(firestoreRules.includes('incoming().role == existing().role'));
    assert.ok(firestoreRules.includes('allow get: if isValidId(userId) && (isOwner(userId) || isRecruiter() || isAdmin());'));
    assert.ok(firestoreRules.includes('allow list: if isRecruiter() || isAdmin();'));
    assert.ok(firestoreRules.includes('isRecruiter() || isAdmin()'));
    assert.ok(firestoreRules.includes("!(existing().status in ['Acceptée', 'Refusée'])"));
    assert.ok(
      firestoreRules.includes(
        "isAuthenticated()\n            && existing().status == 'published'\n            && incoming().diff(existing()).affectedKeys().hasOnly(['views'])"
      )
    );
    assert.equal(MULTI_PERSONA_SECURITY_SCENARIOS.length, 24);
  });

  await runTest('Vérification des clauses privées dans storage.rules', () => {
    assert.ok(storageRules.includes('allow read, write: if false;'));
    assert.ok(storageRules.includes('match /cvs/{userId}/{fileName}'));
    assert.ok(storageRules.includes('match /application-cvs/{recruiterId}/{candidateId}/{fileName}'));
    assert.ok(storageRules.includes('5 * 1024 * 1024'));
    assert.ok(storageRules.includes('email_verified == true'));
  });

  await runTest('Vérification JSON & isolation dans database.rules.json (RTDB présence & liveNotifications)', () => {
    const parsed = JSON.parse(databaseRulesRaw) as {
      rules: {
        '.read': boolean;
        '.write': boolean;
        presence: { $uid: { '.read': string; '.write': string; '.validate': string } };
        liveNotifications: { $uid: { '.read': string; $notifId: { '.write': string; '.validate': string } } };
      };
    };
    assert.equal(parsed.rules['.read'], false);
    assert.equal(parsed.rules['.write'], false);
    assert.equal(parsed.rules.presence.$uid['.read'], 'auth != null');
    assert.equal(parsed.rules.presence.$uid['.write'], 'auth != null && auth.uid === $uid');
    assert.equal(parsed.rules.liveNotifications.$uid['.read'], 'auth != null && auth.uid === $uid');
    assert.ok(parsed.rules.liveNotifications.$uid.$notifId['.write'].includes("newData.child('senderId').val() === auth.uid"));
  });

  await runTest('Intégrité des services modulaires & absence de secrets serveur côté frontend', () => {
    const firebaseSrc = fs.readFileSync(path.resolve('src/lib/firebase.ts'), 'utf8');
    const appSvcSrc = fs.readFileSync(path.resolve('src/services/applicationService.ts'), 'utf8');
    const userSvcSrc = fs.readFileSync(path.resolve('src/services/userService.ts'), 'utf8');
    const notifSvcSrc = fs.readFileSync(path.resolve('src/services/notificationService.ts'), 'utf8');

    assert.ok(!/STRIPE_|RESEND_|GEMINI_API_KEY|ADMIN_EMAILS/.test(firebaseSrc));
    assert.ok(firebaseSrc.includes('VITE_FIREBASE_DATABASE_URL'));
    assert.ok(firebaseSrc.includes('browserLocalPersistence'));
    assert.ok(appSvcSrc.includes('updateDoc(doc(db, \'applications\', app.id)'));
    assert.ok(appSvcSrc.includes('Vous avez déjà postulé'));
    assert.ok(userSvcSrc.includes("where('openToWork', '==', true)"));
    assert.ok(userSvcSrc.includes('data.cvStoragePath ?? existing?.cvStoragePath'));
    assert.ok(notifSvcSrc.includes('onDisconnect(userPresenceRef)'));
  });

  console.log('\n=== 3. TESTS HTTP EN DIRECT SUR LES ENDPOINTS BACKEND ===');

  await runTest('GET /api/health répond 200 avec en-têtes de sécurité (nosniff, sans X-Powered-By)', async () => {
    const resp = await fetch(`${BASE_URL}/api/health`);
    assert.equal(resp.status, 200);
    assert.equal(resp.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(resp.headers.get('x-powered-by'), null);
  });

  const protectedEndpoints: Array<{ method: 'GET' | 'POST'; path: string; body?: unknown }> = [
    { method: 'GET', path: '/api/auth/session' },
    { method: 'GET', path: '/api/admin/overview' },
    { method: 'POST', path: '/api/documents/validate', body: { fileName: 'cv.pdf' } },
    { method: 'POST', path: '/api/ai/cover-letter', body: { jobTitle: 'Barista' } },
    { method: 'POST', path: '/api/ai/improve-cv', body: { currentBio: 'Serveur 3 ans' } },
    { method: 'POST', path: '/api/billing/checkout', body: { planId: 'pro' } },
    { method: 'POST', path: '/api/notifications/send-alert-email', body: { toEmail: 'a@b.com' } },
  ];

  for (const ep of protectedEndpoints) {
    await runTest(`${ep.method} ${ep.path} sans token -> HTTP 401`, async () => {
      const resp = await fetch(`${BASE_URL}${ep.path}`, {
        method: ep.method,
        headers: { 'Content-Type': 'application/json' },
        body: ep.method === 'POST' ? JSON.stringify(ep.body ?? {}) : undefined,
      });
      assert.equal(resp.status, 401);
    });

    await runTest(`${ep.method} ${ep.path} avec jeton falsifié -> HTTP 401`, async () => {
      const resp = await fetch(`${BASE_URL}${ep.path}`, {
        method: ep.method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer forged.jwt.token.admin_spoof',
        },
        body: ep.method === 'POST' ? JSON.stringify(ep.body ?? {}) : undefined,
      });
      assert.equal(resp.status, 401);
    });
  }

  await runTest('POST /api/contact rejette les entrées invalides avec HTTP 400', async () => {
    const resp = await fetch(`${BASE_URL}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'A', email: 'invalid', message: 'court' }),
    });
    assert.equal(resp.status, 400);
  });

  await runTest('POST /api/billing/webhook sans signature valide ne renvoie jamais 200', async () => {
    const resp = await fetch(`${BASE_URL}/api/billing/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'checkout.session.completed' }),
    });
    assert.ok(resp.status === 400 || resp.status === 503, `Statut inattendu: ${resp.status}`);
  });

  console.log(`\n=== RÉSUMÉ: ${passed} réussi(s), ${failed} échoué(s) ===\n`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
