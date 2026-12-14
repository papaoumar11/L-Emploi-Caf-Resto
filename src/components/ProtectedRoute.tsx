import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../services/sharedTypes';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: UserRole;
  requireAdmin?: boolean;
}

export default function ProtectedRoute({
  children,
  requiredRole,
  requireAdmin = false,
}: ProtectedRouteProps) {
  const { firebaseUser, userProfile, isAdmin, loading, authError, refreshProfile } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-dark-50 dark:bg-dark-900 pt-20">
        <div className="flex flex-col items-center gap-3 text-dark-600 dark:text-dark-300">
          <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
          <span className="text-sm font-medium">Vérification de votre session...</span>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    const returnTo = `${location.pathname}${location.search}`;
    return <Navigate to="/login" state={{ from: returnTo }} replace />;
  }

  if (requireAdmin && !isAdmin) {
    const redirectPath = userProfile?.role === 'recruiter' ? '/dashboard/recruiter' : '/dashboard/candidate';
    return <Navigate to={redirectPath} replace />;
  }

  if (requiredRole && !isAdmin) {
    if (!userProfile) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-dark-50 dark:bg-dark-900 pt-20 px-4">
          <div className="max-w-md w-full bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-8 text-center space-y-4">
            <AlertCircle className="w-10 h-10 text-amber-500 mx-auto" />
            <h2 className="text-lg font-bold text-dark-900 dark:text-white">
              Vérification du profil impossible
            </h2>
            <p className="text-sm text-dark-600 dark:text-dark-300">
              {authError || 'Impossible de vérifier votre rôle pour le moment. Vérifiez votre connexion Internet.'}
            </p>
            <button
              onClick={() => void refreshProfile()}
              className="px-5 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-md font-semibold text-sm cursor-pointer"
            >
              Réessayer
            </button>
          </div>
        </div>
      );
    }

    if (userProfile.role !== requiredRole) {
      const redirectPath = userProfile.role === 'recruiter' ? '/dashboard/recruiter' : '/dashboard/candidate';
      return <Navigate to={redirectPath} replace />;
    }
  }

  return <>{children}</>;
}
