import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../services/firestoreService';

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
  const { firebaseUser, userProfile, isAdmin, loading } = useAuth();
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
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requireAdmin && !isAdmin) {
    const redirectPath = userProfile?.role === 'recruiter' ? '/companies' : '/candidates';
    return <Navigate to={redirectPath} replace />;
  }

  if (requiredRole && !isAdmin && userProfile && userProfile.role !== requiredRole) {
    const redirectPath = userProfile.role === 'recruiter' ? '/companies' : '/candidates';
    return <Navigate to={redirectPath} replace />;
  }

  return <>{children}</>;
}
