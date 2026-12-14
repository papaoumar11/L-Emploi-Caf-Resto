import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  User,
  FileText,
  Bookmark,
  Bell,
  Briefcase,
  Trash2,
  Mail,
  Loader2,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  BarChart2,
  Upload,
  Sparkles,
  Plus,
  X,
  MessageSquare,
  AlertCircle,
  Download,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { usePageSEO } from '../hooks/usePageSEO';
import ConfirmModal from '../components/ConfirmModal';
import CompareJobsModal, { CompareJobItem } from '../components/CompareJobsModal';
import { MOROCCO_CITIES, SUPPORTED_COUNTRIES } from '../data/moroccoLocations';
import {
  CandidateProfileRecord,
  ApplicationRecord,
  FavoriteJobRecord,
  UserDocumentRecord,
  JobAlertRecord,
  NotificationRecord,
  MessageRecord,
  JobRecord,
  getCandidateProfile,
  upsertCandidateProfile,
  updateUserRecord,
  listCandidateApplications,
  listFavoriteJobs,
  removeFavoriteJob,
  listUserDocuments,
  addUserDocument,
  deleteUserDocument,
  listUserAlerts,
  createJobAlert,
  toggleAlertActive,
  deleteJobAlert,
  listUserNotifications,
  markNotificationRead,
  listReceivedMessages,
  listPublishedJobs,
  formatRelativeDateFr,
} from '../services/firestoreService';
import { apiPostAuthed } from '../services/apiClient';
import {
  validateAndUploadCvDocument,
  getProtectedDocumentDownloadUrl,
  deleteProtectedStorageFile,
} from '../services/storageService';

type CandidateTab =
  | 'profil'
  | 'documents'
  | 'candidatures'
  | 'favoris'
  | 'alertes'
  | 'notifications'
  | 'ia';

export default function CandidateDashboard() {
  usePageSEO({
    title: 'Espace Candidat',
    description: 'Gérez votre profil, CV, candidatures, favoris, alertes et assistant IA.',
    noIndex: true,
  });

  const { addToast } = useToast();
  const { firebaseUser, userProfile, refreshProfile, refreshNotificationsCount, resendVerificationEmail, getIdToken } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<CandidateTab>('profil');
  const [loadingData, setLoadingData] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [profile, setProfile] = useState<CandidateProfileRecord | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [city, setCity] = useState('Casablanca');
  const [country, setCountry] = useState('Maroc');
  const [experienceYears, setExperienceYears] = useState(1);
  const [bio, setBio] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [newSkill, setNewSkill] = useState('');
  const [openToWork, setOpenToWork] = useState(true);
  const [cvSummary, setCvSummary] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [favorites, setFavorites] = useState<FavoriteJobRecord[]>([]);
  const [documents, setDocuments] = useState<UserDocumentRecord[]>([]);
  const [alerts, setAlerts] = useState<JobAlertRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [publishedJobs, setPublishedJobs] = useState<JobRecord[]>([]);

  const [expandedAppId, setExpandedAppId] = useState<string | null>(null);
  const [selectedForCompare, setSelectedForCompare] = useState<string[]>([]);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);
  const [alertToDelete, setAlertToDelete] = useState<string | null>(null);
  const [favToDelete, setFavToDelete] = useState<string | null>(null);

  // New alert form
  const [newAlertKeyword, setNewAlertKeyword] = useState('');
  const [newAlertCity, setNewAlertCity] = useState('Casablanca');
  const [newAlertFreq, setNewAlertFreq] = useState<'Immédiate' | 'Quotidienne' | 'Hebdomadaire'>('Quotidienne');
  const [sendingAlertId, setSendingAlertId] = useState<string | null>(null);

  // Gemini AI tools
  const [jobDescForLetter, setJobDescForLetter] = useState('');
  const [generatedLetter, setGeneratedLetter] = useState('');
  const [copiedLetter, setCopiedLetter] = useState(false);
  const [cvAnalysisResult, setCvAnalysisResult] = useState('');
  const [aiRecommendations, setAiRecommendations] = useState<Array<{ jobId: string; reason: string; job?: JobRecord }>>([]);
  const [aiLoadingAction, setAiLoadingAction] = useState<string | null>(null);

  const loadAllCandidateData = async (uid: string) => {
    setLoadingData(true);
    setLoadError(null);
    try {
      const [candProf, apps, favs, docs, userAlerts, notifs, msgs, pubJobs] = await Promise.all([
        getCandidateProfile(uid),
        listCandidateApplications(uid),
        listFavoriteJobs(uid),
        listUserDocuments(uid),
        listUserAlerts(uid),
        listUserNotifications(uid),
        listReceivedMessages(uid),
        listPublishedJobs(40),
      ]);

      setProfile(candProf);
      setDisplayName(candProf?.displayName || userProfile?.displayName || firebaseUser?.displayName || '');
      setPhone(userProfile?.phone || '');
      setJobTitle(candProf?.jobTitle || '');
      setCity(candProf?.city || userProfile?.city || 'Casablanca');
      setCountry(candProf?.country || userProfile?.country || 'Maroc');
      setExperienceYears(candProf?.experienceYears ?? 1);
      setBio(candProf?.bio || '');
      setSkills(candProf?.skills || []);
      setOpenToWork(candProf?.openToWork ?? true);
      setCvSummary(candProf?.cvSummary || '');

      setApplications(apps);
      setFavorites(favs);
      setDocuments(docs);
      setAlerts(userAlerts);
      setNotifications(notifs);
      setMessages(msgs);
      setPublishedJobs(pubJobs);

      // Handle unsubscribe link token
      const unsubToken = searchParams.get('unsubscribe');
      if (unsubToken) {
        const target = userAlerts.find((a) => a.unsubscribeToken === unsubToken && a.active);
        if (target) {
          await toggleAlertActive(target);
          addToast(`Alerte "${target.keyword}" désactivée.`, 'info');
          const refreshed = await listUserAlerts(uid);
          setAlerts(refreshed);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur chargement espace candidat.';
      setLoadError(msg);
      addToast(msg, 'error');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (firebaseUser) {
      void loadAllCandidateData(firebaseUser.uid);
    }
  }, [firebaseUser?.uid]);

  if (!firebaseUser) return null;

  const completionScore = (() => {
    let score = 20;
    if (displayName.trim()) score += 15;
    if (jobTitle.trim()) score += 15;
    if (bio.trim().length >= 20) score += 15;
    if (skills.length > 0) score += 15;
    if (documents.length > 0 || cvSummary.trim()) score += 20;
    return Math.min(100, score);
  })();

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    try {
      const preservedCvName = profile?.cvFileName || documents[0]?.name || '';
      const preservedCvStoragePath =
        profile?.cvStoragePath || documents.find((d) => d.storagePath)?.storagePath || '';

      await Promise.all([
        updateUserRecord(firebaseUser.uid, { displayName, phone, city, country }),
        upsertCandidateProfile(firebaseUser.uid, {
          displayName: displayName.trim() || 'Candidat',
          jobTitle: jobTitle.trim() || 'Professionnel Café & Resto',
          bio,
          city,
          country,
          experienceYears,
          skills,
          cvFileName: preservedCvName,
          cvStoragePath: preservedCvStoragePath,
          cvSummary,
          openToWork,
        }),
      ]);
      const refreshedCand = await getCandidateProfile(firebaseUser.uid);
      if (refreshedCand) setProfile(refreshedCand);
      await refreshProfile();
      addToast('Profil mis à jour et enregistré !', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.', 'error');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleAddSkill = () => {
    const clean = newSkill.trim();
    if (!clean || skills.includes(clean)) return;
    setSkills([...skills, clean]);
    setNewSkill('');
  };

  const handleUploadDocument = async (file: File | null) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      addToast('Taille maximale autorisée : 5 Mo.', 'error');
      return;
    }
    try {
      let contentText = '';
      if (file.type.startsWith('text/')) {
        contentText = (await file.text()).slice(0, 20000);
      }
      const token = await getIdToken();
      const uploaded = await validateAndUploadCvDocument({
        file,
        token,
        scope: 'personal',
      });

      await addUserDocument(firebaseUser.uid, {
        name: uploaded.sanitizedName,
        docType: 'cv',
        mimeType: uploaded.mimeType,
        sizeBytes: uploaded.sizeBytes,
        storagePath: uploaded.storagePath,
        contentText: contentText || cvSummary,
      });
      await upsertCandidateProfile(firebaseUser.uid, {
        displayName: displayName.trim() || 'Candidat',
        jobTitle: jobTitle.trim() || 'Professionnel Café & Resto',
        bio,
        city,
        country,
        experienceYears,
        skills,
        cvFileName: uploaded.sanitizedName,
        cvStoragePath: uploaded.storagePath,
        cvSummary: contentText || cvSummary,
        openToWork,
      });
      const docs = await listUserDocuments(firebaseUser.uid);
      setDocuments(docs);
      if (uploaded.warning) {
        addToast(uploaded.warning, 'info');
      } else {
        addToast(`Document "${uploaded.sanitizedName}" validé et téléversé en sécurité !`, 'success');
      }
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Erreur lors de l'ajout du document.", 'error');
    }
  };

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAlertKeyword.trim()) return;
    try {
      await createJobAlert({
        userId: firebaseUser.uid,
        email: userProfile?.email || firebaseUser.email || '',
        keyword: newAlertKeyword.trim(),
        city: newAlertCity.trim() || 'Maroc',
        country: 'Maroc',
        frequency: newAlertFreq,
      });
      setNewAlertKeyword('');
      const refreshed = await listUserAlerts(firebaseUser.uid);
      setAlerts(refreshed);
      addToast('Alerte emploi créée !', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Impossible de créer l'alerte.", 'error');
    }
  };

  const handleSendAlertEmail = async (alert: JobAlertRecord) => {
    setSendingAlertId(alert.id);
    try {
      const token = await getIdToken();
      const matching = publishedJobs.filter(
        (j) =>
          j.title.toLowerCase().includes(alert.keyword.toLowerCase()) ||
          j.sector.toLowerCase().includes(alert.keyword.toLowerCase())
      ).length;

      await apiPostAuthed('/api/notifications/send-alert-email', token, {
        alertId: alert.id,
        email: alert.email,
        keyword: alert.keyword,
        city: alert.city,
        unsubscribeToken: alert.unsubscribeToken,
        matchingCount: matching,
      });
      addToast(`Email envoyé à ${alert.email} !`, 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Échec de l'envoi email.", 'error');
    } finally {
      setSendingAlertId(null);
    }
  };

  const handleGenerateCoverLetter = async () => {
    if (!jobDescForLetter.trim()) return;
    setAiLoadingAction('letter');
    try {
      const token = await getIdToken();
      const res = await apiPostAuthed<{ text: string }>('/api/ai/cover-letter', token, {
        jobDescription: jobDescForLetter,
        candidateProfile: `${displayName}, ${jobTitle}, ${experienceYears} ans d'expérience à ${city}. Compétences: ${skills.join(', ')}. ${bio}`,
      });
      setGeneratedLetter(res.text);
      addToast('Lettre générée par Gemini IA !', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Erreur Gemini IA.', 'error');
    } finally {
      setAiLoadingAction(null);
    }
  };

  const handleAnalyzeCV = async () => {
    const sourceText = cvSummary.trim() || bio.trim();
    if (sourceText.length < 20) {
      addToast('Renseignez d’abord votre présentation ou texte de CV dans Mon Profil (20 car. min).', 'info');
      setActiveTab('profil');
      return;
    }
    setAiLoadingAction('cv');
    try {
      const token = await getIdToken();
      const res = await apiPostAuthed<{ text: string }>('/api/ai/improve-cv', token, {
        cvText: sourceText,
        targetRole: jobTitle,
        skills,
      });
      setCvAnalysisResult(res.text);
      setActiveTab('ia');
      addToast('Analyse CV Gemini terminée !', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Erreur Gemini IA.', 'error');
    } finally {
      setAiLoadingAction(null);
    }
  };

  const handleRecommendJobs = async () => {
    if (publishedJobs.length === 0) {
      addToast('Aucune offre publiée disponible pour le matching IA.', 'info');
      return;
    }
    setAiLoadingAction('recommend');
    try {
      const token = await getIdToken();
      const res = await apiPostAuthed<{ recommendations: Array<{ jobId: string; reason: string }> }>(
        '/api/ai/recommend-jobs',
        token,
        {
          profileSummary: `${displayName}, ${jobTitle}, ${city} (${country}), ${experienceYears} ans d'expérience, compétences: ${skills.join(', ')}. ${bio}`,
          jobs: publishedJobs.map((j) => ({
            id: j.id,
            title: j.title,
            city: j.city,
            sector: j.sector,
            contractType: j.contractType,
            experienceLevel: j.experienceLevel,
          })),
        }
      );
      const enriched = res.recommendations
        .map((r) => ({ ...r, job: publishedJobs.find((j) => j.id === r.jobId) }))
        .filter((r) => Boolean(r.job));
      setAiRecommendations(enriched);
      addToast(`${enriched.length} recommandation(s) calculée(s) !`, 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Erreur Gemini IA.', 'error');
    } finally {
      setAiLoadingAction(null);
    }
  };

  const compareItems: CompareJobItem[] = favorites
    .filter((f) => selectedForCompare.includes(f.jobId))
    .map((f) => ({
      id: f.jobId,
      title: f.title,
      companyName: f.companyName,
      location: `${f.city}, ${f.country}`,
      salary: f.salaryDisplay,
      contractType: f.contractType,
      workSchedule: f.workSchedule || 'Temps plein',
    }));

  if (loadingData) {
    return (
      <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-28 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-28 px-4 flex items-center justify-center">
        <div className="max-w-md w-full bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-8 text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-red-500 mx-auto" />
          <h2 className="text-lg font-bold text-dark-900 dark:text-white">Chargement impossible</h2>
          <p className="text-sm text-dark-600 dark:text-dark-300">{loadError}</p>
          <button
            onClick={() => void loadAllCandidateData(firebaseUser.uid)}
            className="px-5 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-md font-semibold text-sm cursor-pointer"
          >
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-28 pb-20">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
        {!firebaseUser.emailVerified && (
          <div className="mb-6 p-4 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-amber-800 dark:text-amber-300">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>Votre adresse email n'est pas encore vérifiée.</span>
            </div>
            <button
              onClick={async () => {
                await resendVerificationEmail();
                addToast('Email de vérification envoyé !', 'success');
              }}
              className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-md cursor-pointer w-fit"
            >
              Renvoyer le lien
            </button>
          </div>
        )}

        <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-dark-900 dark:text-white mb-1">Mon Espace Candidat</h1>
            <p className="text-dark-600 dark:text-dark-300 text-sm">
              Bienvenue {displayName || 'Candidat'}, gérez votre parcours et vos candidatures en temps réel.
            </p>
          </div>
          <div className="bg-white dark:bg-dark-800 border border-dark-200 dark:border-dark-700 rounded-xl p-4 flex items-center gap-4 min-w-[270px] shadow-sm">
            <div className="flex-1">
              <div className="flex justify-between items-center mb-1.5">
                <span className="text-sm font-semibold text-dark-900 dark:text-white">Profil complété</span>
                <span className="text-sm font-bold text-primary-500">{completionScore}%</span>
              </div>
              <div className="w-full bg-dark-100 dark:bg-dark-700 rounded-full h-2">
                <div className="bg-primary-500 h-2 rounded-full transition-all" style={{ width: `${completionScore}%` }} />
              </div>
            </div>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div
            onClick={() => setActiveTab('candidatures')}
            className="bg-white dark:bg-dark-800 rounded-xl p-6 border border-dark-100 dark:border-dark-700 flex items-center gap-4 shadow-sm hover:border-primary-500 transition-colors cursor-pointer"
          >
            <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-500 flex items-center justify-center shrink-0">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-dark-500 dark:text-dark-400">Candidatures envoyées</p>
              <h3 className="text-2xl font-bold text-dark-900 dark:text-white">{applications.length}</h3>
            </div>
          </div>

          <div
            onClick={() => setActiveTab('favoris')}
            className="bg-white dark:bg-dark-800 rounded-xl p-6 border border-dark-100 dark:border-dark-700 flex items-center gap-4 shadow-sm hover:border-primary-500 transition-colors cursor-pointer"
          >
            <div className="w-12 h-12 rounded-full bg-amber-50 dark:bg-amber-900/20 text-amber-500 flex items-center justify-center shrink-0">
              <Bookmark className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-dark-500 dark:text-dark-400">Offres favorites</p>
              <h3 className="text-2xl font-bold text-dark-900 dark:text-white">{favorites.length}</h3>
            </div>
          </div>

          <div
            onClick={() => setActiveTab('alertes')}
            className="bg-white dark:bg-dark-800 rounded-xl p-6 border border-dark-100 dark:border-dark-700 flex items-center gap-4 shadow-sm hover:border-primary-500 transition-colors cursor-pointer"
          >
            <div className="w-12 h-12 rounded-full bg-primary-50 dark:bg-primary-900/20 text-primary-500 flex items-center justify-center shrink-0">
              <Bell className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-dark-500 dark:text-dark-400">Alertes actives</p>
              <h3 className="text-2xl font-bold text-dark-900 dark:text-white">
                {alerts.filter((a) => a.active).length}
              </h3>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-4 gap-8">
          {/* Sidebar */}
          <aside className="lg:col-span-1 space-y-4">
            <div className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 overflow-hidden">
              <div className="p-6 flex flex-col items-center border-b border-dark-100 dark:border-dark-700 text-center">
                <div className="w-20 h-20 rounded-full bg-primary-100 dark:bg-primary-900/20 text-primary-500 flex items-center justify-center text-2xl font-bold mb-3">
                  {(displayName || 'C').charAt(0).toUpperCase()}
                </div>
                <h2 className="font-bold text-lg text-dark-900 dark:text-white">{displayName || 'Candidat'}</h2>
                <span className="text-sm text-dark-500 dark:text-dark-400">{jobTitle || 'Poste non précisé'}</span>
              </div>

              <nav className="p-3 space-y-1">
                {[
                  { id: 'profil', icon: User, label: 'Mon Profil' },
                  { id: 'documents', icon: Upload, label: 'CV & Documents', badge: documents.length },
                  { id: 'candidatures', icon: Briefcase, label: 'Mes Candidatures', badge: applications.length },
                  { id: 'favoris', icon: Bookmark, label: 'Favoris', badge: favorites.length },
                  { id: 'alertes', icon: Bell, label: 'Alertes Emploi', badge: alerts.length },
                  {
                    id: 'notifications',
                    icon: MessageSquare,
                    label: 'Notifications & Messages',
                    badge: notifications.filter((n) => !n.read).length + messages.length,
                  },
                  { id: 'ia', icon: Sparkles, label: 'Assistant IA Gemini' },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id as CandidateTab)}
                    className={`w-full flex items-center justify-between p-3 rounded-lg transition-colors cursor-pointer ${
                      activeTab === item.id
                        ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400 font-semibold'
                        : 'text-dark-600 dark:text-dark-300 hover:bg-dark-50 dark:hover:bg-dark-700'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 text-sm">
                      <item.icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </div>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-dark-100 dark:bg-dark-700 font-semibold">
                        {item.badge}
                      </span>
                    )}
                  </button>
                ))}
              </nav>
            </div>

            <div className="bg-dark-900 rounded-xl p-6 text-white border border-dark-800">
              <h3 className="font-bold text-base mb-2">Optimisez votre CV</h3>
              <p className="text-dark-300 text-xs mb-4">
                Analysez votre parcours avec Gemini IA pour recevoir des conseils ciblés CHR.
              </p>
              <button
                onClick={handleAnalyzeCV}
                disabled={aiLoadingAction === 'cv'}
                className="w-full py-2.5 bg-white text-dark-900 rounded-md font-semibold text-sm hover:bg-dark-100 transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                {aiLoadingAction === 'cv' && <Loader2 className="w-4 h-4 animate-spin" />}
                Lancer l'analyse IA
              </button>
            </div>
          </aside>

          {/* Main Tab Content */}
          <div className="lg:col-span-3 space-y-6">
            {activeTab === 'profil' && (
              <form
                onSubmit={handleSaveProfile}
                className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-6 sm:p-8 space-y-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold text-dark-900 dark:text-white">Informations & Compétences</h3>
                  <label className="flex items-center gap-2 text-sm font-medium text-dark-700 dark:text-dark-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={openToWork}
                      onChange={(e) => setOpenToWork(e.target.checked)}
                      className="rounded border-dark-300 text-primary-500"
                    />
                    À l'écoute d'opportunités
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1">Nom complet</label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm text-dark-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1">Téléphone</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+212 6 ..."
                      className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm text-dark-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1">Poste recherché</label>
                    <input
                      type="text"
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      placeholder="Ex: Chef de Partie, Barista, Serveur"
                      className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm text-dark-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1">Années d'expérience</label>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm text-dark-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1">Ville</label>
                    <input
                      list="cand-cities"
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm text-dark-900 dark:text-white"
                    />
                    <datalist id="cand-cities">
                      {MOROCCO_CITIES.map((c) => (
                        <option key={c.name} value={c.name} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1">Pays</label>
                    <select
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm text-dark-900 dark:text-white"
                    >
                      {SUPPORTED_COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1">
                    Présentation professionnelle
                  </label>
                  <textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    rows={3}
                    placeholder="Décrivez votre expérience en restauration, café ou hôtellerie..."
                    className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm text-dark-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1">
                    Contenu texte de votre CV (utilisé pour l'aperçu recruteur et l'analyse IA)
                  </label>
                  <textarea
                    value={cvSummary}
                    onChange={(e) => setCvSummary(e.target.value)}
                    rows={4}
                    placeholder="Copiez ici les expériences, formations et langues de votre CV..."
                    className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm text-dark-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-2">Compétences</label>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {skills.map((skill) => (
                      <span
                        key={skill}
                        className="inline-flex items-center gap-1.5 px-3 py-1 bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300 rounded-full text-xs font-semibold"
                      >
                        {skill}
                        <button
                          type="button"
                          onClick={() => setSkills(skills.filter((s) => s !== skill))}
                          className="hover:text-red-500 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newSkill}
                      onChange={(e) => setNewSkill(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddSkill();
                        }
                      }}
                      placeholder="Ajouter une compétence (ex: HACCP, Latte Art, Service salle)"
                      className="flex-1 px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm text-dark-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={handleAddSkill}
                      className="px-4 py-2 bg-dark-900 dark:bg-dark-700 text-white rounded-md text-sm font-semibold cursor-pointer flex items-center gap-1"
                    >
                      <Plus className="w-4 h-4" /> Ajouter
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="bg-primary-500 hover:bg-primary-600 text-white px-6 py-2.5 rounded-md font-semibold text-sm flex items-center gap-2 cursor-pointer"
                >
                  {isSavingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
                  Enregistrer le profil
                </button>
              </form>
            )}

            {activeTab === 'documents' && (
              <div className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-6 sm:p-8 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-bold text-dark-900 dark:text-white">CV & Documents</h3>
                    <p className="text-sm text-dark-500 dark:text-dark-400">
                      Ajoutez vos CV (PDF, DOC, DOCX, TXT) et attestations pour vos candidatures.
                    </p>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.txt"
                    className="hidden"
                    onChange={(e) => void handleUploadDocument(e.target.files?.[0] || null)}
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-md font-semibold text-sm flex items-center gap-2 cursor-pointer w-fit"
                  >
                    <Upload className="w-4 h-4" /> Téléverser un CV
                  </button>
                </div>

                {documents.length === 0 ? (
                  <div className="p-8 text-center border border-dashed border-dark-200 dark:border-dark-700 rounded-xl text-sm text-dark-500">
                    Aucun document enregistré pour le moment.
                  </div>
                ) : (
                  <div className="divide-y divide-dark-100 dark:divide-dark-700 border border-dark-100 dark:border-dark-700 rounded-xl">
                    {documents.map((d) => (
                      <div key={d.id} className="p-4 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <FileText className="w-6 h-6 text-primary-500 shrink-0" />
                          <div>
                            <div className="font-semibold text-sm text-dark-900 dark:text-white">{d.name}</div>
                            <div className="text-xs text-dark-500">
                              {(d.sizeBytes / 1024).toFixed(0)} Ko • {formatRelativeDateFr(d.updatedAt)}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {(d.storagePath || d.contentText) && (
                            <button
                              onClick={async () => {
                                if (d.storagePath) {
                                  try {
                                    const url = await getProtectedDocumentDownloadUrl(d.storagePath);
                                    const a = document.createElement('a');
                                    a.href = url;
                                    a.target = '_blank';
                                    a.rel = 'noopener noreferrer';
                                    a.download = d.name;
                                    a.click();
                                    return;
                                  } catch (err) {
                                    addToast(
                                      err instanceof Error ? err.message : 'Impossible de télécharger depuis Storage.',
                                      'error'
                                    );
                                    return;
                                  }
                                }
                                const blob = new Blob([d.contentText || ''], { type: 'text/plain;charset=utf-8' });
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement('a');
                                a.href = url;
                                a.download = `${d.name}.txt`;
                                a.click();
                                URL.revokeObjectURL(url);
                              }}
                              className="p-2 text-dark-500 hover:text-primary-500 cursor-pointer"
                              title={d.storagePath ? 'Télécharger le fichier' : "Télécharger l'extrait"}
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={async () => {
                              await deleteProtectedStorageFile(d.storagePath);
                              await deleteUserDocument(firebaseUser.uid, d.id);
                              setDocuments(documents.filter((x) => x.id !== d.id));
                              addToast('Document supprimé', 'info');
                            }}
                            className="p-2 text-dark-400 hover:text-red-500 cursor-pointer"
                            title="Supprimer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'candidatures' && (
              <div className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 overflow-hidden">
                <div className="p-6 border-b border-dark-100 dark:border-dark-700 flex items-center justify-between">
                  <h3 className="font-bold text-lg text-dark-900 dark:text-white">
                    Historique & Suivi des candidatures ({applications.length})
                  </h3>
                  <Link to="/jobs" className="text-sm text-primary-500 font-semibold hover:underline">
                    Explorer les offres
                  </Link>
                </div>

                {applications.length === 0 ? (
                  <div className="p-10 text-center text-sm text-dark-500">
                    Vous n'avez encore envoyé aucune candidature.
                  </div>
                ) : (
                  <div className="divide-y divide-dark-100 dark:divide-dark-700">
                    {applications.map((app) => (
                      <div key={app.id}>
                        <div
                          onClick={() => setExpandedAppId(expandedAppId === app.id ? null : app.id)}
                          className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer hover:bg-dark-50 dark:hover:bg-dark-800/50"
                        >
                          <div>
                            <Link
                              to={`/jobs/${app.jobId}`}
                              onClick={(e) => e.stopPropagation()}
                              className="font-bold text-dark-900 dark:text-white hover:text-primary-500"
                            >
                              {app.jobTitle}
                            </Link>
                            <div className="text-sm text-dark-500 dark:text-dark-400">
                              <Link
                                to={`/company-profile/${app.companyId}`}
                                onClick={(e) => e.stopPropagation()}
                                className="hover:underline"
                              >
                                {app.companyName}
                              </Link>{' '}
                              • {formatRelativeDateFr(app.createdAt)}
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <span
                              className={`px-3 py-1 rounded-md text-xs font-semibold ${
                                app.status === 'Acceptée'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400'
                                  : app.status === 'Refusée'
                                  ? 'bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400'
                                  : 'bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400'
                              }`}
                            >
                              {app.status}
                            </span>
                            {expandedAppId === app.id ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                          </div>
                        </div>

                        {expandedAppId === app.id && (
                          <div className="px-6 pb-6 pt-3 bg-dark-50/50 dark:bg-dark-900/30 border-t border-dark-100 dark:border-dark-700 space-y-3">
                            <h5 className="font-semibold text-sm text-dark-900 dark:text-white">Suivi détaillé</h5>
                            <div className="space-y-2">
                              {(app.statusHistory || []).map((st, idx) => (
                                <div key={idx} className="flex items-center gap-3 text-sm">
                                  <CheckCircle2 className="w-4 h-4 text-primary-500 shrink-0" />
                                  <span className="font-medium text-dark-800 dark:text-dark-200">{st.step}</span>
                                  <span className="text-xs text-dark-500 ml-auto">{st.date}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'favoris' && (
              <div className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 overflow-hidden">
                <div className="p-6 border-b border-dark-100 dark:border-dark-700 flex items-center justify-between">
                  <h3 className="font-bold text-lg text-dark-900 dark:text-white">
                    Offres sauvegardées ({favorites.length})
                  </h3>
                  {selectedForCompare.length > 0 && (
                    <button
                      onClick={() => setIsCompareModalOpen(true)}
                      className="px-4 py-2 bg-primary-500 text-white rounded-md text-sm font-semibold flex items-center gap-2 cursor-pointer"
                    >
                      <BarChart2 className="w-4 h-4" /> Comparer ({selectedForCompare.length}/3)
                    </button>
                  )}
                </div>

                {favorites.length === 0 ? (
                  <div className="p-8 text-center text-sm text-dark-500">Aucune offre favorite enregistrée.</div>
                ) : (
                  <div className="divide-y divide-dark-100 dark:divide-dark-700">
                    {favorites.map((fav) => (
                      <div key={fav.jobId} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <Link to={`/jobs/${fav.jobId}`} className="font-bold text-dark-900 dark:text-white hover:text-primary-500">
                            {fav.title}
                          </Link>
                          <div className="text-sm text-dark-500">
                            {fav.companyName} • {fav.city}, {fav.country} • {fav.salaryDisplay}
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-1.5 text-sm cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedForCompare.includes(fav.jobId)}
                              onChange={() => {
                                if (selectedForCompare.includes(fav.jobId)) {
                                  setSelectedForCompare(selectedForCompare.filter((id) => id !== fav.jobId));
                                } else if (selectedForCompare.length < 3) {
                                  setSelectedForCompare([...selectedForCompare, fav.jobId]);
                                } else {
                                  addToast('Maximum 3 offres comparables.', 'info');
                                }
                              }}
                            />
                            Comparer
                          </label>
                          <button
                            onClick={() => setFavToDelete(fav.jobId)}
                            className="p-2 text-dark-400 hover:text-red-500 cursor-pointer"
                            title="Retirer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => navigate(`/jobs/${fav.jobId}`)}
                            className="px-4 py-1.5 bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400 rounded-md text-sm font-semibold cursor-pointer"
                          >
                            Voir
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'alertes' && (
              <div className="space-y-6">
                <form
                  onSubmit={handleCreateAlert}
                  className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-6 space-y-4"
                >
                  <h3 className="font-bold text-lg text-dark-900 dark:text-white">Nouvelle alerte personnalisée</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <input
                      type="text"
                      required
                      value={newAlertKeyword}
                      onChange={(e) => setNewAlertKeyword(e.target.value)}
                      placeholder="Métier (ex: Barista)"
                      className="px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm text-dark-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={newAlertCity}
                      onChange={(e) => setNewAlertCity(e.target.value)}
                      placeholder="Ville (ex: Marrakech)"
                      className="px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm text-dark-900 dark:text-white"
                    />
                    <select
                      value={newAlertFreq}
                      onChange={(e) => setNewAlertFreq(e.target.value as 'Immédiate' | 'Quotidienne' | 'Hebdomadaire')}
                      className="px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm text-dark-900 dark:text-white"
                    >
                      <option value="Immédiate">Immédiate</option>
                      <option value="Quotidienne">Quotidienne</option>
                      <option value="Hebdomadaire">Hebdomadaire</option>
                    </select>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-md text-sm font-semibold cursor-pointer"
                    >
                      Créer l'alerte
                    </button>
                  </div>
                </form>

                <div className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 overflow-hidden">
                  <div className="p-6 border-b border-dark-100 dark:border-dark-700 font-bold text-lg text-dark-900 dark:text-white">
                    Mes alertes enregistrées ({alerts.length})
                  </div>
                  {alerts.length === 0 ? (
                    <div className="p-6 text-center text-sm text-dark-500">Aucune alerte configurée.</div>
                  ) : (
                    <div className="divide-y divide-dark-100 dark:divide-dark-700">
                      {alerts.map((alert) => (
                        <div key={alert.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-bold text-dark-900 dark:text-white">{alert.keyword}</h4>
                              <span
                                className={`text-xs px-2 py-0.5 rounded font-semibold ${
                                  alert.active ? 'bg-emerald-50 text-emerald-700' : 'bg-dark-100 text-dark-500'
                                }`}
                              >
                                {alert.active ? 'Active' : 'En pause'}
                              </span>
                            </div>
                            <div className="text-xs text-dark-500 mt-1">
                              {alert.city} • {alert.frequency} • {alert.email}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              onClick={() => handleSendAlertEmail(alert)}
                              disabled={sendingAlertId === alert.id}
                              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-primary-600 bg-primary-50 dark:bg-primary-900/20 rounded-md cursor-pointer"
                            >
                              {sendingAlertId === alert.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Mail className="w-3.5 h-3.5" />
                              )}
                              Tester l'envoi email
                            </button>
                            <button
                              onClick={async () => {
                                await toggleAlertActive(alert);
                                setAlerts(await listUserAlerts(firebaseUser.uid));
                              }}
                              className="px-3 py-1.5 text-xs font-semibold border border-dark-200 dark:border-dark-700 rounded-md cursor-pointer"
                            >
                              {alert.active ? 'Mettre en pause' : 'Réactiver'}
                            </button>
                            <button
                              onClick={() => setAlertToDelete(alert.id)}
                              className="p-2 text-dark-400 hover:text-red-500 cursor-pointer"
                              title="Supprimer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'notifications' && (
              <div className="space-y-6">
                <div className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 overflow-hidden">
                  <div className="p-6 border-b border-dark-100 dark:border-dark-700 font-bold text-lg text-dark-900 dark:text-white">
                    Notifications ({notifications.length})
                  </div>
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-sm text-dark-500">Aucune notification pour le moment.</div>
                  ) : (
                    <div className="divide-y divide-dark-100 dark:divide-dark-700">
                      {notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`p-5 flex items-start justify-between gap-4 ${n.read ? 'opacity-75' : 'bg-primary-50/30 dark:bg-primary-900/10'}`}
                        >
                          <div>
                            <h4 className="font-bold text-sm text-dark-900 dark:text-white">{n.title}</h4>
                            <p className="text-sm text-dark-600 dark:text-dark-300 mt-0.5">{n.message}</p>
                            <span className="text-xs text-dark-400">{formatRelativeDateFr(n.createdAt)}</span>
                          </div>
                          {!n.read && (
                            <button
                              onClick={async () => {
                                await markNotificationRead(n.id, firebaseUser.uid);
                                setNotifications(notifications.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
                                await refreshNotificationsCount();
                              }}
                              className="text-xs font-semibold text-primary-500 hover:underline shrink-0 cursor-pointer"
                            >
                              Marquer lu
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 overflow-hidden">
                  <div className="p-6 border-b border-dark-100 dark:border-dark-700 font-bold text-lg text-dark-900 dark:text-white">
                    Messages reçus des recruteurs ({messages.length})
                  </div>
                  {messages.length === 0 ? (
                    <div className="p-6 text-center text-sm text-dark-500">Aucun message reçu.</div>
                  ) : (
                    <div className="divide-y divide-dark-100 dark:divide-dark-700">
                      {messages.map((m) => (
                        <div key={m.id} className="p-5">
                          <div className="flex justify-between text-xs text-dark-500 mb-1">
                            <strong className="text-dark-900 dark:text-white text-sm">{m.senderName}</strong>
                            <span>{formatRelativeDateFr(m.createdAt)}</span>
                          </div>
                          <p className="text-sm text-dark-700 dark:text-dark-300 whitespace-pre-line">{m.body}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'ia' && (
              <div className="space-y-6">
                {/* Cover letter */}
                <div className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-6 space-y-4">
                  <h3 className="text-lg font-bold text-dark-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-primary-500" /> Générateur de lettre de motivation Gemini
                  </h3>
                  <textarea
                    value={jobDescForLetter}
                    onChange={(e) => setJobDescForLetter(e.target.value)}
                    placeholder="Collez la description de l'offre d'emploi..."
                    className="w-full h-28 p-3 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-lg text-sm text-dark-900 dark:text-white"
                  />
                  <button
                    onClick={handleGenerateCoverLetter}
                    disabled={aiLoadingAction === 'letter' || jobDescForLetter.trim().length < 15}
                    className="px-5 py-2.5 bg-primary-500 hover:bg-primary-600 disabled:opacity-50 text-white rounded-md font-semibold text-sm flex items-center gap-2 cursor-pointer"
                  >
                    {aiLoadingAction === 'letter' && <Loader2 className="w-4 h-4 animate-spin" />}
                    Générer la lettre avec Gemini
                  </button>

                  {generatedLetter && (
                    <div className="p-4 bg-dark-50 dark:bg-dark-900 rounded-xl border border-dark-200 dark:border-dark-700 relative">
                      <button
                        onClick={() => {
                          void navigator.clipboard.writeText(generatedLetter);
                          setCopiedLetter(true);
                          setTimeout(() => setCopiedLetter(false), 2000);
                        }}
                        className="absolute top-3 right-3 p-1.5 bg-white dark:bg-dark-800 border rounded cursor-pointer"
                      >
                        {copiedLetter ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                      </button>
                      <p className="text-sm whitespace-pre-line pr-8 text-dark-800 dark:text-dark-200">{generatedLetter}</p>
                    </div>
                  )}
                </div>

                {/* CV Improvement */}
                <div className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-dark-900 dark:text-white">Amélioration de CV Gemini</h3>
                    <button
                      onClick={handleAnalyzeCV}
                      disabled={aiLoadingAction === 'cv'}
                      className="px-4 py-2 bg-dark-900 text-white rounded-md text-sm font-semibold flex items-center gap-2 cursor-pointer"
                    >
                      {aiLoadingAction === 'cv' && <Loader2 className="w-4 h-4 animate-spin" />}
                      Analyser mon CV
                    </button>
                  </div>
                  {cvAnalysisResult && (
                    <div className="p-4 bg-dark-50 dark:bg-dark-900 rounded-xl border border-dark-200 dark:border-dark-700 text-sm whitespace-pre-line text-dark-800 dark:text-dark-200">
                      {cvAnalysisResult}
                    </div>
                  )}
                </div>

                {/* AI Job Recommendations */}
                <div className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-dark-900 dark:text-white">Recommandations d'offres Gemini</h3>
                    <button
                      onClick={handleRecommendJobs}
                      disabled={aiLoadingAction === 'recommend'}
                      className="px-4 py-2 bg-primary-500 text-white rounded-md text-sm font-semibold flex items-center gap-2 cursor-pointer"
                    >
                      {aiLoadingAction === 'recommend' && <Loader2 className="w-4 h-4 animate-spin" />}
                      Trouver mes meilleurs matchs
                    </button>
                  </div>
                  {aiRecommendations.length > 0 && (
                    <div className="space-y-3">
                      {aiRecommendations.map((rec) => (
                        <div key={rec.jobId} className="p-4 rounded-xl border border-dark-200 dark:border-dark-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <Link to={`/jobs/${rec.jobId}`} className="font-bold text-dark-900 dark:text-white hover:text-primary-500">
                              {rec.job?.title} — {rec.job?.companyName}
                            </Link>
                            <p className="text-xs text-dark-600 dark:text-dark-300 mt-1">{rec.reason}</p>
                          </div>
                          <Link
                            to={`/jobs/${rec.jobId}`}
                            className="px-4 py-1.5 bg-primary-50 text-primary-600 rounded-md text-xs font-semibold shrink-0"
                          >
                            Voir l'offre
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={alertToDelete !== null}
        onClose={() => setAlertToDelete(null)}
        onConfirm={async () => {
          if (!alertToDelete) return;
          await deleteJobAlert(alertToDelete);
          setAlerts(alerts.filter((a) => a.id !== alertToDelete));
          setAlertToDelete(null);
          addToast('Alerte supprimée', 'info');
        }}
        title="Supprimer l'alerte"
        message="Confirmez-vous la suppression de cette alerte emploi ?"
        confirmText="Supprimer"
      />

      <ConfirmModal
        isOpen={favToDelete !== null}
        onClose={() => setFavToDelete(null)}
        onConfirm={async () => {
          if (!favToDelete) return;
          await removeFavoriteJob(firebaseUser.uid, favToDelete);
          setFavorites(favorites.filter((f) => f.jobId !== favToDelete));
          setFavToDelete(null);
          addToast('Offre retirée des favoris', 'info');
        }}
        title="Retirer des favoris"
        message="Voulez-vous retirer cette offre de vos favoris ?"
        confirmText="Retirer"
      />

      <CompareJobsModal isOpen={isCompareModalOpen} onClose={() => setIsCompareModalOpen(false)} jobs={compareItems} />
    </div>
  );
}
