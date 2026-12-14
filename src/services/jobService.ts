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
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { resolveCityCoordinates } from '../data/moroccoLocations';
import {
  JobRecord,
  JobStatus,
  ContractType,
  FavoriteJobRecord,
  ReviewRecord,
  timestampToMillis,
} from './sharedTypes';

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

// --- OFFRES D'EMPLOI ---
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

// --- FAVORIS ---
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

// --- AVIS & RECOMMANDATIONS ---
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
