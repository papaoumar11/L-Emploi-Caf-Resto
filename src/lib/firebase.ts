import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { getDatabase, Database } from 'firebase/database';
import { getStorage } from 'firebase/storage';
import bundledFirebaseConfig from '../../firebase-applet-config.json';

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY?.trim() || bundledFirebaseConfig.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || bundledFirebaseConfig.authDomain,
  projectId: env.VITE_FIREBASE_PROJECT_ID?.trim() || bundledFirebaseConfig.projectId,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || bundledFirebaseConfig.storageBucket,
  messagingSenderId:
    env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || bundledFirebaseConfig.messagingSenderId,
  appId: env.VITE_FIREBASE_APP_ID?.trim() || bundledFirebaseConfig.appId,
  firestoreDatabaseId:
    env.VITE_FIREBASE_FIRESTORE_DATABASE_ID?.trim() || bundledFirebaseConfig.firestoreDatabaseId,
  databaseURL: env.VITE_FIREBASE_DATABASE_URL?.trim() || '',
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Persistance explicite de session avec repli automatique en session si stockage bloqué
export const authPersistenceReady = setPersistence(auth, browserLocalPersistence).catch(() =>
  setPersistence(auth, browserSessionPersistence).catch(() => undefined)
);

export const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);

export const storage = getStorage(app);

// Realtime Database activée uniquement si VITE_FIREBASE_DATABASE_URL est défini
export const rtdb: Database | null = firebaseConfig.databaseURL
  ? getDatabase(app, firebaseConfig.databaseURL)
  : null;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string;
    email?: string | null;
    emailVerified?: boolean;
    isAnonymous?: boolean;
    tenantId?: string | null;
    providerInfo: Array<{
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }>;
  };
}

export function formatFirebaseErrorFr(error: unknown): string {
  const code = (error as { code?: string })?.code || '';
  const rawMessage = error instanceof Error ? error.message : String(error);

  if (code === 'permission-denied' || rawMessage.includes('PERMISSION_DENIED')) {
    return 'Accès refusé : vous n’avez pas les autorisations nécessaires pour cette action.';
  }
  if (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    rawMessage.includes('client is offline') ||
    rawMessage.includes('network-request-failed')
  ) {
    return 'Connexion réseau lente ou indisponible. Vérifiez votre accès Internet et réessayez.';
  }
  if (code === 'resource-exhausted' || rawMessage.includes('Quota exceeded')) {
    return 'Limite temporaire de requêtes atteinte. Veuillez réessayer dans quelques instants.';
  }
  if (code === 'not-found') {
    return 'La ressource demandée est introuvable.';
  }
  return rawMessage || 'Une erreur inattendue est survenue.';
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const friendlyMessage = formatFirebaseErrorFr(error);
  const errInfo: FirestoreErrorInfo = {
    error: friendlyMessage,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(friendlyMessage);
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      return false;
    }
    return true;
  }
}
