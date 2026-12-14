# Spécification de Sécurité Firestore — L'Emploi Café & Resto

## 1. Principe de Refus par Défaut et Isolation des PII
- Tout accès non explicitement autorisé est bloqué via `match /{document=**} { allow read, write: if false; }`.
- Les données personnelles privées (`email`, `phone`, `planId`) résident exclusivement dans `/users/{userId}`, accessibles uniquement au propriétaire authentifié (`request.auth.uid == userId`).
- Les profils candidats consultables par les recruteurs (`/candidateProfiles/{userId}`) excluent toute donnée de contact directe (`email`, `phone`) et requièrent une authentification.

## 2. Matrice d'Autorisation
| Collection | Lecture (`get` / `list`) | Création | Mise à jour | Suppression |
|---|---|---|---|---|
| `/users/{userId}` | Propriétaire uniquement | Propriétaire (`planId == 'free'`) | Propriétaire (`uid`, `createdAt`, `planId` immuables) | Propriétaire |
| `/candidateProfiles/{userId}` | Utilisateur authentifié | Propriétaire | Propriétaire (`uid`, `createdAt` immuables) | Propriétaire |
| `/companies/{companyId}` | Public | Authentifié (`ownerId == uid`) | Propriétaire (`ownerId`, `createdAt` immuables) | Propriétaire |
| `/jobs/{jobId}` | Public si `status == 'published'`, sinon `recruiterId == uid` | Authentifié (`recruiterId == uid`, `views == 0`, `sponsored == false`) | Propriétaire (`recruiterId`) ou incrément `+1` de `views` par utilisateur authentifié sur offre publiée | Propriétaire (`recruiterId`) |
| `/applications/{applicationId}` | `candidateId == uid` ou `recruiterId == uid` | Candidat (`candidateId == uid`, `status == 'Nouvelle'`) | Recruteur (`recruiterId == uid`, champs d'identité immuables) | Candidat (`candidateId == uid`) |
| `/users/{userId}/favorites/{jobId}` | Propriétaire | Propriétaire | Propriétaire | Propriétaire |
| `/users/{userId}/followingCompanies/{companyId}` | Propriétaire | Propriétaire | Propriétaire | Propriétaire |
| `/users/{userId}/documents/{docId}` | Propriétaire | Propriétaire | Propriétaire | Propriétaire |
| `/alerts/{alertId}` | Propriétaire (`userId == uid`) | Authentifié (`userId == uid`) | Propriétaire (`userId`, `createdAt` immuables) | Propriétaire (`userId == uid`) |
| `/notifications/{notificationId}` | Destinataire (`userId == uid`) | Authentifié (`senderId == uid`, `read == false`) | Destinataire (`read` uniquement) | Destinataire (`userId == uid`) |
| `/messages/{messageId}` | Expéditeur ou Destinataire | Authentifié (`senderId == uid`, `read == false`) | Destinataire (`read` uniquement) | Expéditeur (`senderId == uid`) |
| `/reviews/{reviewId}` | Public si `targetType == 'company'`, authentifié si `candidate` | Authentifié (`authorId == uid`, `rating` 1..5) | Auteur (`authorId == uid`) | Auteur (`authorId == uid`) |
| `/subscriptions/{userId}` | Propriétaire (`userId == uid`) | Propriétaire (`planId == 'free'`, `offerLimit == 1`) | Interdit côté client (géré via webhook/serveur) | Interdit côté client |
