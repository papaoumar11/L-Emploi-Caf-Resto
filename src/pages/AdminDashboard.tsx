import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Database, HardDrive, Mail, CreditCard, Sparkles, MapPin, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePageSEO } from '../hooks/usePageSEO';
import { apiGetAuthed } from '../services/apiClient';
import { listPublishedJobs, listCompanies, JobRecord, CompanyRecord } from '../services/firestoreService';

interface AdminOverview {
  ok: boolean;
  firebaseProjectId: string | null;
  firestoreDatabaseId: string;
  storageBucket: string | null;
  geminiConfigured: boolean;
  stripeConfigured: boolean;
  stripeWebhookConfigured: boolean;
  emailConfigured: boolean;
  mapsConfigured: boolean;
  adminAllowlistCount: number;
}

export default function AdminDashboard() {
  usePageSEO({
    title: 'Administration Sécurité & Plateforme',
    description: "Console d'administration vérifiée côté serveur.",
    noIndex: true,
  });

  const { userProfile, getIdToken } = useAuth();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const token = await getIdToken();
        const [ov, pubJobs, comps] = await Promise.all([
          apiGetAuthed<AdminOverview>('/api/admin/overview', token),
          listPublishedJobs(100),
          listCompanies(50),
        ]);
        if (!active) return;
        setOverview(ov);
        setJobs(pubJobs);
        setCompanies(comps);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Erreur de chargement de la console d'administration.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [getIdToken]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-dark-50 dark:bg-dark-900 pt-24">
        <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-28 pb-16">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-6xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-500/10 text-primary-600 dark:text-primary-400 text-xs font-bold uppercase tracking-wider mb-2">
              <ShieldCheck className="w-4 h-4" /> Accès Administrateur Vérifié Serveur
            </div>
            <h1 className="text-3xl font-bold text-dark-900 dark:text-white">
              Console d'administration
            </h1>
            <p className="text-sm text-dark-600 dark:text-dark-300 mt-1">
              Connecté en tant que {userProfile?.email}
            </p>
          </div>
          <div className="flex gap-3">
            <Link
              to="/candidates"
              className="px-4 py-2 rounded-lg border border-dark-200 dark:border-dark-700 bg-white dark:bg-dark-800 text-sm font-semibold text-dark-900 dark:text-white"
            >
              Vue Candidat
            </Link>
            <Link
              to="/companies"
              className="px-4 py-2 rounded-lg bg-primary-500 hover:bg-primary-600 text-white text-sm font-semibold"
            >
              Vue Recruteur
            </Link>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm">
            {error}
          </div>
        )}

        {overview && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              <div className="bg-white dark:bg-dark-800 p-5 rounded-xl border border-dark-100 dark:border-dark-700">
                <p className="text-xs font-semibold uppercase text-dark-500 mb-1">Offres publiées</p>
                <p className="text-3xl font-extrabold text-dark-900 dark:text-white">{jobs.length}</p>
              </div>
              <div className="bg-white dark:bg-dark-800 p-5 rounded-xl border border-dark-100 dark:border-dark-700">
                <p className="text-xs font-semibold uppercase text-dark-500 mb-1">Entreprises</p>
                <p className="text-3xl font-extrabold text-dark-900 dark:text-white">{companies.length}</p>
              </div>
              <div className="bg-white dark:bg-dark-800 p-5 rounded-xl border border-dark-100 dark:border-dark-700">
                <p className="text-xs font-semibold uppercase text-dark-500 mb-1">Projet Firebase</p>
                <p className="text-sm font-bold text-dark-900 dark:text-white truncate">{overview.firebaseProjectId || '-'}</p>
              </div>
              <div className="bg-white dark:bg-dark-800 p-5 rounded-xl border border-dark-100 dark:border-dark-700">
                <p className="text-xs font-semibold uppercase text-dark-500 mb-1">Admins autorisés</p>
                <p className="text-3xl font-extrabold text-dark-900 dark:text-white">{overview.adminAllowlistCount}</p>
              </div>
            </div>

            <div className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-6">
              <h2 className="text-lg font-bold text-dark-900 dark:text-white mb-4">
                État des services serveur
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                  { label: 'Firestore Base dédiée', ok: Boolean(overview.firestoreDatabaseId), detail: overview.firestoreDatabaseId, icon: Database },
                  { label: 'Firebase Storage Bucket', ok: Boolean(overview.storageBucket), detail: overview.storageBucket || 'Non configuré', icon: HardDrive },
                  { label: 'API Gemini Serveur', ok: overview.geminiConfigured, detail: overview.geminiConfigured ? 'Actif' : 'Clé manquante', icon: Sparkles },
                  { label: 'Google Maps Platform', ok: overview.mapsConfigured, detail: overview.mapsConfigured ? 'Actif' : 'Clé manquante', icon: MapPin },
                  { label: 'Stripe Checkout & Webhook', ok: overview.stripeConfigured && overview.stripeWebhookConfigured, detail: overview.stripeWebhookConfigured ? 'Checkout + Webhook actifs' : 'Secret webhook manquant', icon: CreditCard },
                  { label: 'Relais E-mails (Resend / SMTP)', ok: overview.emailConfigured, detail: overview.emailConfigured ? 'Actif' : 'Non configuré', icon: Mail },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="p-4 rounded-xl border border-dark-100 dark:border-dark-700 bg-dark-50 dark:bg-dark-900 flex items-start gap-3"
                    >
                      <Icon className="w-5 h-5 text-primary-500 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-sm text-dark-900 dark:text-white">{item.label}</p>
                          {item.ok ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-dark-500 dark:text-dark-400 truncate mt-0.5">{item.detail}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
