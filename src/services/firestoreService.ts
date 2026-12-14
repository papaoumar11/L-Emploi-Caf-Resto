import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  increment,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { resolveCityCoordinates } from '../data/moroccoLocations';

export type UserRole = 'candidate' | 'recruiter';
export type PlanId = 'free' | 'pro' | 'premium';
export type JobStatus = 'published' | 'draft' | 'closed';
export type ContractType = 'CDI' | 'CDD' | 'Stage' | 'Freelance' | 'Saisonnier';
export type ApplicationStatus =
  | 'Nouvelle'
  | "En cours d'examen"
  | 'Présélectionnée'
  | 'Entretien'
  | 'Acceptée'
  | 'Refusée';

export interface UserProfileRecord {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  role: UserRole;
  city?: string;
  country?: string;
  planId: PlanId;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CandidateProfileRecord {
  uid: string;
  displayName: string;
  jobTitle: string;
  bio?: string;
  city: string;
  country: string;
  experienceYears?: number;
  skills: string[];
  cvFileName?: string;
  cvStoragePath?: string;
  cvSummary?: string;
  openToWork: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CompanyRecord {
  id: string;
  ownerId: string;
  name: string;
  sector: string;
  city: string;
  country: string;
  size?: string;
  description?: string;
  website?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface JobRecord {
  id: string;
  title: string;
  companyId: string;
  companyName: string;
  recruiterId: string;
  description: string;
  requirements?: string;
  sector: string;
  establishmentType: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
  contractType: ContractType;
  workSchedule: string;
  experienceLevel: string;
  salaryMin: number;
  salaryMax: number;
  salaryDisplay: string;
  currency: string;
  status: JobStatus;
  urgent: boolean;
  sponsored: boolean;
  views: number;
  deadline?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ApplicationHistoryStep {
  step: string;
  date: string;
  status: ApplicationStatus;
}

export interface ApplicationRecord {
  id: string;
  jobId: string;
  jobTitle: string;
  companyId: string;
  companyName: string;
  recruiterId: string;
  candidateId: string;
  candidateName: string;
  coverLetter: string;
  cvFileName?: string;
  cvStoragePath?: string;
  status: ApplicationStatus;
  statusHistory: ApplicationHistoryStep[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FavoriteJobRecord {
  id: string;
  jobId: string;
  title: string;
  companyName: string;
  city: string;
  country: string;
  salaryDisplay: string;
  contractType: string;
  workSchedule?: string;
  createdAt?: Timestamp;
}

export interface UserDocumentRecord {
  id: string;
  name: string;
  docType: 'cv' | 'cover_letter' | 'certificate';
  mimeType: string;
  sizeBytes: number;
  storagePath?: string;
  contentText?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface JobAlertRecord {
  id: string;
  userId: string;
  email: string;
  keyword: string;
  city: string;
  country: string;
  frequency: 'Immédiate' | 'Quotidienne' | 'Hebdomadaire';
  active: boolean;
  unsubscribeToken: string;
  lastSentAt?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  senderId: string;
  title: string;
  message: string;
  type: 'application' | 'message' | 'alert' | 'system';
  read: boolean;
  link: string;
  createdAt?: Timestamp;
}

export interface MessageRecord {
  id: string;
  senderId: string;
  recipientId: string;
  senderName: string;
  recipientName: string;
  jobId?: string;
  body: string;
  read: boolean;
  createdAt?: Timestamp;
}

export interface ReviewRecord {
  id: string;
  targetType: 'company' | 'candidate';
  targetId: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  rating: number;
  comment: string;
  createdAt?: Timestamp;
}

export interface SubscriptionRecord {
  userId: string;
  planId: PlanId;
  status: 'active' | 'pending' | 'canceled';
  offerLimit: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export function timestampToMillis(ts?: Timestamp | null): number {
  if (!ts) return 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  return 0;
}

export function formatRelativeDateFr(ts?: Timestamp | null): string {
  const ms = timestampToMillis(ts);
  if (!ms) return "À l'instant";
  const diffMin = Math.floor((Date.now() - ms) / 60000);
  if (diffMin < 1) return "À l'instant";
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Il y a ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Hier';
  if (diffDays < 30) return `Il y a ${diffDays} jours`;
  return new Date(ms).toLocaleDateString('fr-FR');
}

// --- USERS & ROLE PROFILES ---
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

export async function listCandidateProfiles(maxResults = 40): Promise<CandidateProfileRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'candidateProfiles'), limit(maxResults)));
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
      cvFileName: (data.cvFileName || '').slice(0, 200),
      cvStoragePath: (data.cvStoragePath || '').slice(0, 500),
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

// --- JOBS ---
export async function listPublishedJobs(maxResults = 100): Promise<JobRecord[]> {
  try {
    const q = query(
      collection(db, 'jobs'),
      where('status', '==', 'published'),
      limit(maxResults)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as JobRecord))
      .sort((a, b) => {
        if (a.sponsored !== b.sponsored) return a.sponsored ? -1 : 1;
        return timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt);
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'jobs');
  }
}

export async function listRecruiterJobs(recruiterId: string): Promise<JobRecord[]> {
  try {
    const q = query(
      collection(db, 'jobs'),
      where('recruiterId', '==', recruiterId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as JobRecord))
      .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'jobs');
  }
}

export async function getJobById(jobId: string): Promise<JobRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'jobs', jobId));
    return snap.exists() ? ({ id: snap.id, ...snap.data() } as JobRecord) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `jobs/${jobId}`);
  }
}

export async function incrementJobViews(jobId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'jobs', jobId), { views: increment(1) });
  } catch {
    // Ignorer silencieusement si non connecté (les règles exigent une session)
  }
}

export interface CreateOrUpdateJobInput {
  title: string;
  companyId: string;
  companyName: string;
  recruiterId: string;
  description: string;
  requirements?: string;
  sector: string;
  establishmentType: string;
  city: string;
  country: string;
  contractType: ContractType;
  workSchedule: string;
  experienceLevel: string;
  salaryMin: number;
  salaryMax: number;
  salaryDisplay: string;
  currency?: string;
  status: JobStatus;
  urgent: boolean;
  deadline?: string;
}

export async function createJob(input: CreateOrUpdateJobInput): Promise<string> {
  const coords = resolveCityCoordinates(input.city, input.country);
  try {
    const docRef = await addDoc(collection(db, 'jobs'), {
      title: input.title.trim().slice(0, 180),
      companyId: input.companyId,
      companyName: input.companyName.trim().slice(0, 160),
      recruiterId: input.recruiterId,
      description: input.description.trim().slice(0, 10000),
      requirements: (input.requirements || '').trim().slice(0, 5000),
      sector: input.sector,
      establishmentType: input.establishmentType,
      city: input.city.trim().slice(0, 100),
      country: (input.country || 'Maroc').trim().slice(0, 100),
      lat: coords.lat,
      lng: coords.lng,
      contractType: input.contractType,
      workSchedule: input.workSchedule || 'Temps plein',
      experienceLevel: input.experienceLevel || '1 à 3 ans',
      salaryMin: Math.max(0, Number(input.salaryMin || 0)),
      salaryMax: Math.max(Number(input.salaryMin || 0), Number(input.salaryMax || 0)),
      salaryDisplay: input.salaryDisplay.trim().slice(0, 100) || 'Selon profil',
      currency: input.currency || 'MAD',
      status: input.status,
      urgent: Boolean(input.urgent),
      sponsored: false,
      views: 0,
      deadline: input.deadline || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'jobs');
  }
}

export async function updateJob(
  jobId: string,
  existingJob: JobRecord,
  updates: Partial<CreateOrUpdateJobInput>
): Promise<void> {
  const nextCity = updates.city ?? existingJob.city;
  const nextCountry = updates.country ?? existingJob.country;
  const coords = resolveCityCoordinates(nextCity, nextCountry);
  try {
    await setDoc(doc(db, 'jobs', jobId), {
      title: (updates.title ?? existingJob.title).trim().slice(0, 180),
      companyId: existingJob.companyId,
      companyName: (updates.companyName ?? existingJob.companyName).trim().slice(0, 160),
      recruiterId: existingJob.recruiterId,
      description: (updates.description ?? existingJob.description).trim().slice(0, 10000),
      requirements: (updates.requirements ?? existingJob.requirements ?? '').trim().slice(0, 5000),
      sector: updates.sector ?? existingJob.sector,
      establishmentType: updates.establishmentType ?? existingJob.establishmentType,
      city: nextCity.trim().slice(0, 100),
      country: nextCountry.trim().slice(0, 100),
      lat: coords.lat,
      lng: coords.lng,
      contractType: updates.contractType ?? existingJob.contractType,
      workSchedule: updates.workSchedule ?? existingJob.workSchedule,
      experienceLevel: updates.experienceLevel ?? existingJob.experienceLevel,
      salaryMin: Math.max(0, Number(updates.salaryMin ?? existingJob.salaryMin)),
      salaryMax: Math.max(
        Number(updates.salaryMin ?? existingJob.salaryMin),
        Number(updates.salaryMax ?? existingJob.salaryMax)
      ),
      salaryDisplay: (updates.salaryDisplay ?? existingJob.salaryDisplay).slice(0, 100),
      currency: updates.currency ?? existingJob.currency,
      status: updates.status ?? existingJob.status,
      urgent: updates.urgent ?? existingJob.urgent,
      sponsored: existingJob.sponsored,
      views: existingJob.views,
      deadline: updates.deadline ?? existingJob.deadline ?? '',
      createdAt: existingJob.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `jobs/${jobId}`);
  }
}

export async function deleteJob(jobId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'jobs', jobId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `jobs/${jobId}`);
  }
}

// --- APPLICATIONS ---
export async function applyToJob(params: {
  job: JobRecord;
  candidateId: string;
  candidateName: string;
  coverLetter: string;
  cvFileName?: string;
  cvStoragePath?: string;
}): Promise<string> {
  try {
    const existingApps = await listCandidateApplications(params.candidateId);
    const duplicate = existingApps.find((a) => a.jobId === params.job.id);
    if (duplicate) {
      throw new Error('Vous avez déjà postulé à cette offre.');
    }

    const todayLabel = new Date().toLocaleDateString('fr-FR');
    const docRef = await addDoc(collection(db, 'applications'), {
      jobId: params.job.id,
      jobTitle: params.job.title.slice(0, 180),
      companyId: params.job.companyId,
      companyName: params.job.companyName.slice(0, 160),
      recruiterId: params.job.recruiterId,
      candidateId: params.candidateId,
      candidateName: params.candidateName.slice(0, 120),
      coverLetter: params.coverLetter.trim().slice(0, 8000),
      cvFileName: (params.cvFileName || '').slice(0, 200),
      cvStoragePath: (params.cvStoragePath || '').slice(0, 500),
      status: 'Nouvelle' as ApplicationStatus,
      statusHistory: [
        {
          step: 'Candidature envoyée',
          date: todayLabel,
          status: 'Nouvelle',
        },
      ],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await createNotification({
      userId: params.job.recruiterId,
      senderId: params.candidateId,
      title: 'Nouvelle candidature reçue',
      message: `${params.candidateName} a postulé à l'offre "${params.job.title}".`,
      type: 'application',
      link: '/companies',
    });

    return docRef.id;
  } catch (err) {
    if (err instanceof Error && err.message.includes('déjà postulé')) throw err;
    handleFirestoreError(err, OperationType.CREATE, 'applications');
  }
}

export async function listCandidateApplications(candidateId: string): Promise<ApplicationRecord[]> {
  try {
    const q = query(
      collection(db, 'applications'),
      where('candidateId', '==', candidateId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as ApplicationRecord))
      .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'applications');
  }
}

export async function listRecruiterApplications(recruiterId: string): Promise<ApplicationRecord[]> {
  try {
    const q = query(
      collection(db, 'applications'),
      where('recruiterId', '==', recruiterId),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as ApplicationRecord))
      .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'applications');
  }
}

export async function updateApplicationStatus(
  app: ApplicationRecord,
  newStatus: ApplicationStatus
): Promise<void> {
  const todayLabel = new Date().toLocaleDateString('fr-FR');
  const nextHistory: ApplicationHistoryStep[] = [
    ...(app.statusHistory || []),
    {
      step: `Statut mis à jour : ${newStatus}`,
      date: todayLabel,
      status: newStatus,
    },
  ].slice(-25);

  try {
    await setDoc(doc(db, 'applications', app.id), {
      jobId: app.jobId,
      jobTitle: app.jobTitle,
      companyId: app.companyId,
      companyName: app.companyName,
      recruiterId: app.recruiterId,
      candidateId: app.candidateId,
      candidateName: app.candidateName,
      coverLetter: app.coverLetter,
      cvFileName: app.cvFileName || '',
      status: newStatus,
      statusHistory: nextHistory,
      createdAt: app.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await createNotification({
      userId: app.candidateId,
      senderId: app.recruiterId,
      title: `Candidature "${app.jobTitle}"`,
      message: `${app.companyName} a passé votre candidature au statut : ${newStatus}.`,
      type: 'application',
      link: '/candidates',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `applications/${app.id}`);
  }
}

// --- FAVORITES ---
export async function listFavoriteJobs(uid: string): Promise<FavoriteJobRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'favorites'), limit(100)));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as FavoriteJobRecord))
      .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}/favorites`);
  }
}

export async function addFavoriteJob(uid: string, job: JobRecord): Promise<void> {
  try {
    await setDoc(doc(db, 'users', uid, 'favorites', job.id), {
      jobId: job.id,
      title: job.title.slice(0, 180),
      companyName: job.companyName.slice(0, 160),
      city: job.city.slice(0, 100),
      country: job.country.slice(0, 100),
      salaryDisplay: job.salaryDisplay.slice(0, 100),
      contractType: job.contractType,
      workSchedule: job.workSchedule,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${uid}/favorites/${job.id}`);
  }
}

export async function removeFavoriteJob(uid: string, jobId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'favorites', jobId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/favorites/${jobId}`);
  }
}

// --- DOCUMENTS (CV, LETTRES, CERTIFICATS) ---
export async function listUserDocuments(uid: string): Promise<UserDocumentRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'documents'), limit(30)));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as UserDocumentRecord))
      .sort((a, b) => timestampToMillis(b.updatedAt) - timestampToMillis(a.updatedAt));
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

// --- ALERTS ---
export async function listUserAlerts(uid: string): Promise<JobAlertRecord[]> {
  try {
    const q = query(collection(db, 'alerts'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as JobAlertRecord))
      .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'alerts');
  }
}

export async function createJobAlert(params: {
  userId: string;
  email: string;
  keyword: string;
  city: string;
  country?: string;
  frequency: 'Immédiate' | 'Quotidienne' | 'Hebdomadaire';
}): Promise<{ id: string; unsubscribeToken: string }> {
  const unsubscribeToken =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  try {
    const ref = await addDoc(collection(db, 'alerts'), {
      userId: params.userId,
      email: params.email.trim().slice(0, 200),
      keyword: (params.keyword || 'Tous les postes').trim().slice(0, 160),
      city: (params.city || 'Toutes les villes').trim().slice(0, 100),
      country: (params.country || 'Maroc').trim().slice(0, 100),
      frequency: params.frequency,
      active: true,
      unsubscribeToken,
      lastSentAt: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: ref.id, unsubscribeToken };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'alerts');
  }
}

export async function toggleAlertActive(alert: JobAlertRecord): Promise<void> {
  try {
    await setDoc(doc(db, 'alerts', alert.id), {
      userId: alert.userId,
      email: alert.email,
      keyword: alert.keyword,
      city: alert.city,
      country: alert.country,
      frequency: alert.frequency,
      active: !alert.active,
      unsubscribeToken: alert.unsubscribeToken,
      lastSentAt: alert.lastSentAt || '',
      createdAt: alert.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `alerts/${alert.id}`);
  }
}

export async function deleteJobAlert(alertId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'alerts', alertId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `alerts/${alertId}`);
  }
}

// --- NOTIFICATIONS ---
export async function listUserNotifications(uid: string): Promise<NotificationRecord[]> {
  try {
    const q = query(collection(db, 'notifications'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as NotificationRecord))
      .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'notifications');
  }
}

export async function createNotification(params: {
  userId: string;
  senderId: string;
  title: string;
  message: string;
  type: 'application' | 'message' | 'alert' | 'system';
  link: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'notifications'), {
      userId: params.userId,
      senderId: params.senderId,
      title: params.title.slice(0, 180),
      message: params.message.slice(0, 2000),
      type: params.type,
      read: false,
      link: params.link.slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'notifications');
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

// --- DIRECT MESSAGES ---
export async function sendMessageToUser(params: {
  senderId: string;
  recipientId: string;
  senderName: string;
  recipientName: string;
  jobId?: string;
  body: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'messages'), {
      senderId: params.senderId,
      recipientId: params.recipientId,
      senderName: params.senderName.slice(0, 120),
      recipientName: params.recipientName.slice(0, 120),
      jobId: params.jobId || '',
      body: params.body.trim().slice(0, 4000),
      read: false,
      createdAt: serverTimestamp(),
    });

    await createNotification({
      userId: params.recipientId,
      senderId: params.senderId,
      title: `Nouveau message de ${params.senderName}`,
      message: params.body.trim().slice(0, 180),
      type: 'message',
      link: '/candidates',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'messages');
  }
}

export async function listReceivedMessages(uid: string): Promise<MessageRecord[]> {
  try {
    const q = query(collection(db, 'messages'), where('recipientId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as MessageRecord))
      .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'messages');
  }
}

// --- REVIEWS ---
export async function listReviews(
  targetType: 'company' | 'candidate',
  targetId: string
): Promise<ReviewRecord[]> {
  try {
    const q = query(
      collection(db, 'reviews'),
      where('targetId', '==', targetId),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as ReviewRecord))
      .filter((r) => r.targetType === targetType)
      .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reviews');
  }
}

export async function createReview(params: {
  targetType: 'company' | 'candidate';
  targetId: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  rating: number;
  comment: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'reviews'), {
      targetType: params.targetType,
      targetId: params.targetId,
      authorId: params.authorId,
      authorName: params.authorName.slice(0, 120),
      authorRole: params.authorRole.slice(0, 80),
      rating: Math.min(5, Math.max(1, Math.round(params.rating))),
      comment: params.comment.trim().slice(0, 2000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'reviews');
  }
}

// --- SUBSCRIPTIONS ---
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
