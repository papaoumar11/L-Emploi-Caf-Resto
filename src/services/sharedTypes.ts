import { Timestamp } from 'firebase/firestore';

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
