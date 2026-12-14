import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePageSEO } from '../hooks/usePageSEO';
import { formatFirebaseAuthErrorFr } from '../services/authService';

export default function ForgotPassword() {
  usePageSEO({
    title: 'Réinitialisation du mot de passe',
    description: "Réinitialisez votre mot de passe sur L'Emploi Café & Resto.",
    noIndex: true,
  });

  const { resetPassword } = useAuth();
  const { addToast } = useToast();
  const [email, setEmail] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSending(true);
    try {
      await resetPassword(email);
      setSent(true);
      addToast('Email de réinitialisation envoyé !', 'success');
    } catch (err) {
      addToast(formatFirebaseAuthErrorFr(err), 'error');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-28 pb-16 flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-white dark:bg-dark-800 rounded-2xl shadow-xl border border-dark-100 dark:border-dark-700 p-8">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-dark-500 hover:text-primary-500 mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> Retour à la connexion
        </Link>

        {sent ? (
          <div className="text-center py-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold text-dark-900 dark:text-white mb-2">Email envoyé</h1>
            <p className="text-sm text-dark-600 dark:text-dark-300 mb-6">
              Si un compte existe pour <strong>{email}</strong>, un lien de réinitialisation vient d'être envoyé.
            </p>
            <Link
              to="/login"
              className="inline-block px-6 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-md font-semibold text-sm"
            >
              Revenir à la connexion
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-bold text-dark-900 dark:text-white mb-2">Mot de passe oublié</h1>
            <p className="text-sm text-dark-600 dark:text-dark-300 mb-6">
              Saisissez votre adresse email pour recevoir un lien sécurisé de réinitialisation.
            </p>
            <form onSubmit={handleSubmit} className="space-y-4">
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
              <button
                type="submit"
                disabled={isSending}
                className="w-full py-3 bg-primary-500 hover:bg-primary-600 disabled:opacity-50 text-white font-semibold rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSending && <Loader2 className="w-4 h-4 animate-spin" />}
                Envoyer le lien
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
