import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { MapPin, Star, FileText, Eye, MessageSquare, Loader2 } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import ReviewForm from '../components/ReviewForm';
import CVPreviewModal from '../components/CVPreviewModal';
import ContactCandidateModal from '../components/ContactCandidateModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePageSEO } from '../hooks/usePageSEO';
import {
  CandidateProfileRecord,
  ReviewRecord,
  getCandidateProfile,
  listCandidateProfiles,
  listReviews,
  createReview,
  formatRelativeDateFr,
} from '../services/firestoreService';
import { isValidRouteId } from '../utils/urlValidation';

export default function CandidateProfile() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { firebaseUser, userProfile, isAdmin } = useAuth();
  const { addToast } = useToast();

  const [candidate, setCandidate] = useState<CandidateProfileRecord | null>(null);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [isReviewFormOpen, setIsReviewFormOpen] = useState(false);
  const [isCVPreviewOpen, setIsCVPreviewOpen] = useState(false);
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);

  usePageSEO({
    title: candidate ? `${candidate.displayName} — Profil Candidat` : 'Profil Candidat',
    description: 'Profil candidat consultable par les recruteurs connectés.',
    noIndex: true,
  });

  useEffect(() => {
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    if (id !== undefined && !isValidRouteId(id)) {
      setCandidate(null);
      setLoading(false);
      return;
    }
    const targetId = id || firebaseUser.uid;
    const canView =
      isAdmin ||
      userProfile?.role === 'recruiter' ||
      targetId === firebaseUser.uid;

    if (!canView && userProfile) {
      setAccessDenied(true);
      setLoading(false);
      return;
    }

    let active = true;
    const load = async () => {
      setLoading(true);
      setAccessDenied(false);
      try {
        let target: CandidateProfileRecord | null = null;
        if (id) {
          target = await getCandidateProfile(id);
        } else if (isAdmin || userProfile?.role === 'recruiter') {
          const all = await listCandidateProfiles(1);
          target = all[0] || null;
        } else {
          target = await getCandidateProfile(firebaseUser.uid);
        }
        if (!active) return;
        setCandidate(target);
        if (target) {
          const revs = await listReviews('candidate', target.uid);
          if (active) setReviews(revs);
        }
      } catch (err: unknown) {
        console.error(err);
        const msg = err instanceof Error ? err.message : '';
        if (active && (msg.includes('permission') || msg.includes('PERMISSION_DENIED'))) {
          setAccessDenied(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [id, firebaseUser?.uid, userProfile?.role, isAdmin]);

  const handleReviewSubmit = async (rating: number, comment: string) => {
    if (!candidate || !firebaseUser) return;
    try {
      await createReview({
        targetType: 'candidate',
        targetId: candidate.uid,
        authorId: firebaseUser.uid,
        authorName: userProfile?.displayName || firebaseUser.displayName || 'Recruteur',
        authorRole: 'Recruteur',
        rating,
        comment,
      });
      setReviews(await listReviews('candidate', candidate.uid));
      setIsReviewFormOpen(false);
      addToast('Évaluation enregistrée !', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Erreur envoi avis.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-28 flex justify-center items-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-32 pb-20 px-4">
        <div className="max-w-lg mx-auto bg-white dark:bg-dark-800 rounded-2xl p-8 border border-dark-100 dark:border-dark-700 text-center">
          <h1 className="text-xl font-bold text-dark-900 dark:text-white mb-2">Connexion requise</h1>
          <p className="text-sm text-dark-500 mb-6">
            Les profils détaillés de candidats sont réservés aux utilisateurs connectés afin de protéger leurs données.
          </p>
          <button
            onClick={() => navigate('/login')}
            className="px-5 py-2.5 bg-primary-500 text-white rounded-md font-semibold text-sm cursor-pointer"
          >
            Se connecter
          </button>
        </div>
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-32 pb-20 px-4">
        <div className="max-w-lg mx-auto bg-white dark:bg-dark-800 rounded-2xl p-8 border border-dark-100 dark:border-dark-700 text-center">
          <h1 className="text-xl font-bold text-dark-900 dark:text-white mb-2">Accès non autorisé</h1>
          <p className="text-sm text-dark-500 mb-6">
            Conformément aux règles de confidentialité, seuls les recruteurs authentifiés ou le candidat propriétaire peuvent consulter ce profil.
          </p>
          <Link to="/jobs" className="px-5 py-2.5 bg-primary-500 text-white rounded-md font-semibold text-sm inline-block">
            Explorer les offres
          </Link>
        </div>
      </div>
    );
  }

  if (!candidate) {
    return (
      <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-32 pb-20 px-4">
        <div className="max-w-lg mx-auto bg-white dark:bg-dark-800 rounded-2xl p-8 border border-dark-100 dark:border-dark-700 text-center">
          <h1 className="text-xl font-bold text-dark-900 dark:text-white mb-2">Profil introuvable</h1>
          <Link to="/companies" className="px-5 py-2.5 bg-primary-500 text-white rounded-md font-semibold text-sm inline-block mt-3">
            Retour à la CVthèque
          </Link>
        </div>
      </div>
    );
  }

  const avg =
    reviews.length > 0
      ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
      : '—';

  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-28 pb-20">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-5xl">
        <div className="grid md:grid-cols-3 gap-8">
          <div className="md:col-span-2 space-y-8">
            <div className="bg-white dark:bg-dark-800 rounded-xl border border-dark-100 dark:border-dark-700 p-8 shadow-sm">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                <div className="w-24 h-24 rounded-full bg-primary-100 dark:bg-primary-900/20 text-primary-500 flex items-center justify-center text-4xl font-bold shrink-0">
                  {candidate.displayName.charAt(0).toUpperCase()}
                </div>
                <div className="text-center sm:text-left flex-1">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
                    <h1 className="text-2xl font-bold text-dark-900 dark:text-white">{candidate.displayName}</h1>
                    <div className="flex items-center gap-1.5 bg-dark-50 dark:bg-dark-900 px-3 py-1.5 rounded-full border border-dark-100 dark:border-dark-700">
                      <Star className="w-4 h-4 text-primary-500 fill-current" />
                      <span className="text-sm font-bold text-dark-900 dark:text-white">{avg}</span>
                      <span className="text-xs text-dark-500">({reviews.length} avis)</span>
                    </div>
                  </div>
                  <h2 className="text-lg text-primary-600 dark:text-primary-400 font-semibold mb-3">
                    {candidate.jobTitle}
                  </h2>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-sm text-dark-500 font-medium">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-4 h-4" /> {candidate.city}, {candidate.country}
                    </span>
                    <span className="flex items-center gap-1">
                      <FileText className="w-4 h-4" /> {candidate.experienceYears ?? 0} ans d'expérience
                    </span>
                  </div>
                </div>
              </div>
              <div className="mt-8 pt-6 border-t border-dark-100 dark:border-dark-700">
                <h3 className="font-bold text-dark-900 dark:text-white mb-2">À propos</h3>
                <p className="text-dark-600 dark:text-dark-300 text-sm leading-relaxed whitespace-pre-line">
                  {candidate.bio || 'Aucune présentation renseignée.'}
                </p>
              </div>
            </div>

            <div className="bg-white dark:bg-dark-800 rounded-xl border border-dark-100 dark:border-dark-700 p-8 shadow-sm">
              <div className="flex items-center justify-between gap-4 mb-6">
                <h2 className="text-xl font-bold text-dark-900 dark:text-white">
                  Évaluations des Recruteurs ({reviews.length})
                </h2>
                {!isReviewFormOpen && (userProfile?.role === 'recruiter' || isAdmin) && candidate.uid !== firebaseUser.uid && (
                  <button
                    onClick={() => setIsReviewFormOpen(true)}
                    className="bg-primary-500 hover:bg-primary-600 text-white text-sm font-semibold px-4 py-2 rounded-md cursor-pointer"
                  >
                    Évaluer ce candidat
                  </button>
                )}
              </div>

              <AnimatePresence>
                {isReviewFormOpen && (
                  <ReviewForm onCancel={() => setIsReviewFormOpen(false)} onSubmit={handleReviewSubmit} />
                )}
              </AnimatePresence>

              {reviews.length === 0 ? (
                <p className="text-sm text-dark-500">Aucune évaluation enregistrée.</p>
              ) : (
                <div className="space-y-5">
                  {reviews.map((review) => (
                    <div key={review.id} className="pb-5 border-b border-dark-100 dark:border-dark-700 last:border-0">
                      <div className="flex items-start justify-between mb-1">
                        <div>
                          <div className="font-bold text-dark-900 dark:text-white text-sm">{review.authorName}</div>
                          <div className="text-xs text-dark-500">{formatRelativeDateFr(review.createdAt)}</div>
                        </div>
                        <div className="flex text-primary-500">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star key={star} className={`w-4 h-4 ${star <= review.rating ? 'fill-current' : 'opacity-20'}`} />
                          ))}
                        </div>
                      </div>
                      <p className="text-sm text-dark-600 dark:text-dark-300 mt-2">{review.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-white dark:bg-dark-800 rounded-xl border border-dark-100 dark:border-dark-700 p-6 shadow-sm">
              <h3 className="font-bold text-lg text-dark-900 dark:text-white mb-4">Compétences</h3>
              <div className="flex flex-wrap gap-2">
                {(candidate.skills || []).length > 0 ? (
                  candidate.skills.map((skill) => (
                    <span
                      key={skill}
                      className="px-3 py-1.5 bg-dark-50 dark:bg-dark-900 border border-dark-100 dark:border-dark-700 text-dark-700 dark:text-dark-300 text-xs font-semibold rounded-md"
                    >
                      {skill}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-dark-500">Aucune compétence renseignée.</span>
                )}
              </div>
            </div>

            <div className="bg-white dark:bg-dark-800 rounded-xl border border-dark-100 dark:border-dark-700 p-6 shadow-sm space-y-3">
              <h3 className="font-bold text-lg text-dark-900 dark:text-white mb-2">Actions</h3>
              <button
                onClick={() => setIsCVPreviewOpen(true)}
                className="w-full py-2.5 bg-dark-900 text-white hover:bg-dark-800 rounded-md font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Eye className="w-4 h-4" /> Aperçu & Téléchargement CV
              </button>
              <button
                onClick={() => setIsContactModalOpen(true)}
                className="w-full py-2.5 bg-primary-500 text-white hover:bg-primary-600 rounded-md font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" /> Contacter le candidat
              </button>
            </div>
          </div>
        </div>
      </div>

      <CVPreviewModal isOpen={isCVPreviewOpen} onClose={() => setIsCVPreviewOpen(false)} candidate={candidate} />
      <ContactCandidateModal
        isOpen={isContactModalOpen}
        onClose={() => setIsContactModalOpen(false)}
        candidateId={candidate.uid}
        candidateName={candidate.displayName}
      />
    </div>
  );
}
