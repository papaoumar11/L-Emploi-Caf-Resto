import React, { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import {
  UserProfileRecord,
  UserRole,
  getUserRecord,
  ensureUserRecord,
  updateUserRecord,
  listUserNotifications,
} from '../services/firestoreService';

interface AuthContextType {
  firebaseUser: User | null;
  userProfile: UserProfileRecord | null;
  loading: boolean;
  unreadNotificationsCount: number;
  refreshProfile: () => Promise<void>;
  refreshNotificationsCount: () => Promise<void>;
  signInWithGoogle: (preferredRole?: UserRole) => Promise<UserProfileRecord>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (params: {
    email: string;
    password: string;
    displayName: string;
    role: UserRole;
    city?: string;
    country?: string;
    phone?: string;
  }) => Promise<UserProfileRecord>;
  resetPassword: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  switchRole: (role: UserRole) => Promise<void>;
  logout: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);

  const loadProfileAndCounts = useCallback(async (user: User | null) => {
    if (!user) {
      setUserProfile(null);
      setUnreadNotificationsCount(0);
      return;
    }
    try {
      let profile = await getUserRecord(user.uid);
      if (!profile) {
        profile = await ensureUserRecord({
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || user.email?.split('@')[0] || 'Utilisateur',
          role: 'candidate',
        });
      }
      setUserProfile(profile);
      const notifs = await listUserNotifications(user.uid);
      setUnreadNotificationsCount(notifs.filter((n) => !n.read).length);
    } catch (err) {
      console.error('Failed loading user profile:', err);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      await loadProfileAndCounts(user);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [loadProfileAndCounts]);

  const refreshProfile = useCallback(async () => {
    await loadProfileAndCounts(auth.currentUser);
  }, [loadProfileAndCounts]);

  const refreshNotificationsCount = useCallback(async () => {
    if (!auth.currentUser) {
      setUnreadNotificationsCount(0);
      return;
    }
    try {
      const notifs = await listUserNotifications(auth.currentUser.uid);
      setUnreadNotificationsCount(notifs.filter((n) => !n.read).length);
    } catch {
      // Ignore transient errors
    }
  }, []);

  const signInWithGoogle = async (preferredRole: UserRole = 'candidate') => {
    const cred = await signInWithPopup(auth, googleProvider);
    const profile = await ensureUserRecord({
      uid: cred.user.uid,
      email: cred.user.email || '',
      displayName: cred.user.displayName || cred.user.email?.split('@')[0] || 'Utilisateur',
      role: preferredRole,
    });
    setUserProfile(profile);
    return profile;
  };

  const loginWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const registerWithEmail = async (params: {
    email: string;
    password: string;
    displayName: string;
    role: UserRole;
    city?: string;
    country?: string;
    phone?: string;
  }) => {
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
    setUserProfile(profile);
    return profile;
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerificationEmail = async () => {
    if (auth.currentUser && !auth.currentUser.emailVerified) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const switchRole = async (role: UserRole) => {
    if (!auth.currentUser) return;
    await updateUserRecord(auth.currentUser.uid, { role });
    await refreshProfile();
  };

  const logout = async () => {
    await signOut(auth);
    setUserProfile(null);
    setUnreadNotificationsCount(0);
  };

  const getIdToken = async (): Promise<string | null> => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        userProfile,
        loading,
        unreadNotificationsCount,
        refreshProfile,
        refreshNotificationsCount,
        signInWithGoogle,
        loginWithEmail,
        registerWithEmail,
        resetPassword,
        resendVerificationEmail,
        switchRole,
        logout,
        getIdToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth doit être utilisé dans un AuthProvider.');
  }
  return ctx;
}
