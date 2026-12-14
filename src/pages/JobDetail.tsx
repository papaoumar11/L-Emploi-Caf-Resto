import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  MapPin,
  Briefcase,
  Clock,
  DollarSign,
  Building2,
  ArrowLeft,
  Calendar,
  Eye,
  Share2,
  Check,
  Sparkles,
  Loader2,
  Send,
  Heart,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePageSEO } from '../hooks/usePageSEO';
import {
  JobRecord,
  getJobById,
  incrementJobViews,
  applyToJob,
  getCandidateProfile,
  listFavoriteJobs,
  addFavoriteJob,
  removeFavoriteJob,
  formatRelativeDateFr,
  timestampToMillis,
} from '../services/firestoreService';
import { apiPostAuthed } from '../services/apiClient';
import { validateAndUploadCvDocument } from '../services/storageService';
import { isValidRouteId } from '../utils/urlValidation';

export default function JobDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { firebaseUser, userProfile, isAdmin, getIdToken } = useAuth();
  const { addToast } = useToast();

  const [job, setJob] = useState<JobRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [copied, setCopied] = useState(false);

  const [coverLetter, setCoverLetter] = useState('');
  const [cvFileName, setCvFileName] = useState('');
  const [cvStoragePath, setCvStoragePath] = useState('');
  const [selectedCvFile, setSelectedCvFile] = useState<File | null>(null);
  const [isApplying, setIsApplying] = useState(false);
  const [hasApplied, setHasApplied] = useState(false);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);

  useEffect(() => {
    if (!isValidRouteId(id)) {
      setJob(null);
      setNotFound(true);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setNotFound(false);

    getJobById(id)
      .then((res) => {
        if (!active) return;
        const canViewUnpublished =
          res && (res.status === 'published' || isAdmin || (firebaseUser && res.recruiterId === firebaseUser.uid));
        if (!res || !canViewUnpublished) {
          setJob(null);
          setNotFound(true);
        } else {
          setJob(res);
        }
      })
      .catch(() => {
        if (active) {
          setJob(null);
          setNotFound(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, firebaseUser?.uid, isAdmin]);

  useEffect(() => {
    if (!job || !firebaseUser) return;
    if (job.status === 'published' && job.recruiterId !== firebaseUser.uid) {
      void incrementJobViews(job.id);
    }
    listFavoriteJobs(firebaseUser.uid)
      .then((favs) => setIsFavorite(favs.some((f) => f.jobId === job.id)))
      .catch(() => {});
    getCandidateProfile(firebaseUser.uid)
      .then((prof) => {
        if (prof?.cvFileName) setCvFileName(prof.cvFileName);
        if (prof?.cvStoragePath) setCvStoragePath(prof.cvStoragePath);
      })
      .catch(() => {});
  }, [job, firebaseUser]);

  const jobPostingJsonLd =
    job && job.status === 'published'
      ? {
          '@context': 'https://schema.org',
          '@type': 'JobPosting',
          title: job.title,
          description: job.description,
          datePosted: new Date(timestampToMillis(job.createdAt) || Date.now()).toISOString(),
          validThrough: job.deadline || undefined,
          employmentType: job.contractType,
          hiringOrganization: {
            '@type': 'Organization',
            name: job.companyName,
          },
          jobLocation: {
            '@type': 'Place',
            address: {
              '@type': 'PostalAddress',
              addressLocality: job.city,
              addressCountry: job.country,
            },
          },
          baseSalary:
            job.salaryMin > 0
              ? {
                  '@type': 'MonetaryAmount',
                  currency: job.currency || 'MAD',
                  value: {
                    '@type': 'QuantitativeValue',
                    minValue: job.salaryMin,
                    maxValue: job.salaryMax,
                    unitText: 'MONTH',
                  },
                }
              : undefined,
        }
      : null;

  usePageSEO({
    title: job ? `${job.title} — ${job.companyName} (${job.city})` : "Détail de l'offre",
    description: job
      ? `${job.title} chez ${job.companyName} à ${job.city}, ${job.country}. Contrat ${job.contractType} — ${job.salaryDisplay}.`
      : "Consultez les détails de cette offre d'emploi dans la restauration et l'hôtellerie.",
    canonicalPath: id ? `/jobs/${id}` : '/jobs',
    jsonLd: jobPostingJsonLd,
  });

  const handleToggleFavorite = async () => {
    if (!job) return;
    if (!firebaseUser) {
      addToast('Connectez-vous pour enregistrer cette offre.', 'info');
      navigate('/login');
      return;
    }
    try {
      if (isFavorite) {
        await removeFavoriteJob(firebaseUser.uid, job.id);
        setIsFavorite(false);
        addToast('Offre retirée des favoris', 'info');
      } else {
        await addFavoriteJob(firebaseUser.uid, job);
        setIsFavorite(true);
        addToast('Offre sauvegardée dans vos favoris !', 'success');
      }
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Erreur favoris.', 'error');
    }
  };

  const handleGenerateCoverLetter = async () => {
    if (!job) return;
    if (!firebaseUser) {
      addToast("Connectez-vous pour utiliser l'assistant IA Gemini.", 'info');
      navigate('/login');
      return;
    }
    setIsGeneratingAI(true);
    try {
      const token = await getIdToken();
      const cand = await getCandidateProfile(firebaseUser.uid);
      const profileText = cand
        ? `${cand.displayName}, ${cand.jobTitle}, ${cand.experienceYears || 0} ans d'expérience à ${cand.city}. Compétences: ${(cand.skills || []).join(', ')}. ${cand.bio || ''}`
        : userProfile?.displayName || '';
      const res = await apiPostAuthed<{ text: string }>('/api/ai/cover-letter', token, {
        jobTitle: job.title,
        companyName: job.companyName,
        jobDescription: job.description,
        candidateProfile: profileText,
      });
      setCoverLetter(res.text);
      addToast('Lettre générée par Gemini IA !', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Erreur IA.', 'error');
    } finally {
      setIsGeneratingAI(false);
    }
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!job) return;
    if (!firebaseUser) {
      addToast('Connectez-vous pour postuler à cette offre.', 'info');
      navigate('/login', { state: { from: `/jobs/${job.id}` } });
      return;
    }
    if (userProfile?.role === 'recruiter') {
      addToast('Connectez-vous avec un compte Candidat pour postuler à une offre.', 'error');
      return;
    }
    setIsApplying(true);
    try {
      let finalCvName = cvFileName;
      let finalCvStoragePath = cvStoragePath;

      if (selectedCvFile) {
        const token = await getIdToken();
        const uploaded = await validateAndUploadCvDocument({
          file: selectedCvFile,
          token,
          scope: 'application',
          recruiterId: job.recruiterId,
        });
        finalCvName = uploaded.sanitizedName;
        finalCvStoragePath = uploaded.storagePath;
      }

      await applyToJob({
        job,
        candidateId: firebaseUser.uid,
        candidateName: userProfile?.displayName || firebaseUser.displayName || 'Candidat',
        coverLetter: coverLetter.trim() || 'Candidature transmise depuis la plateforme.',
        cvFileName: finalCvName,
        cvStoragePath: finalCvStoragePath,
      });
      setHasApplied(true);
      addToast('Candidature envoyée avec succès !', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Impossible de postuler.', 'error');
    } finally {
      setIsApplying(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-28 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
      </div>
    );
  }

  if (notFound || !job) {
    return (
      <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-32 pb-20 px-4">
        <div className="max-w-lg mx-auto bg-white dark:bg-dark-800 rounded-2xl p-8 border border-dark-100 dark:border-dark-700 text-center">
          <h1 className="text-2xl font-bold text-dark-900 dark:text-white mb-2">Offre introuvable</h1>
          <p className="text-sm text-dark-600 dark:text-dark-300 mb-6">
            Cette offre d'emploi n'est plus disponible, a été dépubliée ou l'identifiant est invalide.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="px-5 py-2.5 border border-dark-200 dark:border-dark-700 rounded-md font-semibold text-sm text-dark-700 dark:text-dark-200 hover:bg-dark-50 dark:hover:bg-dark-700 cursor-pointer"
            >
              Page précédente
            </button>
            <Link
              to="/jobs"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary-500 text-white rounded-md font-semibold text-sm hover:bg-primary-600"
            >
              <ArrowLeft className="w-4 h-4" /> Voir toutes les offres
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-28 pb-20">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-6xl">
        <Link
          to="/jobs"
          className="inline-flex items-center gap-2 text-sm font-medium text-dark-600 dark:text-dark-300 hover:text-primary-500 mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> Toutes les offres d'emploi
        </Link>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Job Description */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-6 sm:p-8 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
                <div>
                  <div className="flex flex-wrap gap-2 mb-2">
                    <span className="px-2.5 py-1 bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400 text-xs font-semibold rounded">
                      {job.sector}
                    </span>
                    <span className="px-2.5 py-1 bg-dark-100 dark:bg-dark-700 text-dark-700 dark:text-dark-200 text-xs font-semibold rounded">
                      {job.establishmentType}
                    </span>
                    {job.urgent && (
                      <span className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 text-xs font-semibold rounded">
                        Recrutement urgent
                      </span>
                    )}
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-dark-900 dark:text-white mb-2">
                    {job.title}
                  </h1>
                  <Link
                    to={`/company-profile/${job.companyId}`}
                    className="inline-flex items-center gap-2 text-primary-600 dark:text-primary-400 font-semibold hover:underline"
                  >
                    <Building2 className="w-4 h-4" /> {job.companyName}
                  </Link>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      void navigator.clipboard.writeText(window.location.href);
                      setCopied(true);
                      addToast("Lien de l'offre copié", 'info');
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="p-2.5 rounded-lg border border-dark-200 dark:border-dark-700 text-dark-600 dark:text-dark-300 hover:border-primary-500 cursor-pointer"
                    title="Partager"
                  >
                    {copied ? <Check className="w-5 h-5 text-emerald-500" /> : <Share2 className="w-5 h-5" />}
                  </button>
                  <button
                    onClick={handleToggleFavorite}
                    className={`p-2.5 rounded-lg border transition-colors cursor-pointer ${
                      isFavorite
                        ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20 text-primary-500'
                        : 'border-dark-200 dark:border-dark-700 text-dark-600 dark:text-dark-300'
                    }`}
                    title="Ajouter aux favoris"
                  >
                    <Heart className={`w-5 h-5 ${isFavorite ? 'fill-current' : ''}`} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-dark-50 dark:bg-dark-900 rounded-xl border border-dark-100 dark:border-dark-700 mb-6 text-sm">
                <div>
                  <span className="text-xs text-dark-500 block">Localisation</span>
                  <span className="font-semibold text-dark-900 dark:text-white flex items-center gap-1 mt-0.5">
                    <MapPin className="w-4 h-4 text-primary-500 shrink-0" /> {job.city}, {job.country}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-dark-500 block">Contrat</span>
                  <span className="font-semibold text-dark-900 dark:text-white flex items-center gap-1 mt-0.5">
                    <Briefcase className="w-4 h-4 text-primary-500 shrink-0" /> {job.contractType}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-dark-500 block">Salaire</span>
                  <span className="font-semibold text-dark-900 dark:text-white flex items-center gap-1 mt-0.5">
                    <DollarSign className="w-4 h-4 text-emerald-500 shrink-0" /> {job.salaryDisplay}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-dark-500 block">Expérience</span>
                  <span className="font-semibold text-dark-900 dark:text-white flex items-center gap-1 mt-0.5">
                    <Clock className="w-4 h-4 text-amber-500 shrink-0" /> {job.experienceLevel}
                  </span>
                </div>
              </div>

              <div className="space-y-6 text-dark-700 dark:text-dark-300 leading-relaxed">
                <div>
                  <h2 className="text-lg font-bold text-dark-900 dark:text-white mb-2">Description du poste</h2>
                  <p className="whitespace-pre-line text-sm sm:text-base">{job.description}</p>
                </div>

                {job.requirements && (
                  <div>
                    <h2 className="text-lg font-bold text-dark-900 dark:text-white mb-2">Profil recherché</h2>
                    <p className="whitespace-pre-line text-sm sm:text-base">{job.requirements}</p>
                  </div>
                )}
              </div>

              <div className="mt-6 pt-5 border-t border-dark-100 dark:border-dark-700 flex flex-wrap items-center gap-4 text-xs text-dark-500">
                <span className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" /> Publiée {formatRelativeDateFr(job.createdAt)}
                </span>
                {job.deadline && <span>Date limite : {job.deadline}</span>}
                <span className="flex items-center gap-1">
                  <Eye className="w-4 h-4" /> {job.views} vues
                </span>
              </div>
            </div>
          </div>

          {/* Apply Box */}
          <div className="space-y-6">
            <div className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-6 shadow-sm sticky top-24">
              <h2 className="text-xl font-bold text-dark-900 dark:text-white mb-2">Postuler à cette offre</h2>
              <p className="text-xs text-dark-500 dark:text-dark-400 mb-5">
                Votre candidature est transmise directement au recruteur de {job.companyName}.
              </p>

              {hasApplied ? (
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-sm">
                  <strong>Candidature envoyée !</strong> Suivez son avancement dans votre{' '}
                  <Link to="/candidates" className="underline font-semibold">
                    Espace Candidat
                  </Link>
                  .
                </div>
              ) : (
                <form onSubmit={handleApply} className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-sm font-medium text-dark-700 dark:text-dark-300">
                        Message / Lettre de motivation
                      </label>
                      <button
                        type="button"
                        onClick={handleGenerateCoverLetter}
                        disabled={isGeneratingAI}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary-500 hover:text-primary-600 cursor-pointer disabled:opacity-50"
                      >
                        {isGeneratingAI ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        Générer avec Gemini IA
                      </button>
                    </div>
                    <textarea
                      required
                      value={coverLetter}
                      onChange={(e) => setCoverLetter(e.target.value)}
                      placeholder="Présentez brièvement votre expérience et votre motivation..."
                      className="w-full h-36 p-3 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-lg text-sm text-dark-900 dark:text-white focus:outline-none focus:border-primary-500 resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-dark-700 dark:text-dark-300 mb-1">
                      Joindre ou remplacer le CV (PDF, DOC, DOCX, max 5 Mo)
                    </label>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.txt"
                      onChange={(e) => setSelectedCvFile(e.target.files?.[0] || null)}
                      className="w-full text-xs text-dark-600 dark:text-dark-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-dark-100 dark:file:bg-dark-700 file:text-xs file:font-semibold file:cursor-pointer"
                    />
                  </div>

                  {(selectedCvFile || cvFileName) && (
                    <div className="text-xs text-dark-500 dark:text-dark-400 bg-dark-50 dark:bg-dark-900 p-2.5 rounded-lg border border-dark-100 dark:border-dark-700">
                      CV associé :{' '}
                      <strong className="text-dark-800 dark:text-white">
                        {selectedCvFile?.name || cvFileName}
                      </strong>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isApplying}
                    className="w-full py-3 bg-primary-500 hover:bg-primary-600 disabled:opacity-50 text-white font-semibold rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isApplying ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-4 h-4" />}
                    Envoyer ma candidature
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
