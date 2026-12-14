import {
  User,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth, googleProvider, authPersistenceReady } from '../lib/firebase';
import { apiGetAuthed } from './apiClient';
import { ensureUserRecord, getUserRecord } from './userService';
import { UserProfileRecord, UserRole } from './sharedTypes';

export interface VerifiedSessionInfo {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  isAdmin: boolean;
}

export function formatFirebaseAuthErrorFr(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Adresse e-mail ou mot de passe incorrect.';
    case 'auth/email-already-in-use':
      return 'Cette adresse e-mail est déjà associée à un compte.';
    case 'auth/weak-password':
      return 'Le mot de passe doit contenir au moins 6 caractères.';
    case 'auth/invalid-email':
      return "Le format de l'adresse e-mail est invalide.";
    case 'auth/too-many-requests':
      return 'Trop de tentatives. Veuillez réessayer dans quelques minutes.';
    case 'auth/network-request-failed':
      return 'Connexion réseau impossible. Vérifiez votre accès Internet et réessayez.';
    case 'auth/operation-not-allowed':
      return "La méthode de connexion par e-mail/mot de passe doit être activée dans Firebase Console (Authentication > Sign-in method), ou utilisez Google.";
    case 'auth/popup-closed-by-user':
      return 'Fenêtre de connexion Google fermée avant la fin.';
    case 'auth/popup-blocked':
      return 'La fenêtre Google a été bloquée par votre navigateur. Autorisez les popups pour continuer.';
    default:
      return err instanceof Error ? err.message : 'Erreur d’authentification.';
  }
}

export async function loginWithEmailService(
  email: string,
  password: string
): Promise<{ user: User; profile: UserProfileRecord | null }> {
  await authPersistenceReady;
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  const profile = await getUserRecord(cred.user.uid);
  return { user: cred.user, profile };
}

export async function registerWithEmailService(params: {
  email: string;
  password: string;
  displayName: string;
  role: UserRole;
  city?: string;
  country?: string;
  phone?: string;
}): Promise<{ user: User; profile: UserProfileRecord }> {
  await authPersistenceReady;
  const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
  await updateProfile(cred.user, { displayName: params.displayName.trim() });
  try {
    await sendEmailVerification(cred.user);
  } catch {
    // Ne pas bloquer l'inscription si la limite d'envoi email est atteinte
  }
  const profile = await ensureUserRecord({
    uid: cred.user.uid,
    email: cred.user.email || params.email.trim(),
    displayName: params.displayName.trim(),
    role: params.role,
    city: params.city,
    country: params.country,
    phone: params.phone,
  });
  return { user: cred.user, profile };
}

export async function loginWithGoogleService(
  preferredRole: UserRole = 'candidate'
): Promise<{ user: User; profile: UserProfileRecord }> {
  await authPersistenceReady;
  const cred = await signInWithPopup(auth, googleProvider);
  const profile = await ensureUserRecord({
    uid: cred.user.uid,
    email: cred.user.email || '',
    displayName: cred.user.displayName || cred.user.email?.split('@')[0] || 'Utilisateur',
    role: preferredRole,
  });
  return { user: cred.user, profile };
}

export async function resetPasswordService(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmailService(): Promise<void> {
  if (auth.currentUser && !auth.currentUser.emailVerified) {
    await sendEmailVerification(auth.currentUser);
  }
}

export async function logoutService(): Promise<void> {
  await signOut(auth);
}

export async function fetchServerVerifiedSession(user: User): Promise<VerifiedSessionInfo> {
  const token = await user.getIdToken();
  return apiGetAuthed<VerifiedSessionInfo>('/api/auth/session', token);
}
