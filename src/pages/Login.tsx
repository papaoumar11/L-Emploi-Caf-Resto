import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail, Lock, Loader2, LogIn, Chrome } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePageSEO } from '../hooks/usePageSEO';
import { UserRole } from '../services/sharedTypes';
import { formatFirebaseAuthErrorFr } from '../services/authService';

export default function Login() {
  usePageSEO({
    title: 'Connexion',
    description: "Connectez-vous à votre espace Candidat ou Recruteur sur L'Emploi Café & Resto.",
    noIndex: true,
  });

  const { firebaseUser, userProfile, isAdmin: isCurrentAdmin, loading, loginWithEmail, signInWithGoogle } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: string } | null)?.from;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [preferredRole, setPreferredRole] = useState<UserRole>('candidate');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!loading && !isSubmitting && firebaseUser && userProfile) {
      const target =
        fromPath ||
        (isCurrentAdmin
          ? '/admin'
          : userProfile.role === 'recruiter'
          ? '/dashboard/recruiter'
          : '/dashboard/candidate');
      navigate(target, { replace: true });
    }
  }, [loading, isSubmitting, firebaseUser, userProfile, isCurrentAdmin, fromPath, navigate]);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      const { profile, isAdmin } = await loginWithEmail(email, password);
      addToast('Connexion réussie !', 'success');
      if (fromPath) {
        navigate(fromPath, { replace: true });
      } else if (isAdmin) {
        navigate('/admin', { replace: true });
      } else {
        navigate(profile?.role === 'recruiter' ? '/dashboard/recruiter' : '/dashboard/candidate', {
          replace: true,
        });
      }
    } catch (err) {
      const msg = formatFirebaseAuthErrorFr(err);
      setErrorMsg(msg);
      addToast(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      const profile = await signInWithGoogle(preferredRole);
      addToast(`Bienvenue ${profile.displayName} !`, 'success');
      navigate(
        fromPath || (profile.role === 'recruiter' ? '/dashboard/recruiter' : '/dashboard/candidate'),
        { replace: true }
      );
    } catch (err) {
      const msg = formatFirebaseAuthErrorFr(err);
      setErrorMsg(msg);
      addToast(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-28 pb-16 flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-white dark:bg-dark-800 rounded-2xl shadow-xl border border-dark-100 dark:border-dark-700 p-8">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-dark-900 dark:text-white mb-2">Connexion</h1>
          <p className="text-sm text-dark-600 dark:text-dark-300">
            Accédez à votre espace personnel L'Emploi Café & Resto.
          </p>
        </div>

        <div className="mb-5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-dark-500 dark:text-dark-400 mb-2">
            Espace ciblé (pour nouvelle connexion Google)
          </label>
          <div className="grid grid-cols-2 gap-2">
            {([
              { id: 'candidate', label: 'Candidat' },
              { id: 'recruiter', label: 'Recruteur' },
            ] as const).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setPreferredRole(r.id)}
                className={`py-2 px-3 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
                  preferredRole === r.id
                    ? 'bg-primary-500 text-white border-primary-500'
                    : 'bg-dark-50 dark:bg-dark-900 text-dark-700 dark:text-dark-300 border-dark-200 dark:border-dark-700'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={isSubmitting}
          className="w-full py-2.5 px-4 border border-dark-200 dark:border-dark-700 bg-white dark:bg-dark-900 hover:bg-dark-50 dark:hover:bg-dark-700 text-dark-900 dark:text-white font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer mb-5"
        >
          <Chrome className="w-5 h-5 text-primary-500" />
          Continuer avec Google
        </button>

        <div className="relative flex items-center justify-center my-5">
          <div className="border-t border-dark-200 dark:border-dark-700 w-full" />
          <span className="bg-white dark:bg-dark-800 px-3 text-xs text-dark-400 uppercase">ou</span>
          <div className="border-t border-dark-200 dark:border-dark-700 w-full" />
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleEmailLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1.5">
              Adresse email
            </label>
            <div className="relative">
              <Mail className="w-5 h-5 text-dark-400 absolute left-3 top-2.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vous@exemple.ma"
                className="w-full pl-10 pr-4 py-2.5 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm text-dark-900 dark:text-white focus:outline-none focus:border-primary-500"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-sm font-medium text-dark-700 dark:text-dark-300">
                Mot de passe
              </label>
              <Link to="/forgot-password" className="text-xs font-semibold text-primary-500 hover:underline">
                Mot de passe oublié ?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-5 h-5 text-dark-400 absolute left-3 top-2.5" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-2.5 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm text-dark-900 dark:text-white focus:outline-none focus:border-primary-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 bg-primary-500 hover:bg-primary-600 disabled:opacity-50 text-white font-semibold rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <LogIn className="w-5 h-5" />}
            Se connecter
          </button>
        </form>

        <p className="text-center text-sm text-dark-600 dark:text-dark-400 mt-6">
          Pas encore de compte ?{' '}
          <Link to="/create-profile" className="text-primary-500 font-semibold hover:underline">
            Créer un profil gratuit
          </Link>
        </p>
      </div>
    </div>
  );
}
