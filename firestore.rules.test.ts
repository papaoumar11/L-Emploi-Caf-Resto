/**
 * Firestore Security Rules Test Scenarios ("Dirty Dozen" Payload Specification)
 * Used to verify rule invariants before deployment.
 */
export const FIRESTORE_SECURITY_TEST_CASES = [
  {
    id: 'unauthenticated-user-read',
    description: 'Bloquer la lecture privée de /users/{userId} sans authentification',
    path: '/users/user_1',
    auth: null,
    expectedAllow: false
  },
  {
    id: 'cross-user-pii-read',
    description: 'Bloquer la lecture des données PII d un autre utilisateur sur /users/user_2',
    path: '/users/user_2',
    auth: { uid: 'user_1' },
    expectedAllow: false
  },
  {
    id: 'client-plan-escalation',
    description: 'Bloquer l auto-élévation du plan à premium côté client sur /users/{userId} ou /subscriptions/{userId}',
    path: '/users/user_1',
    payload: { planId: 'premium' },
    auth: { uid: 'user_1' },
    expectedAllow: false
  },
  {
    id: 'draft-job-leak',
    description: 'Bloquer la lecture d une offre en brouillon par un tiers',
    path: '/jobs/job_draft_1',
    resource: { status: 'draft', recruiterId: 'recruiter_1' },
    auth: { uid: 'candidate_1' },
    expectedAllow: false
  },
  {
    id: 'job-hijack-update',
    description: 'Bloquer la modification d une offre appartenant à un autre recruteur',
    path: '/jobs/job_1',
    resource: { recruiterId: 'recruiter_1', status: 'published' },
    auth: { uid: 'recruiter_2' },
    expectedAllow: false
  },
  {
    id: 'application-status-spoof-by-candidate',
    description: 'Bloquer la modification du statut d une candidature par le candidat lui-même',
    path: '/applications/app_1',
    resource: { candidateId: 'cand_1', recruiterId: 'rec_1', status: 'Nouvelle' },
    payload: { status: 'Acceptée' },
    auth: { uid: 'cand_1' },
    expectedAllow: false
  },
  {
    id: 'cross-candidate-application-read',
    description: 'Bloquer la lecture d une candidature par un autre candidat non concerné',
    path: '/applications/app_1',
    resource: { candidateId: 'cand_1', recruiterId: 'rec_1' },
    auth: { uid: 'cand_2' },
    expectedAllow: false
  },
  {
    id: 'oversized-description-rejection',
    description: 'Rejeter les chaînes de texte surdimensionnées (> 10000 caractères)',
    path: '/jobs/job_new',
    payloadLength: 15000,
    auth: { uid: 'rec_1' },
    expectedAllow: false
  },
  {
    id: 'notification-spoof-sender',
    description: 'Bloquer l usurpation d identité senderId sur /notifications',
    path: '/notifications/notif_1',
    payload: { userId: 'cand_1', senderId: 'someone_else', read: false },
    auth: { uid: 'attacker_1' },
    expectedAllow: false
  },
  {
    id: 'subscription-client-update-block',
    description: 'Bloquer toute modification directe de /subscriptions/{userId} depuis le client',
    path: '/subscriptions/user_1',
    auth: { uid: 'user_1' },
    expectedAllow: false
  },
  {
    id: 'invalid-rating-range',
    description: 'Bloquer les notes hors plage 1..5 sur /reviews',
    path: '/reviews/rev_1',
    payload: { rating: 99 },
    auth: { uid: 'user_1' },
    expectedAllow: false
  },
  {
    id: 'unmatched-collection-default-deny',
    description: 'Bloquer toute collection non déclarée via le match global par défaut',
    path: '/internalSecrets/doc_1',
    auth: { uid: 'user_1' },
    expectedAllow: false
  }
];
