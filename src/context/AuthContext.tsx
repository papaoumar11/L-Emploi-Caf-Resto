import React, { createContext, useContext, useEffect, useState, useCallback, useRef, ReactNode } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { auth, authPersistenceReady, formatFirebaseErrorFr } from '../lib/firebase';
import { UserProfileRecord, UserRole } from '../services/sharedTypes';
import { ensureUserRecord, getUserRecord } from '../services/userService';
import {
  loginWithEmailService,
  registerWithEmailService,
  loginWithGoogleService,
  resetPasswordService,
  resendVerificationEmailService,
  logoutService,
  fetchServerVerifiedSession,
} from '../services/authService';
import {
  listUserNotifications,
  subscribeToLiveNotifications,
  syncUserPresence,
} from '../services/notificationService';

interface LoginResult {
  user: User;
  profile: UserProfileRecord | null;
  isAdmin: boolean;
}

interface AuthContextType {
  firebaseUser: User | null;
  userProfile: UserProfileRecord | null;
  isAdmin: boolean;
  loading: boolean;
  authError: string | null;
  unreadNotificationsCount: number;
  refreshProfile: () => Promise<void>;
  refreshNotificationsCount: () => Promise<void>;
  signInWithGoogle: (preferredRole?: UserRole) => Promise<UserProfileRecord>;
  loginWithEmail: (email: string, password: string) => Promise<LoginResult>;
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
  logout: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileRecord | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const pendingRoleRef = useRef<UserRole | null>(null);

  const loadProfileAndSession = useCallback(async (user: User | null) => {
    if (!user) {
      setUserProfile(null);
      setIsAdmin(false);
      setUnreadNotificationsCount(0);
      setAuthError(null);
      return { profile: null, isAdmin: false };
    }

    setAuthError(null);
    let loadedProfile: UserProfileRecord | null = null;
    let loadedAdmin = false;

    try {
      loadedProfile = await getUserRecord(user.uid);
      if (!loadedProfile) {
        const assignedRole = pendingRoleRef.current || 'candidate';
        loadedProfile = await ensureUserRecord({
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || user.email?.split('@')[0] || 'Utilisateur',
          role: assignedRole,
        });
      }
      setUserProfile(loadedProfile);

      // Le statut administrateur provient uniquement du serveur après vérification du jeton Firebase
      try {
        const session = await fetchServerVerifiedSession(user);
        loadedAdmin = Boolean(session.isAdmin);
        setIsAdmin(loadedAdmin);
      } catch {
        setIsAdmin(false);
      }
    } catch (err) {
      setAuthError(formatFirebaseErrorFr(err));
      console.error('Failed loading user profile:', err);
    }

    return { profile: loadedProfile, isAdmin: loadedAdmin };
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribeAuth: (() => void) | null = null;

    void authPersistenceReady.then(() => {
      if (!active) return;
      unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
        if (!active) return;
        setFirebaseUser(user);
        try {
          await loadProfileAndSession(user);
        } finally {
          if (active) setLoading(false);
        }
      });
    });

    return () => {
      active = false;
      if (unsubscribeAuth) unsubscribeAuth();
    };
  }, [loadProfileAndSession]);

  // Abonnement temps réel aux notifications (Firestore + RTDB) et présence RTDB
  useEffect(() => {
    if (!firebaseUser) {
      setUnreadNotificationsCount(0);
      return;
    }

    const unsubNotifs = subscribeToLiveNotifications(
      firebaseUser.uid,
      (_notifs, unreadCount) => {
        setUnreadNotificationsCount(unreadCount);
      },
      () => {
        // Ne pas bloquer l'UI si un écouteur subit une coupure réseau passagère
      }
    );

    const unsubPresence = syncUserPresence(firebaseUser.uid);

    return () => {
      unsubNotifs();
      unsubPresence();
    };
  }, [firebaseUser?.uid]);

  const refreshProfile = useCallback(async () => {
    await loadProfileAndSession(auth.currentUser);
  }, [loadProfileAndSession]);

  const refreshNotificationsCount = useCallback(async () => {
    if (!auth.currentUser) {
      setUnreadNotificationsCount(0);
      return;
    }
    try {
      const notifs = await listUserNotifications(auth.currentUser.uid);
      setUnreadNotificationsCount(notifs.filter((n) => !n.read).length);
    } catch {
      // Ignorer erreurs transitoires
    }
  }, []);

  const signInWithGoogle = async (preferredRole: UserRole = 'candidate') => {
    pendingRoleRef.current = preferredRole;
    try {
      const { user, profile } = await loginWithGoogleService(preferredRole);
      setUserProfile(profile);
      try {
        const session = await fetchServerVerifiedSession(user);
        setIsAdmin(Boolean(session.isAdmin));
      } catch {
        setIsAdmin(false);
      }
      return profile;
    } finally {
      pendingRoleRef.current = null;
    }
  };

  const loginWithEmail = async (email: string, password: string): Promise<LoginResult> => {
    const { user, profile } = await loginWithEmailService(email, password);
    setUserProfile(profile);
    let adminFlag = false;
    try {
      const session = await fetchServerVerifiedSession(user);
      adminFlag = Boolean(session.isAdmin);
      setIsAdmin(adminFlag);
    } catch {
      setIsAdmin(false);
    }
    return { user, profile, isAdmin: adminFlag };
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
    pendingRoleRef.current = params.role;
    try {
      const { profile } = await registerWithEmailService(params);
      setUserProfile(profile);
      return profile;
    } finally {
      pendingRoleRef.current = null;
    }
  };

  const resetPassword = async (email: string) => {
    await resetPasswordService(email);
  };

  const resendVerificationEmail = async () => {
    await resendVerificationEmailService();
  };

  const logout = async () => {
    await logoutService();
    setUserProfile(null);
    setIsAdmin(false);
    setAuthError(null);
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
        isAdmin,
        loading,
        authError,
        unreadNotificationsCount,
        refreshProfile,
        refreshNotificationsCount,
        signInWithGoogle,
        loginWithEmail,
        registerWithEmail,
        resetPassword,
        resendVerificationEmail,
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
