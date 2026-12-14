import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Briefcase,
  Eye,
  TrendingUp,
  Plus,
  MapPin,
  Edit,
  Trash2,
  Sparkles,
  Loader2,
  Building2,
  MessageSquare,
  CheckCircle2,
  Globe,
  PauseCircle,
  PlayCircle,
  Search,
  Download,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { usePageSEO } from '../hooks/usePageSEO';
import ContactCandidateModal from '../components/ContactCandidateModal';
import CVPreviewModal from '../components/CVPreviewModal';
import ConfirmModal from '../components/ConfirmModal';
import {
  MOROCCO_CITIES,
  SUPPORTED_COUNTRIES,
  HOSPITALITY_SECTORS,
  ESTABLISHMENT_TYPES,
} from '../data/moroccoLocations';
import {
  JobRecord,
  ApplicationRecord,
  ApplicationStatus,
  CandidateProfileRecord,
  CompanyRecord,
  SubscriptionRecord,
  ContractType,
  JobStatus,
  getCompany,
  upsertCompany,
  listRecruiterJobs,
  createJob,
  updateJob,
  deleteJob,
  listRecruiterApplications,
  updateApplicationStatus,
  listCandidateProfiles,
  ensureFreeSubscription,
  formatRelativeDateFr,
} from '../services/firestoreService';
import { apiPostAuthed } from '../services/apiClient';
import { getProtectedDocumentDownloadUrl } from '../services/storageService';

type RecruiterTab = 'offres' | 'candidatures' | 'cvtheque' | 'entreprise';

const PIPELINE_STATUSES: ApplicationStatus[] = [
  'Nouvelle',
  "En cours d'examen",
  'Présélectionnée',
  'Entretien',
  'Acceptée',
  'Refusée',
];

export default function RecruiterDashboard() {
  usePageSEO({
    title: 'Espace Recruteur',
    description: "Publiez vos offres, suivez les candidatures et gérez votre établissement sur L'Emploi Café & Resto.",
    noIndex: true,
  });

  const { addToast } = useToast();
  const { firebaseUser, userProfile, isAdmin, getIdToken } = useAuth();

  const [activeTab, setActiveTab] = useState<RecruiterTab>('offres');
  const [loading, setLoading] = useState(true);

  const [company, setCompany] = useState<CompanyRecord | null>(null);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [candidates, setCandidates] = useState<CandidateProfileRecord[]>([]);
  const [subscription, setSubscription] = useState<SubscriptionRecord | null>(null);

  // Company form
  const [compName, setCompName] = useState('');
  const [compSector, setCompSector] = useState('Restauration & Hôtellerie');
  const [compCity, setCompCity] = useState('Casablanca');
  const [compCountry, setCompCountry] = useState('Maroc');
  const [compSize, setCompSize] = useState('10-50 employés');
  const [compWebsite, setCompWebsite] = useState('');
  const [compDesc, setCompDesc] = useState('');
  const [savingComp, setSavingComp] = useState(false);

  // Job Create/Edit Modal
  const [isJobModalOpen, setIsJobModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<JobRecord | null>(null);
  const [jobToDelete, setJobToDelete] = useState<string | null>(null);

  const [jobTitle, setJobTitle] = useState('');
  const [jobSector, setJobSector] = useState(HOSPITALITY_SECTORS[0]);
  const [jobEstablishment, setJobEstablishment] = useState(ESTABLISHMENT_TYPES[0]);
  const [jobCity, setJobCity] = useState('Casablanca');
  const [jobCountry, setJobCountry] = useState('Maroc');
  const [jobContract, setJobContract] = useState<ContractType>('CDI');
  const [jobSchedule, setJobSchedule] = useState('Temps plein');
  const [jobExp, setJobExp] = useState('1 à 3 ans');
  const [jobSalaryMin, setJobSalaryMin] = useState(5000);
  const [jobSalaryMax, setJobSalaryMax] = useState(8000);
  const [jobSalaryDisplay, setJobSalaryDisplay] = useState('5 000 - 8 000 MAD/mois');
  const [jobDeadline, setJobDeadline] = useState('');
  const [jobStatus, setJobStatus] = useState<JobStatus>('published');
  const [jobUrgent, setJobUrgent] = useState(false);
  const [jobDescription, setJobDescription] = useState('');
  const [jobRequirements, setJobRequirements] = useState('');
  const [savingJob, setSavingJob] = useState(false);
  const [aiJobBusy, setAiJobBusy] = useState(false);

  // Filters & Modals
  const [jobSearch, setJobSearch] = useState('');
  const [cvSearch, setCvSearch] = useState('');
  const [previewCandidate, setPreviewCandidate] = useState<CandidateProfileRecord | null>(null);
  const [contactTarget, setContactTarget] = useState<{ id: string; name: string; jobId?: string } | null>(null);

  const loadRecruiterData = async (uid: string) => {
    setLoading(true);
    try {
      const [comp, myJobs, myApps, candList, sub] = await Promise.all([
        getCompany(uid),
        listRecruiterJobs(uid),
        listRecruiterApplications(uid),
        listCandidateProfiles(40),
        ensureFreeSubscription(uid),
      ]);

      setCompany(comp);
      setCompName(comp?.name || `${userProfile?.displayName || 'Mon'} Établissement`);
      setCompSector(comp?.sector || 'Restauration & Hôtellerie');
      setCompCity(comp?.city || userProfile?.city || 'Casablanca');
      setCompCountry(comp?.country || userProfile?.country || 'Maroc');
      setCompSize(comp?.size || '10-50 employés');
      setCompWebsite(comp?.website || '');
      setCompDesc(comp?.description || '');

      setJobs(myJobs);
      setApplications(myApps);
      setCandidates(candList);
      setSubscription(sub);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Erreur chargement espace recruteur.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (firebaseUser) {
      void loadRecruiterData(firebaseUser.uid);
    }
  }, [firebaseUser?.uid]);

  if (!firebaseUser) return null;

  // Real computed KPIs (ZERO fabricated numbers)
  const publishedJobsCount = jobs.filter((j) => j.status === 'published').length;
  const totalApplicationsCount = applications.length;
  const totalViewsCount = jobs.reduce((sum, j) => sum + (j.views || 0), 0);
  const selectedCandidatesCount = applications.filter((a) =>
    ['Présélectionnée', 'Entretien', 'Acceptée'].includes(a.status)
  ).length;
  const conversionRate =
    totalViewsCount > 0 ? `${((totalApplicationsCount / totalViewsCount) * 100).toFixed(1)}%` : '0%';

  const offerLimit = subscription?.offerLimit ?? 1;
  const canPublishMore = publishedJobsCount < offerLimit;

  const openCreateJobModal = () => {
    setEditingJob(null);
    setJobTitle('');
    setJobSector(HOSPITALITY_SECTORS[0]);
    setJobEstablishment(ESTABLISHMENT_TYPES[0]);
    setJobCity(compCity || 'Casablanca');
    setJobCountry(compCountry || 'Maroc');
    setJobContract('CDI');
    setJobSchedule('Temps plein');
    setJobExp('1 à 3 ans');
    setJobSalaryMin(5000);
    setJobSalaryMax(8000);
    setJobSalaryDisplay('5 000 - 8 000 MAD/mois');
    setJobDeadline('');
    setJobStatus(canPublishMore ? 'published' : 'draft');
    setJobUrgent(false);
    setJobDescription('');
    setJobRequirements('');
    setIsJobModalOpen(true);
  };

  const openEditJobModal = (job: JobRecord) => {
    setEditingJob(job);
    setJobTitle(job.title);
    setJobSector(job.sector);
    setJobEstablishment(job.establishmentType);
    setJobCity(job.city);
    setJobCountry(job.country);
    setJobContract(job.contractType);
    setJobSchedule(job.workSchedule);
    setJobExp(job.experienceLevel);
    setJobSalaryMin(job.salaryMin);
    setJobSalaryMax(job.salaryMax);
    setJobSalaryDisplay(job.salaryDisplay);
    setJobDeadline(job.deadline || '');
    setJobStatus(job.status);
    setJobUrgent(job.urgent);
    setJobDescription(job.description);
    setJobRequirements(job.requirements || '');
    setIsJobModalOpen(true);
  };

  const handleSaveJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (jobStatus === 'published' && (!editingJob || editingJob.status !== 'published') && !canPublishMore) {
      addToast(
        `Limite de votre forfait atteinte (${publishedJobsCount}/${offerLimit} offre(s) publiée(s)). Passez au pack supérieur ou enregistrez en brouillon.`,
        'error'
      );
      return;
    }

    setSavingJob(true);
    try {
      const effectiveCompanyName = compName.trim() || 'Établissement';
      if (!company) {
        await upsertCompany(firebaseUser.uid, {
          name: effectiveCompanyName,
          sector: compSector,
          city: compCity,
          country: compCountry,
          size: compSize,
          description: compDesc,
          website: compWebsite,
        });
      }

      const payload = {
        title: jobTitle,
        companyId: firebaseUser.uid,
        companyName: effectiveCompanyName,
        recruiterId: firebaseUser.uid,
        description: jobDescription,
        requirements: jobRequirements,
        sector: jobSector,
        establishmentType: jobEstablishment,
        city: jobCity,
        country: jobCountry,
        contractType: jobContract,
        workSchedule: jobSchedule,
        experienceLevel: jobExp,
        salaryMin: jobSalaryMin,
        salaryMax: jobSalaryMax,
        salaryDisplay: jobSalaryDisplay || `${jobSalaryMin} - ${jobSalaryMax} MAD`,
        currency: 'MAD',
        status: jobStatus,
        urgent: jobUrgent,
        deadline: jobDeadline,
      };

      if (editingJob) {
        await updateJob(editingJob.id, editingJob, payload);
        addToast('Offre mise à jour !', 'success');
      } else {
        await createJob(payload);
        addToast('Offre créée avec succès !', 'success');
      }

      setIsJobModalOpen(false);
      setJobs(await listRecruiterJobs(firebaseUser.uid));
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Erreur lors de l'enregistrement.", 'error');
    } finally {
      setSavingJob(false);
    }
  };

  const handleToggleJobStatus = async (job: JobRecord) => {
    const nextStatus: JobStatus = job.status === 'published' ? 'draft' : 'published';
    if (nextStatus === 'published' && !canPublishMore) {
      addToast(`Votre forfait limite à ${offerLimit} offre(s) publiée(s) simultanée(s).`, 'error');
      return;
    }
    try {
      await updateJob(job.id, job, { status: nextStatus });
      setJobs(await listRecruiterJobs(firebaseUser.uid));
      addToast(nextStatus === 'published' ? 'Offre publiée !' : 'Offre dépubliée (brouillon).', 'info');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Erreur statut.', 'error');
    }
  };

  const handleGenerateJobWithAI = async () => {
    if (!jobTitle.trim()) {
      addToast('Indiquez d’abord le titre du poste.', 'info');
      return;
    }
    setAiJobBusy(true);
    try {
      const token = await getIdToken();
      const res = await apiPostAuthed<{ text: string }>('/api/ai/generate-job-ad', token, {
        title: jobTitle,
        companyName: compName,
        city: jobCity,
        contractType: jobContract,
        notes: `${jobEstablishment}, salaire ${jobSalaryDisplay}, expérience ${jobExp}`,
      });
      setJobDescription(res.text);
      addToast('Annonce générée par Gemini IA !', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Erreur IA.', 'error');
    } finally {
      setAiJobBusy(false);
    }
  };

  const handleCorrectJobWithAI = async () => {
    if (jobDescription.trim().length < 20) {
      addToast('Saisissez au moins 20 caractères pour corriger la description.', 'info');
      return;
    }
    setAiJobBusy(true);
    try {
      const token = await getIdToken();
      const res = await apiPostAuthed<{ text: string }>('/api/ai/correct-job', token, {
        title: jobTitle,
        description: jobDescription,
      });
      setJobDescription(res.text);
      addToast('Description corrigée et optimisée !', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Erreur IA.', 'error');
    } finally {
      setAiJobBusy(false);
    }
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingComp(true);
    try {
      await upsertCompany(firebaseUser.uid, {
        name: compName.trim(),
        sector: compSector,
        city: compCity,
        country: compCountry,
        size: compSize,
        website: compWebsite,
        description: compDesc,
      });
      setCompany(await getCompany(firebaseUser.uid));
      addToast('Fiche établissement mise à jour !', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Erreur sauvegarde entreprise.', 'error');
    } finally {
      setSavingComp(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-28 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
      </div>
    );
  }

  const filteredJobs = jobs.filter((j) =>
    `${j.title} ${j.city}`.toLowerCase().includes(jobSearch.toLowerCase())
  );

  const filteredCandidates = candidates.filter((c) =>
    `${c.displayName} ${c.jobTitle} ${c.city} ${(c.skills || []).join(' ')}`
      .toLowerCase()
      .includes(cvSearch.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-28 pb-20">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-dark-900 dark:text-white mb-1">Espace Recruteur</h1>
            <p className="text-dark-600 dark:text-dark-300 text-sm">
              Établissement : <strong>{compName}</strong> • Forfait actuel :{' '}
              <span className="uppercase font-semibold text-primary-500">{subscription?.planId || 'free'}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/pricing"
              className="px-4 py-2.5 border border-dark-200 dark:border-dark-700 bg-white dark:bg-dark-800 rounded-md text-sm font-semibold text-dark-800 dark:text-white hover:border-primary-500"
            >
              Tarifs & Packs
            </Link>
            <button
              onClick={openCreateJobModal}
              className="bg-primary-500 hover:bg-primary-600 text-white px-5 py-2.5 rounded-md font-semibold shadow-sm transition-all flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-5 h-5" /> Publier une offre
            </button>
          </div>
        </div>

        {/* Real Computed KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
          {[
            { title: 'Offres publiées', count: publishedJobsCount, icon: Briefcase },
            { title: 'Candidatures reçues', count: totalApplicationsCount, icon: Users },
            { title: 'Vues totales', count: totalViewsCount, icon: Eye },
            { title: 'Sélectionnés / Entretien', count: selectedCandidatesCount, icon: CheckCircle2 },
            { title: 'Taux de conversion', count: conversionRate, icon: TrendingUp },
          ].map((stat) => (
            <div
              key={stat.title}
              className="bg-white dark:bg-dark-800 rounded-xl border border-dark-100 dark:border-dark-700 p-5 shadow-sm"
            >
              <div className="w-10 h-10 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-500 flex items-center justify-center mb-3">
                <stat.icon className="w-5 h-5" />
              </div>
              <div className="text-dark-500 dark:text-dark-400 text-xs font-medium">{stat.title}</div>
              <div className="text-2xl font-bold text-dark-900 dark:text-white mt-1">{stat.count}</div>
            </div>
          ))}
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 mb-6">
          {[
            { id: 'offres', label: `Mes Offres (${jobs.length})` },
            { id: 'candidatures', label: `Candidatures (${applications.length})` },
            { id: 'cvtheque', label: `CVthèque (${candidates.length})` },
            { id: 'entreprise', label: 'Mon Établissement' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as RecruiterTab)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === t.id
                  ? 'bg-primary-500 text-white'
                  : 'bg-white dark:bg-dark-800 text-dark-700 dark:text-dark-300 border border-dark-200 dark:border-dark-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            {activeTab === 'offres' && (
              <div className="bg-white dark:bg-dark-800 rounded-xl border border-dark-100 dark:border-dark-700 overflow-hidden shadow-sm">
                <div className="p-6 border-b border-dark-100 dark:border-dark-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <h2 className="font-bold text-lg text-dark-900 dark:text-white">
                    Gestion des offres ({publishedJobsCount}/{offerLimit} publiée(s))
                  </h2>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-dark-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={jobSearch}
                      onChange={(e) => setJobSearch(e.target.value)}
                      placeholder="Filtrer mes offres..."
                      className="w-full bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 text-sm rounded-lg pl-9 pr-3 py-1.5"
                    />
                  </div>
                </div>

                {filteredJobs.length === 0 ? (
                  <div className="p-10 text-center text-sm text-dark-500">
                    Vous n'avez pas encore créé d'offre d'emploi. Cliquez sur « Publier une offre » pour démarrer.
                  </div>
                ) : (
                  <div className="divide-y divide-dark-100 dark:divide-dark-700">
                    {filteredJobs.map((job) => {
                      const appCount = applications.filter((a) => a.jobId === job.id).length;
                      return (
                        <div key={job.id} className="p-6 space-y-4">
                          <div className="flex flex-wrap justify-between items-start gap-4">
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                <Link
                                  to={`/jobs/${job.id}`}
                                  className="font-bold text-lg text-dark-900 dark:text-white hover:text-primary-500"
                                >
                                  {job.title}
                                </Link>
                                <span
                                  className={`px-2 py-0.5 text-xs font-semibold rounded ${
                                    job.status === 'published'
                                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400'
                                      : 'bg-dark-100 text-dark-600 dark:bg-dark-700 dark:text-dark-300'
                                  }`}
                                >
                                  {job.status === 'published' ? 'Publiée' : job.status === 'draft' ? 'Brouillon' : 'Fermée'}
                                </span>
                              </div>
                              <div className="text-sm text-dark-500 flex flex-wrap gap-3">
                                <span className="flex items-center gap-1">
                                  <MapPin className="w-4 h-4" /> {job.city}, {job.country}
                                </span>
                                <span>• {job.contractType}</span>
                                <span>• {job.salaryDisplay}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => handleToggleJobStatus(job)}
                                className="px-3 py-1.5 border border-dark-200 dark:border-dark-700 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer hover:border-primary-500"
                              >
                                {job.status === 'published' ? (
                                  <>
                                    <PauseCircle className="w-4 h-4" /> Dépublier
                                  </>
                                ) : (
                                  <>
                                    <PlayCircle className="w-4 h-4" /> Publier
                                  </>
                                )}
                              </button>
                              <button
                                onClick={() => openEditJobModal(job)}
                                className="p-2 text-dark-500 hover:text-primary-500 cursor-pointer"
                                title="Modifier"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setJobToDelete(job.id)}
                                className="p-2 text-dark-400 hover:text-red-500 cursor-pointer"
                                title="Supprimer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          <div className="flex gap-4 text-xs">
                            <span className="px-3 py-1.5 bg-dark-50 dark:bg-dark-900 rounded-md">
                              <strong>{appCount}</strong> candidature(s)
                            </span>
                            <span className="px-3 py-1.5 bg-dark-50 dark:bg-dark-900 rounded-md">
                              <strong>{job.views || 0}</strong> vue(s)
                            </span>
                            <span className="px-3 py-1.5 bg-dark-50 dark:bg-dark-900 rounded-md text-dark-500">
                              {formatRelativeDateFr(job.createdAt)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'candidatures' && (
              <div className="bg-white dark:bg-dark-800 rounded-xl border border-dark-100 dark:border-dark-700 overflow-hidden shadow-sm">
                <div className="p-6 border-b border-dark-100 dark:border-dark-700">
                  <h2 className="font-bold text-lg text-dark-900 dark:text-white">
                    Pipeline des candidatures ({applications.length})
                  </h2>
                </div>
                {applications.length === 0 ? (
                  <div className="p-10 text-center text-sm text-dark-500">
                    Aucune candidature reçue pour le moment.
                  </div>
                ) : (
                  <div className="divide-y divide-dark-100 dark:divide-dark-700">
                    {applications.map((app) => (
                      <div key={app.id} className="p-6 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <Link
                              to={`/candidate-profile/${app.candidateId}`}
                              className="font-bold text-dark-900 dark:text-white hover:text-primary-500"
                            >
                              {app.candidateName}
                            </Link>
                            <div className="text-xs text-dark-500">
                              Pour : <strong>{app.jobTitle}</strong> • {formatRelativeDateFr(app.createdAt)}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={app.status}
                              disabled={!isAdmin && (app.status === 'Acceptée' || app.status === 'Refusée')}
                              onChange={async (e) => {
                                try {
                                  const next = e.target.value as ApplicationStatus;
                                  await updateApplicationStatus(app, next);
                                  setApplications(await listRecruiterApplications(firebaseUser.uid));
                                  addToast(`Statut mis à jour : ${next}`, 'success');
                                } catch (err) {
                                  addToast(
                                    err instanceof Error ? err.message : 'Transition de statut non autorisée.',
                                    'error'
                                  );
                                }
                              }}
                              className="px-3 py-1.5 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-xs font-semibold text-dark-900 dark:text-white cursor-pointer disabled:opacity-60"
                            >
                              {PIPELINE_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>

                            {app.cvStoragePath && (
                              <button
                                onClick={async () => {
                                  try {
                                    const url = await getProtectedDocumentDownloadUrl(app.cvStoragePath);
                                    const a = document.createElement('a');
                                    a.href = url;
                                    a.target = '_blank';
                                    a.rel = 'noopener noreferrer';
                                    a.download = app.cvFileName || 'cv.pdf';
                                    a.click();
                                  } catch (err) {
                                    addToast(
                                      err instanceof Error ? err.message : 'Accès au CV refusé ou indisponible.',
                                      'error'
                                    );
                                  }
                                }}
                                className="px-3 py-1.5 border border-dark-200 dark:border-dark-700 hover:border-primary-500 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" /> CV
                              </button>
                            )}

                            <button
                              onClick={() =>
                                setContactTarget({
                                  id: app.candidateId,
                                  name: app.candidateName,
                                  jobId: app.jobId,
                                })
                              }
                              className="px-3 py-1.5 bg-primary-500 hover:bg-primary-600 text-white rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer"
                            >
                              <MessageSquare className="w-3.5 h-3.5" /> Contacter
                            </button>
                          </div>
                        </div>

                        {app.coverLetter && (
                          <p className="text-sm text-dark-600 dark:text-dark-300 bg-dark-50 dark:bg-dark-900 p-3 rounded-lg whitespace-pre-line">
                            {app.coverLetter}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'cvtheque' && (
              <div className="bg-white dark:bg-dark-800 rounded-xl border border-dark-100 dark:border-dark-700 overflow-hidden shadow-sm">
                <div className="p-6 border-b border-dark-100 dark:border-dark-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <h2 className="font-bold text-lg text-dark-900 dark:text-white">CVthèque Candidats</h2>
                  <input
                    type="text"
                    value={cvSearch}
                    onChange={(e) => setCvSearch(e.target.value)}
                    placeholder="Rechercher poste, ville, compétence..."
                    className="w-full sm:w-64 px-3 py-1.5 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-lg text-sm"
                  />
                </div>
                {filteredCandidates.length === 0 ? (
                  <div className="p-10 text-center text-sm text-dark-500">Aucun profil candidat trouvé.</div>
                ) : (
                  <div className="divide-y divide-dark-100 dark:divide-dark-700">
                    {filteredCandidates.map((cand) => (
                      <div key={cand.uid} className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <Link
                            to={`/candidate-profile/${cand.uid}`}
                            className="font-bold text-dark-900 dark:text-white hover:text-primary-500"
                          >
                            {cand.displayName}
                          </Link>
                          <div className="text-sm text-primary-600 dark:text-primary-400 font-medium">
                            {cand.jobTitle || 'Candidat CHR'}
                          </div>
                          <div className="text-xs text-dark-500 mt-1">
                            {cand.city}, {cand.country} • {cand.experienceYears ?? 0} ans d'exp.
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            onClick={() => setPreviewCandidate(cand)}
                            className="px-3 py-1.5 border border-dark-200 dark:border-dark-700 rounded-md text-xs font-semibold cursor-pointer"
                          >
                            Aperçu CV
                          </button>
                          <button
                            onClick={() => setContactTarget({ id: cand.uid, name: cand.displayName })}
                            className="px-3 py-1.5 bg-primary-500 text-white rounded-md text-xs font-semibold cursor-pointer"
                          >
                            Contacter
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'entreprise' && (
              <form
                onSubmit={handleSaveCompany}
                className="bg-white dark:bg-dark-800 rounded-xl border border-dark-100 dark:border-dark-700 p-6 space-y-4 shadow-sm"
              >
                <h2 className="font-bold text-lg text-dark-900 dark:text-white flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-primary-500" /> Fiche Établissement
                </h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Nom de l'établissement</label>
                    <input
                      type="text"
                      required
                      value={compName}
                      onChange={(e) => setCompName(e.target.value)}
                      className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Secteur</label>
                    <input
                      type="text"
                      value={compSector}
                      onChange={(e) => setCompSector(e.target.value)}
                      className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Ville</label>
                    <input
                      list="rec-cities"
                      type="text"
                      value={compCity}
                      onChange={(e) => setCompCity(e.target.value)}
                      className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
                    />
                    <datalist id="rec-cities">
                      {MOROCCO_CITIES.map((c) => (
                        <option key={c.name} value={c.name} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Pays</label>
                    <select
                      value={compCountry}
                      onChange={(e) => setCompCountry(e.target.value)}
                      className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
                    >
                      {SUPPORTED_COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Effectif</label>
                    <input
                      type="text"
                      value={compSize}
                      onChange={(e) => setCompSize(e.target.value)}
                      className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Site web</label>
                    <div className="relative">
                      <Globe className="w-4 h-4 text-dark-400 absolute left-3 top-2.5" />
                      <input
                        type="url"
                        value={compWebsite}
                        onChange={(e) => setCompWebsite(e.target.value)}
                        placeholder="https://..."
                        className="w-full pl-9 pr-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
                      />
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Présentation de l'établissement</label>
                  <textarea
                    rows={4}
                    value={compDesc}
                    onChange={(e) => setCompDesc(e.target.value)}
                    className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={savingComp}
                    className="px-6 py-2.5 bg-primary-500 text-white rounded-md text-sm font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    {savingComp && <Loader2 className="w-4 h-4 animate-spin" />}
                    Enregistrer la fiche
                  </button>
                  <Link
                    to={`/company-profile/${firebaseUser.uid}`}
                    className="text-sm font-semibold text-primary-500 hover:underline"
                  >
                    Voir ma page publique →
                  </Link>
                </div>
              </form>
            )}
          </div>

          {/* Right Sidebar */}
          <div className="space-y-6">
            <div className="bg-dark-900 rounded-xl p-6 text-white border border-dark-800 shadow-sm">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-full bg-primary-500 flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-white" />
                </div>
                <h3 className="font-bold text-lg">Assistant IA Recruteur</h3>
              </div>
              <p className="text-dark-300 text-sm mb-5">
                Utilisez Gemini IA pour rédiger vos annonces ou corriger vos descriptions de poste en un clic.
              </p>
              <button
                onClick={openCreateJobModal}
                className="w-full py-2.5 px-4 bg-primary-500 hover:bg-primary-600 rounded-md text-sm font-semibold transition-colors cursor-pointer"
              >
                Créer une annonce assistée par IA
              </button>
            </div>

            <div className="bg-white dark:bg-dark-800 rounded-xl border border-dark-100 dark:border-dark-700 p-6 shadow-sm">
              <h3 className="font-bold text-dark-900 dark:text-white mb-3">Pack & Quotas</h3>
              <div className="bg-primary-50 dark:bg-primary-900/10 border border-primary-200 dark:border-primary-900/50 rounded-md p-4 mb-4">
                <div className="text-sm font-bold text-primary-600 dark:text-primary-400 uppercase mb-1">
                  Forfait {subscription?.planId || 'free'}
                </div>
                <div className="text-xs text-dark-600 dark:text-dark-300 mb-2">
                  {publishedJobsCount} / {offerLimit} offre(s) active(s) simultanée(s)
                </div>
                <div className="w-full bg-dark-200 dark:bg-dark-700 rounded-full h-2">
                  <div
                    className="bg-primary-500 h-2 rounded-full"
                    style={{ width: `${Math.min(100, (publishedJobsCount / Math.max(1, offerLimit)) * 100)}%` }}
                  />
                </div>
              </div>
              <Link
                to="/pricing"
                className="block w-full py-2.5 text-center text-sm font-semibold border border-dark-200 dark:border-dark-700 hover:border-primary-500 hover:text-primary-500 rounded-md transition-colors"
              >
                Mettre à niveau / Sponsoriser
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Create/Edit Job Modal */}
      {isJobModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-dark-800 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl border border-dark-100 dark:border-dark-700">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-dark-900 dark:text-white">
                {editingJob ? "Modifier l'offre d'emploi" : "Publier une nouvelle offre d'emploi"}
              </h2>
              <button
                onClick={() => setIsJobModalOpen(false)}
                className="text-sm font-semibold text-dark-500 hover:text-dark-900 dark:hover:text-white cursor-pointer"
              >
                Fermer
              </button>
            </div>

            <form onSubmit={handleSaveJob} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Titre du poste *</label>
                  <input
                    type="text"
                    required
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="Ex: Chef de Partie (H/F)"
                    className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Secteur</label>
                  <select
                    value={jobSector}
                    onChange={(e) => setJobSector(e.target.value)}
                    className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
                  >
                    {HOSPITALITY_SECTORS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Établissement</label>
                  <select
                    value={jobEstablishment}
                    onChange={(e) => setJobEstablishment(e.target.value)}
                    className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
                  >
                    {ESTABLISHMENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Contrat</label>
                  <select
                    value={jobContract}
                    onChange={(e) => setJobContract(e.target.value as ContractType)}
                    className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
                  >
                    {(['CDI', 'CDD', 'Stage', 'Freelance', 'Saisonnier'] as const).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Ville *</label>
                  <input
                    list="job-cities-modal"
                    type="text"
                    required
                    value={jobCity}
                    onChange={(e) => setJobCity(e.target.value)}
                    className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
                  />
                  <datalist id="job-cities-modal">
                    {MOROCCO_CITIES.map((c) => (
                      <option key={c.name} value={c.name} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Pays</label>
                  <select
                    value={jobCountry}
                    onChange={(e) => setJobCountry(e.target.value)}
                    className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
                  >
                    {SUPPORTED_COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Salaire min (MAD)</label>
                  <input
                    type="number"
                    min={0}
                    value={jobSalaryMin}
                    onChange={(e) => setJobSalaryMin(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Salaire max (MAD)</label>
                  <input
                    type="number"
                    min={0}
                    value={jobSalaryMax}
                    onChange={(e) => setJobSalaryMax(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Libellé salaire affiché</label>
                  <input
                    type="text"
                    value={jobSalaryDisplay}
                    onChange={(e) => setJobSalaryDisplay(e.target.value)}
                    placeholder="Ex: 6 000 - 9 000 MAD/mois"
                    className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Expérience requise</label>
                  <select
                    value={jobExp}
                    onChange={(e) => setJobExp(e.target.value)}
                    className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
                  >
                    {['Débutant', '1 à 3 ans', '3 à 5 ans', '+5 ans'].map((e) => (
                      <option key={e} value={e}>
                        {e}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Date limite</label>
                  <input
                    type="date"
                    value={jobDeadline}
                    onChange={(e) => setJobDeadline(e.target.value)}
                    className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Statut</label>
                  <select
                    value={jobStatus}
                    onChange={(e) => setJobStatus(e.target.value as JobStatus)}
                    className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
                  >
                    <option value="published">Publiée</option>
                    <option value="draft">Brouillon</option>
                    <option value="closed">Fermée</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <label className="text-xs font-semibold">Description du poste *</label>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleGenerateJobWithAI}
                      disabled={aiJobBusy}
                      className="text-xs font-semibold text-primary-500 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Rédiger par IA
                    </button>
                    <button
                      type="button"
                      onClick={handleCorrectJobWithAI}
                      disabled={aiJobBusy}
                      className="text-xs font-semibold text-blue-500 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Corriger par IA
                    </button>
                  </div>
                </div>
                <textarea
                  required
                  rows={6}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Prérequis / Profil recherché</label>
                <textarea
                  rows={3}
                  value={jobRequirements}
                  onChange={(e) => setJobRequirements(e.target.value)}
                  className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={jobUrgent}
                  onChange={(e) => setJobUrgent(e.target.checked)}
                />
                Marquer comme recrutement urgent
              </label>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsJobModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-dark-600 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={savingJob}
                  className="px-6 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-md text-sm font-semibold flex items-center gap-2 cursor-pointer"
                >
                  {savingJob && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingJob ? 'Enregistrer les modifications' : 'Enregistrer l’offre'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={jobToDelete !== null}
        onClose={() => setJobToDelete(null)}
        onConfirm={async () => {
          if (!jobToDelete) return;
          await deleteJob(jobToDelete);
          setJobs(jobs.filter((j) => j.id !== jobToDelete));
          setJobToDelete(null);
          addToast('Offre supprimée', 'info');
        }}
        title="Supprimer l'offre"
        message="Confirmez-vous la suppression définitive de cette offre d'emploi ?"
        confirmText="Supprimer"
      />

      <CVPreviewModal
        isOpen={previewCandidate !== null}
        onClose={() => setPreviewCandidate(null)}
        candidate={previewCandidate}
      />

      {contactTarget && (
        <ContactCandidateModal
          isOpen={true}
          onClose={() => setContactTarget(null)}
          candidateId={contactTarget.id}
          candidateName={contactTarget.name}
          jobId={contactTarget.jobId}
        />
      )}
    </div>
  );
}
