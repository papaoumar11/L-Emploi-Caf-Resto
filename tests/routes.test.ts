import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  isValidRouteId,
  sanitizeSearchParam,
  parsePositiveInt,
} from '../src/utils/urlValidation';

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
  console.log('\n=== 1. TESTS DE VALIDATION DES PARAMÈTRES D’URL ===');

  await runTest('isValidRouteId accepte les IDs valides et rejette traversées/caractères invalides', () => {
    assert.equal(isValidRouteId('abc123_DEF-9'), true);
    assert.equal(isValidRouteId(''), false);
    assert.equal(isValidRouteId(undefined), false);
    assert.equal(isValidRouteId('../admin'), false);
    assert.equal(isValidRouteId('id/with/slash'), false);
    assert.equal(isValidRouteId('id with spaces'), false);
    assert.equal(isValidRouteId('a'.repeat(129)), false);
  });

  await runTest('sanitizeSearchParam nettoie caractères de contrôle et borne la longueur', () => {
    assert.equal(sanitizeSearchParam('  Barista\x00\x1F  '), 'Barista');
    assert.equal(sanitizeSearchParam('x'.repeat(150), 100).length, 100);
    assert.equal(sanitizeSearchParam(null), '');
  });

  await runTest('parsePositiveInt valide le numéro de page', () => {
    assert.equal(parsePositiveInt('3', 1, 100), 3);
    assert.equal(parsePositiveInt('-5', 1, 100), 1);
    assert.equal(parsePositiveInt('0', 1, 100), 1);
    assert.equal(parsePositiveInt('abc', 1, 100), 1);
    assert.equal(parsePositiveInt('999', 1, 100), 100);
  });

  console.log('\n=== 2. VÉRIFICATION DES ROUTES & PROTECTIONS DANS App.tsx ===');

  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  const navbarSrc = fs.readFileSync(path.resolve('src/components/layout/Navbar.tsx'), 'utf8');
  const footerSrc = fs.readFileSync(path.resolve('src/components/layout/Footer.tsx'), 'utf8');
  const jobDetailSrc = fs.readFileSync(path.resolve('src/pages/JobDetail.tsx'), 'utf8');
  const companyProfileSrc = fs.readFileSync(path.resolve('src/pages/CompanyProfile.tsx'), 'utf8');
  const candidateProfileSrc = fs.readFileSync(path.resolve('src/pages/CandidateProfile.tsx'), 'utf8');
  const jobsSrc = fs.readFileSync(path.resolve('src/pages/Jobs.tsx'), 'utf8');

  const requiredRoutes = [
    '/',
    '/jobs',
    '/jobs/:id',
    '/categories',
    '/candidates',
    '/companies',
    '/company-profile',
    '/candidate-profile',
    '/create-profile',
    '/login',
    '/register',
    '/forgot-password',
    '/dashboard/candidate',
    '/dashboard/recruiter',
    '/privacy',
    '/terms',
    '/contact',
    '/404',
  ];

  for (const routePath of requiredRoutes) {
    await runTest(`Route déclarée dans App.tsx : ${routePath}`, () => {
      assert.ok(appSrc.includes(`path="${routePath}"`), `Route manquante: ${routePath}`);
    });
  }

  await runTest('Fallback path="*" affiche NotFoundPage (pas Home) et ScrollManager gère le retour navigateur', () => {
    assert.ok(appSrc.includes('<Route path="*" element={<NotFoundPage />} />'));
    assert.ok(appSrc.includes("navigationType !== 'POP'"));
  });

  await runTest('Pages privées protégées par ProtectedRoute et validation de rôle', () => {
    assert.ok(appSrc.includes('path="/candidates"\n              element={\n                <ProtectedRoute requiredRole="candidate">'));
    assert.ok(appSrc.includes('path="/dashboard/candidate"\n              element={\n                <ProtectedRoute requiredRole="candidate">'));
    assert.ok(appSrc.includes('path="/companies"\n              element={\n                <ProtectedRoute requiredRole="recruiter">'));
    assert.ok(appSrc.includes('path="/dashboard/recruiter"\n              element={\n                <ProtectedRoute requiredRole="recruiter">'));
    assert.ok(appSrc.includes('path="/candidate-profile"\n              element={\n                <ProtectedRoute>'));
    assert.ok(appSrc.includes('path="/admin"\n              element={\n                <ProtectedRoute requireAdmin>'));
  });

  await runTest('Tous les liens statiques Navbar et Footer pointent vers des routes existantes', () => {
    const extractLinks = (src: string) =>
      [...src.matchAll(/to="([^"]+)"/g)].map((m) => m[1]);

    const declaredPaths = new Set([
      ... [...appSrc.matchAll(/path="([^"]+)"/g)].map((m) => m[1]),
    ]);

    for (const target of [...extractLinks(navbarSrc), ...extractLinks(footerSrc)]) {
      assert.ok(declaredPaths.has(target), `Lien inconnu détecté: ${target}`);
    }
  });

  await runTest('JobDetail, CompanyProfile, CandidateProfile et Jobs valident les paramètres URL', () => {
    assert.ok(jobDetailSrc.includes('isValidRouteId(id)'));
    assert.ok(jobDetailSrc.includes('Offre introuvable'));
    assert.ok(companyProfileSrc.includes('isValidRouteId(id)'));
    assert.ok(candidateProfileSrc.includes('isValidRouteId(id)'));
    assert.ok(jobsSrc.includes('sanitizeSearchParam'));
    assert.ok(jobsSrc.includes('}, [searchParams]);'));
  });

  console.log('\n=== 3. VÉRIFICATION HTTP SPA SUR LES ROUTES (port 3000) ===');

  const routesToFetch = [
    '/',
    '/jobs',
    '/jobs/offre-inexistante',
    '/categories',
    '/candidates',
    '/companies',
    '/company-profile',
    '/candidate-profile',
    '/create-profile',
    '/login',
    '/register',
    '/forgot-password',
    '/dashboard/candidate',
    '/dashboard/recruiter',
    '/privacy',
    '/terms',
    '/contact',
    '/404',
    '/route-inexistante-test',
  ];

  for (const r of routesToFetch) {
    await runTest(`GET ${r} répond 200 avec l'application React SPA`, async () => {
      const resp = await fetch(`${BASE_URL}${r}`);
      assert.equal(resp.status, 200);
      const html = await resp.text();
      assert.ok(html.includes('<div id="root"></div>'), `HTML SPA manquant pour ${r}`);
    });
  }

  console.log(`\n=== RÉSUMÉ ROUTES: ${passed} réussi(s), ${failed} échoué(s) ===\n`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
