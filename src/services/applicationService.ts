import {
  collection,
  doc,
  getDocs,
  addDoc,
  updateDoc,
  query,
  where,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  JobRecord,
  ApplicationRecord,
  ApplicationStatus,
  ApplicationHistoryStep,
  timestampToMillis,
} from './sharedTypes';
import { createNotification } from './notificationService';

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
    // updateDoc ne modifie que status/statusHistory/updatedAt et préserve intact cvStoragePath/cvFileName/createdAt
    await updateDoc(doc(db, 'applications', app.id), {
      status: newStatus,
      statusHistory: nextHistory,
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
