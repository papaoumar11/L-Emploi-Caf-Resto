import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  UserProfileRecord,
  UserRole,
  PlanId,
  CandidateProfileRecord,
  CompanyRecord,
  UserDocumentRecord,
  SubscriptionRecord,
} from './sharedTypes';

// --- USERS & SUBSCRIPTIONS ---
export async function getSubscription(uid: string): Promise<SubscriptionRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'subscriptions', uid));
    return snap.exists() ? (snap.data() as SubscriptionRecord) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `subscriptions/${uid}`);
  }
}

export async function ensureFreeSubscription(uid: string): Promise<SubscriptionRecord> {
  const existing = await getSubscription(uid);
  if (existing) return existing;
  try {
    await setDoc(doc(db, 'subscriptions', uid), {
      userId: uid,
      planId: 'free',
      status: 'active',
      offerLimit: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      userId: uid,
      planId: 'free',
      status: 'active',
      offerLimit: 1,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `subscriptions/${uid}`);
  }
}

export async function getUserRecord(uid: string): Promise<UserProfileRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfileRecord) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }
}

export async function ensureUserRecord(params: {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  phone?: string;
  city?: string;
  country?: string;
}): Promise<UserProfileRecord> {
  const existing = await getUserRecord(params.uid);
  if (existing) return existing;

  const newUser = {
    uid: params.uid,
    email: params.email,
    displayName: params.displayName || 'Utilisateur',
    phone: params.phone || '',
    role: params.role,
    city: params.city || 'Casablanca',
    country: params.country || 'Maroc',
    planId: 'free' as PlanId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', params.uid), newUser);
    if (params.role === 'recruiter') {
      await ensureFreeSubscription(params.uid);
    }
    const created = await getUserRecord(params.uid);
    return created || ({ ...newUser, createdAt: undefined, updatedAt: undefined } as UserProfileRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${params.uid}`);
  }
}

export async function updateUserRecord(
  uid: string,
  updates: Partial<Pick<UserProfileRecord, 'displayName' | 'phone' | 'city' | 'country'>>
): Promise<void> {
  const existing = await getUserRecord(uid);
  if (!existing) throw new Error('Compte introuvable.');
  try {
    await setDoc(doc(db, 'users', uid), {
      uid: existing.uid,
      email: existing.email,
      displayName: updates.displayName ?? existing.displayName,
      phone: updates.phone ?? existing.phone ?? '',
      role: existing.role,
      city: updates.city ?? existing.city ?? 'Casablanca',
      country: updates.country ?? existing.country ?? 'Maroc',
      planId: existing.planId,
      createdAt: existing.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

// --- CANDIDATE PROFILES ---
export async function getCandidateProfile(uid: string): Promise<CandidateProfileRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'candidateProfiles', uid));
    return snap.exists() ? (snap.data() as CandidateProfileRecord) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `candidateProfiles/${uid}`);
  }
}

export async function listCandidateProfiles(
  maxResults = 40,
  onlyOpenToWork = true
): Promise<CandidateProfileRecord[]> {
  try {
    const baseCollection = collection(db, 'candidateProfiles');
    const q = onlyOpenToWork
      ? query(baseCollection, where('openToWork', '==', true), limit(maxResults))
      : query(baseCollection, limit(maxResults));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CandidateProfileRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'candidateProfiles');
  }
}

export async function upsertCandidateProfile(
  uid: string,
  data: Omit<CandidateProfileRecord, 'uid' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const existing = await getCandidateProfile(uid);
  try {
    await setDoc(doc(db, 'candidateProfiles', uid), {
      uid,
      displayName: data.displayName.slice(0, 120),
      jobTitle: data.jobTitle.slice(0, 120),
      bio: (data.bio || '').slice(0, 4000),
      city: (data.city || 'Casablanca').slice(0, 100),
      country: (data.country || 'Maroc').slice(0, 100),
      experienceYears: Number(data.experienceYears ?? 0),
      skills: (data.skills || []).slice(0, 40),
      cvFileName: (data.cvFileName ?? existing?.cvFileName ?? '').slice(0, 200),
      cvStoragePath: (data.cvStoragePath ?? existing?.cvStoragePath ?? '').slice(0, 500),
      cvSummary: (data.cvSummary || '').slice(0, 10000),
      openToWork: Boolean(data.openToWork),
      createdAt: existing?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `candidateProfiles/${uid}`);
  }
}

// --- COMPANIES ---
export async function getCompany(companyId: string): Promise<CompanyRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'companies', companyId));
    return snap.exists() ? ({ id: snap.id, ...snap.data() } as CompanyRecord) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `companies/${companyId}`);
  }
}

export async function listCompanies(maxResults = 30): Promise<CompanyRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'companies'), limit(maxResults)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as CompanyRecord));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'companies');
  }
}

export async function upsertCompany(
  ownerId: string,
  data: Omit<CompanyRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const existing = await getCompany(ownerId);
  try {
    await setDoc(doc(db, 'companies', ownerId), {
      ownerId,
      name: data.name.slice(0, 160),
      sector: (data.sector || 'Restauration & Hôtellerie').slice(0, 100),
      city: (data.city || 'Casablanca').slice(0, 100),
      country: (data.country || 'Maroc').slice(0, 100),
      size: (data.size || '10-50 employés').slice(0, 60),
      description: (data.description || '').slice(0, 5000),
      website: (data.website || '').slice(0, 300),
      createdAt: existing?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `companies/${ownerId}`);
  }
}

export async function isFollowingCompany(uid: string, companyId: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'followingCompanies', companyId));
    return snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}/followingCompanies/${companyId}`);
  }
}

export async function toggleFollowCompany(
  uid: string,
  companyId: string,
  companyName: string
): Promise<boolean> {
  const ref = doc(db, 'users', uid, 'followingCompanies', companyId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await deleteDoc(ref);
      return false;
    }
    await setDoc(ref, {
      companyId,
      companyName: companyName.slice(0, 160),
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/followingCompanies/${companyId}`);
  }
}

// --- DOCUMENTS (CV, LETTRES, CERTIFICATS) ---
export async function listUserDocuments(uid: string): Promise<UserDocumentRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'documents'), limit(30)));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as UserDocumentRecord))
      .sort((a, b) => {
        const bm = typeof b.updatedAt?.toMillis === 'function' ? b.updatedAt.toMillis() : 0;
        const am = typeof a.updatedAt?.toMillis === 'function' ? a.updatedAt.toMillis() : 0;
        return bm - am;
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}/documents`);
  }
}

export async function addUserDocument(
  uid: string,
  docData: Omit<UserDocumentRecord, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'users', uid, 'documents'), {
      name: docData.name.slice(0, 200),
      docType: docData.docType,
      mimeType: docData.mimeType.slice(0, 120),
      sizeBytes: Math.min(5242880, Math.max(1, Number(docData.sizeBytes))),
      storagePath: (docData.storagePath || '').slice(0, 500),
      contentText: (docData.contentText || '').slice(0, 25000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${uid}/documents`);
  }
}

export async function deleteUserDocument(uid: string, docId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'documents', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/documents/${docId}`);
  }
}
