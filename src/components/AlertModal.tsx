import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Bell, Mail, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { createJobAlert } from '../services/firestoreService';

interface AlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  searchQuery?: string;
  locationQuery?: string;
}

export default function AlertModal({
  isOpen,
  onClose,
  searchQuery = 'Tous les emplois',
  locationQuery = 'Toutes les villes',
}: AlertModalProps) {
  const { addToast } = useToast();
  const { firebaseUser, userProfile } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState(userProfile?.email || firebaseUser?.email || '');
  const [keyword, setKeyword] = useState(searchQuery);
  const [city, setCity] = useState(locationQuery);
  const [frequency, setFrequency] = useState<'Immédiate' | 'Quotidienne' | 'Hebdomadaire'>('Quotidienne');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setEmail(userProfile?.email || firebaseUser?.email || '');
      setKeyword(searchQuery || 'Tous les emplois');
      setCity(locationQuery || 'Toutes les villes');
    }
  }, [isOpen, userProfile, firebaseUser, searchQuery, locationQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      addToast('Connectez-vous pour enregistrer une alerte emploi.', 'info');
      onClose();
      navigate('/login');
      return;
    }

    setIsSaving(true);
    try {
      await createJobAlert({
        userId: firebaseUser.uid,
        email: email.trim(),
        keyword: keyword.trim() || 'Tous les postes',
        city: city.trim() || 'Toutes les villes',
        country: 'Maroc',
        frequency,
      });
      addToast('Alerte enregistrée dans votre espace candidat !', 'success');
      onClose();
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Impossible d'enregistrer l'alerte.", 'error');
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-white dark:bg-dark-800 rounded-xl shadow-xl w-full max-w-md relative z-10 overflow-hidden"
        >
          <div className="flex items-center justify-between p-6 border-b border-dark-100 dark:border-dark-700">
            <h3 className="text-lg font-bold text-dark-900 dark:text-white flex items-center gap-2">
              <Bell className="w-5 h-5 text-primary-500" />
              Créer une alerte emploi
            </h3>
            <button
              onClick={onClose}
              className="text-dark-400 hover:text-dark-600 dark:hover:text-dark-200 transition-colors"
              aria-label="Fermer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <p className="text-sm text-dark-600 dark:text-dark-300">
              Recevez des notifications pour les nouvelles offres correspondant à vos critères.
            </p>
            <div>
              <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1">
                Métier / Mot-clé
              </label>
              <input
                type="text"
                required
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm text-dark-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1">
                Ville
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm text-dark-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1">
                Adresse email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 w-4 h-4 text-dark-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="votre@email.com"
                  className="w-full pl-9 pr-4 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm focus:outline-none focus:border-primary-500 text-dark-900 dark:text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1">
                Fréquence
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as 'Immédiate' | 'Quotidienne' | 'Hebdomadaire')}
                className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm focus:outline-none focus:border-primary-500 text-dark-900 dark:text-white cursor-pointer"
              >
                <option value="Immédiate">Immédiate</option>
                <option value="Quotidienne">Quotidienne</option>
                <option value="Hebdomadaire">Hebdomadaire</option>
              </select>
            </div>
            <div className="pt-3 flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-semibold text-dark-600 hover:text-dark-900 dark:text-dark-300 dark:hover:text-white transition-colors"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-6 py-2 bg-primary-500 hover:bg-primary-600 disabled:opacity-50 text-white rounded-md text-sm font-semibold transition-colors shadow-sm flex items-center gap-2"
              >
                {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                Enregistrer l'alerte
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
