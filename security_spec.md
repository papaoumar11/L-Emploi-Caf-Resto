# Spécification de Sécurité Firestore & Storage — L'Emploi Café & Resto

## 1. Principe de Refus par Défaut, RBAC et Isolation des PII
- Tout accès non explicitement autorisé est bloqué via `match /{document=**} { allow read, write: if false; }` dans `firestore.rules` et `storage.rules`.
- Les rôles administrateurs ne peuvent **jamais** être attribués ou modifiés depuis le frontend (`allow write: if false` sur `/admins/{adminId}` ; `role` protégé sur `/users/{userId}` ; vérification serveur via `ADMIN_EMAILS` / custom claim `admin` après `verifyIdToken` + `email_verified == true`).
- Les données personnelles privées (`email`, `phone`, `planId`, `role`) résident dans `/users/{userId}`, accessibles uniquement au propriétaire (`request.auth.uid == userId`) ou à un administrateur vérifié.
- La CVthèque (`/candidateProfiles/{userId}`) exclut toute donnée de contact directe (`email`, `phone`) et n'est accessible en lecture qu'au propriétaire, aux recruteurs authentifiés (`role == 'recruiter'`) et aux administrateurs (jamais aux autres candidats ni au public).

## 2. Matrice d'Autorisation Firestore
| Collection | Lecture (`get` / `list`) | Création | Mise à jour | Suppression |
|---|---|---|---|---|
| `/admins/{adminId}` | Propriétaire ou Admin (`list`: Admin uniquement) | Interdit côté client | Interdit côté client | Interdit côté client |
| `/users/{userId}` | `get`: Propriétaire ou Admin (`list`: Admin uniquement) | Propriétaire (`role in ['candidate','recruiter']`, `planId == 'free'`) | Propriétaire (`uid`, `email`, `role`, `planId`, `createdAt` immuables) ou Admin | Propriétaire ou Admin |
| `/candidateProfiles/{userId}` | Propriétaire, Recruteur vérifié ou Admin | Propriétaire (`role == 'candidate'`) ou Admin | Propriétaire (`uid`, `createdAt` immuables) ou Admin | Propriétaire ou Admin |
| `/companies/{companyId}` | Public | Recruteur (`ownerId == uid`) ou Admin | Propriétaire Recruteur (`ownerId`, `createdAt` immuables) ou Admin | Propriétaire Recruteur ou Admin |
| `/jobs/{jobId}` | Public si `status == 'published'`, sinon Recruteur propriétaire ou Admin | Recruteur (`recruiterId == uid`, `views == 0`, `sponsored == false`) ou Admin | Recruteur propriétaire, Admin, ou `+1 views` authentifié sur offre publiée | Recruteur propriétaire ou Admin |
| `/applications/{applicationId}` | Candidat concerné, Recruteur concerné ou Admin | Candidat (`candidateId == uid`, `status == 'Nouvelle'`, offre publiée vérifiée via `get()`) | Recruteur concerné (`jobId`, `recruiterId`, `candidateId`, `createdAt` immuables) ou Admin | Candidat concerné ou Admin |
| `/users/{userId}/favorites/{jobId}` | Propriétaire ou Admin | Propriétaire | Interdit | Propriétaire ou Admin |
| `/users/{userId}/followingCompanies/{companyId}` | Propriétaire ou Admin | Propriétaire | Interdit | Propriétaire ou Admin |
| `/users/{userId}/documents/{docId}` | Propriétaire ou Admin | Propriétaire | Propriétaire | Propriétaire ou Admin |
| `/alerts/{alertId}` | Propriétaire (`userId == uid`) ou Admin | Propriétaire | Propriétaire | Propriétaire ou Admin |
| `/notifications/{notificationId}` | Destinataire (`userId == uid`) ou Admin | Authentifié (`senderId == uid`, `read == false`) | Destinataire (`read` uniquement) | Destinataire ou Admin |
| `/messages/{messageId}` | Expéditeur, Destinataire ou Admin | Authentifié (`senderId == uid`, `read == false`) | Destinataire (`read` uniquement) | Expéditeur ou Admin |
| `/reviews/{reviewId}` | Public si `targetType == 'company'`, authentifié si `candidate` | Authentifié (`authorId == uid`, `rating` 1..5) | Auteur ou Admin | Auteur ou Admin |
| `/subscriptions/{userId}` | `get`: Propriétaire ou Admin (`list`: Admin uniquement) | Propriétaire (`planId == 'free'`, `offerLimit == 1`) | Admin / Backend uniquement | Admin / Backend uniquement |

## 3. Matrice d'Autorisation Firebase Storage (`storage.rules`)
| Chemin | Lecture | Écriture / Suppression | Contraintes |
|---|---|---|---|
| `/cvs/{userId}/{fileName}` | Propriétaire (`uid == userId`) ou Admin vérifié | Propriétaire (`uid == userId`) | Taille ≤ 5 Mo, MIME PDF/DOC/DOCX/TXT uniquement, validé préalablement côté serveur (`/api/documents/validate` magic bytes) |
| `/application-cvs/{recruiterId}/{candidateId}/{fileName}` | Candidat (`uid == candidateId`), Recruteur cible (`uid == recruiterId`), ou Admin | Candidat (`uid == candidateId`) | Taille ≤ 5 Mo, MIME PDF/DOC/DOCX/TXT uniquement ; aucun tiers (Candidat B ou Recruteur B) ne peut y accéder |
