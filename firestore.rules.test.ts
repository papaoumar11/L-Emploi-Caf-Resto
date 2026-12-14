/**
 * Spécification & matrice de tests multi-comptes (5 personas)
 * pour Firestore Security Rules & Firebase Storage Rules :
 *  - Candidat A (cand_a)
 *  - Candidat B (cand_b)
 *  - Recruteur A (rec_a)
 *  - Recruteur B (rec_b)
 *  - Administrateur (admin_1)
 *
 * Exécution complète contre Firebase Emulator Suite (nécessite Java JRE >= 17) :
 *   npx firebase emulators:exec --only auth,firestore,storage "npx tsx tests/security.test.ts"
 */

export interface SecurityPersonaScenario {
  id: string;
  persona: 'anonymous' | 'cand_a' | 'cand_b' | 'rec_a' | 'rec_b' | 'admin_1';
  service: 'firestore' | 'storage';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  description: string;
  expectedAllow: boolean;
}

export const MULTI_PERSONA_SECURITY_SCENARIOS: SecurityPersonaScenario[] = [
  // 1. Données personnelles /users/{uid}
  {
    id: 'anon-users-read',
    persona: 'anonymous',
    service: 'firestore',
    operation: 'get',
    path: '/users/cand_a',
    description: 'Anonyme bloqué sur la lecture privée /users/cand_a',
    expectedAllow: false,
  },
  {
    id: 'cand-b-reads-cand-a-user',
    persona: 'cand_b',
    service: 'firestore',
    operation: 'get',
    path: '/users/cand_a',
    description: 'Candidat B bloqué sur les PII (email, téléphone, plan) de Candidat A',
    expectedAllow: false,
  },
  {
    id: 'rec-a-lists-users',
    persona: 'rec_a',
    service: 'firestore',
    operation: 'list',
    path: '/users',
    description: 'Recruteur A bloqué sur le listing global /users',
    expectedAllow: false,
  },
  {
    id: 'cand-a-escalates-role-to-recruiter',
    persona: 'cand_a',
    service: 'firestore',
    operation: 'update',
    path: '/users/cand_a',
    description: 'Candidat A bloqué sur la modification de role/planId/email sur /users/cand_a',
    expectedAllow: false,
  },
  {
    id: 'cand-a-creates-admin-doc',
    persona: 'cand_a',
    service: 'firestore',
    operation: 'create',
    path: '/admins/cand_a',
    description: 'Tout utilisateur client bloqué en écriture sur /admins/{id}',
    expectedAllow: false,
  },
  {
    id: 'admin-lists-users',
    persona: 'admin_1',
    service: 'firestore',
    operation: 'list',
    path: '/users',
    description: 'Administrateur autorisé à auditer /users',
    expectedAllow: true,
  },

  // 2. Profils candidats /candidateProfiles/{uid}
  {
    id: 'cand-b-gets-cand-a-profile',
    persona: 'cand_b',
    service: 'firestore',
    operation: 'get',
    path: '/candidateProfiles/cand_a',
    description: 'Candidat B bloqué sur la lecture du profil de Candidat A',
    expectedAllow: false,
  },
  {
    id: 'cand-b-lists-candidate-profiles',
    persona: 'cand_b',
    service: 'firestore',
    operation: 'list',
    path: '/candidateProfiles',
    description: 'Candidat B bloqué sur l’énumération /candidateProfiles',
    expectedAllow: false,
  },
  {
    id: 'rec-a-reads-candidate-profiles',
    persona: 'rec_a',
    service: 'firestore',
    operation: 'list',
    path: '/candidateProfiles',
    description: 'Recruteur A autorisé à consulter la CVthèque /candidateProfiles',
    expectedAllow: true,
  },

  // 3. Offres d'emploi /jobs/{jobId}
  {
    id: 'cand-a-creates-job',
    persona: 'cand_a',
    service: 'firestore',
    operation: 'create',
    path: '/jobs/job_rec_a',
    description: 'Candidat A bloqué pour publier une offre sur /jobs',
    expectedAllow: false,
  },
  {
    id: 'rec-b-updates-rec-a-job',
    persona: 'rec_b',
    service: 'firestore',
    operation: 'update',
    path: '/jobs/job_rec_a',
    description: 'Recruteur B bloqué pour modifier/supprimer une offre de Recruteur A',
    expectedAllow: false,
  },
  {
    id: 'cand-a-reads-draft-job-of-rec-a',
    persona: 'cand_a',
    service: 'firestore',
    operation: 'get',
    path: '/jobs/job_rec_a_draft',
    description: 'Candidat A bloqué pour lire un brouillon de Recruteur A',
    expectedAllow: false,
  },

  // 4. Candidatures /applications/{applicationId}
  {
    id: 'cand-b-reads-cand-a-application',
    persona: 'cand_b',
    service: 'firestore',
    operation: 'get',
    path: '/applications/app_cand_a',
    description: 'Candidat B bloqué sur la candidature de Candidat A',
    expectedAllow: false,
  },
  {
    id: 'rec-b-reads-rec-a-application',
    persona: 'rec_b',
    service: 'firestore',
    operation: 'get',
    path: '/applications/app_cand_a_for_rec_a',
    description: 'Recruteur B bloqué sur les candidatures destinées à Recruteur A',
    expectedAllow: false,
  },
  {
    id: 'cand-a-updates-own-application-status',
    persona: 'cand_a',
    service: 'firestore',
    operation: 'update',
    path: '/applications/app_cand_a',
    description: 'Candidat A bloqué pour passer sa candidature à Acceptée',
    expectedAllow: false,
  },
  {
    id: 'rec-a-updates-cand-a-application-status',
    persona: 'rec_a',
    service: 'firestore',
    operation: 'update',
    path: '/applications/app_cand_a_for_rec_a',
    description: 'Recruteur A autorisé à faire avancer le statut tant qu’il n’est pas terminal',
    expectedAllow: true,
  },

  // 5. Documents & Firebase Storage (protection des CV)
  {
    id: 'cand-b-reads-cand-a-firestore-doc',
    persona: 'cand_b',
    service: 'firestore',
    operation: 'get',
    path: '/users/cand_a/documents/cv_1',
    description: 'Candidat B bloqué sur /users/cand_a/documents/cv_1',
    expectedAllow: false,
  },
  {
    id: 'rec-a-reads-cand-a-private-vault-cv',
    persona: 'rec_a',
    service: 'storage',
    operation: 'get',
    path: '/cvs/cand_a/cv.pdf',
    description: 'Recruteur A bloqué sur le coffre-fort privé /cvs/cand_a/cv.pdf',
    expectedAllow: false,
  },
  {
    id: 'rec-b-reads-cand-a-application-cv-for-rec-a',
    persona: 'rec_b',
    service: 'storage',
    operation: 'get',
    path: '/application-cvs/rec_a/cand_a/cv.pdf',
    description: 'Recruteur B bloqué sur un CV de candidature envoyé à Recruteur A',
    expectedAllow: false,
  },
  {
    id: 'rec-a-reads-cand-a-application-cv-for-rec-a',
    persona: 'rec_a',
    service: 'storage',
    operation: 'get',
    path: '/application-cvs/rec_a/cand_a/cv.pdf',
    description: 'Recruteur A autorisé à lire le CV joint à une candidature qui lui est adressée',
    expectedAllow: true,
  },
  {
    id: 'cand-a-uploads-invalid-executable-to-storage',
    persona: 'cand_a',
    service: 'storage',
    operation: 'create',
    path: '/cvs/cand_a/malware.exe',
    description: 'Storage Rules bloque les types MIME non autorisés (>5 Mo ou non PDF/DOC/DOCX/TXT)',
    expectedAllow: false,
  },

  // 6. Abonnements & collections inconnues
  {
    id: 'rec-a-self-upgrades-subscription',
    persona: 'rec_a',
    service: 'firestore',
    operation: 'update',
    path: '/subscriptions/rec_a',
    description: 'Recruteur A bloqué sur la modification directe de /subscriptions/rec_a',
    expectedAllow: false,
  },
  {
    id: 'admin-updates-subscription',
    persona: 'admin_1',
    service: 'firestore',
    operation: 'update',
    path: '/subscriptions/rec_a',
    description: 'Administrateur autorisé à ajuster un abonnement sur /subscriptions/{uid}',
    expectedAllow: true,
  },
  {
    id: 'default-deny-unknown-collection',
    persona: 'cand_a',
    service: 'firestore',
    operation: 'get',
    path: '/internalSecrets/doc_1',
    description: 'Verrouillage global par défaut sur toute collection non déclarée',
    expectedAllow: false,
  },
];
