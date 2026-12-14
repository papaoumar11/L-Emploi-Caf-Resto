import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { MapPin, Star, Building, Users, Link as LinkIcon, Briefcase, Check, Loader2 } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import ReviewForm from '../components/ReviewForm';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { usePageSEO } from '../hooks/usePageSEO';
import {
  CompanyRecord,
  JobRecord,
  ReviewRecord,
  getCompany,
  listCompanies,
  listPublishedJobs,
  listReviews,
  createReview,
  isFollowingCompany,
  toggleFollowCompany,
  formatRelativeDateFr,
} from '../services/firestoreService';
import { isValidRouteId } from '../utils/urlValidation';

export default function CompanyProfile() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const { firebaseUser, userProfile } = useAuth();

  const [company, setCompany] = useState<CompanyRecord | null>(null);
  const [companyJobs, setCompanyJobs] = useState<JobRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isReviewFormOpen, setIsReviewFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id !== undefined && !isValidRouteId(id)) {
      setCompany(null);
      setLoading(false);
      return;
    }

    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        let targetCompany: CompanyRecord | null = null;
        if (id) {
          targetCompany = await getCompany(id);
        } else {
          const all = await listCompanies(1);
          targetCompany = all[0] || null;
        }
        if (!active) return;
        setCompany(targetCompany);

        if (targetCompany) {
          const [allJobs, compReviews] = await Promise.all([
            listPublishedJobs(100),
            listReviews('company', targetCompany.id),
          ]);
          if (!active) return;
          setCompanyJobs(allJobs.filter((j) => j.companyId === targetCompany!.id));
          setReviews(compReviews);
          if (firebaseUser) {
            const fol = await isFollowingCompany(firebaseUser.uid, targetCompany.id);
            if (active) setIsFollowing(fol);
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [id, firebaseUser?.uid]);

  usePageSEO({
    title: company ? `${company.name} — Profil Établissement` : 'Profil Entreprise',
    description: company
      ? `Découvrez ${company.name} (${company.city}, ${company.country}), ses offres d'emploi et avis candidats.`
      : 'Fiche établissement recruteur.',
  });

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
      : '—';

  const handleFollowToggle = async () => {
    if (!company) return;
    if (!firebaseUser) {
      addToast('Connectez-vous pour suivre cet établissement.', 'info');
      navigate('/login');
      return;
    }
    const next = await toggleFollowCompany(firebaseUser.uid, company.id, company.name);
    setIsFollowing(next);
    addToast(next ? 'Établissement suivi !' : 'Vous ne suivez plus cet établissement.', 'info');
  };

  const handleReviewSubmit = async (rating: number, comment: string) => {
    if (!company) return;
    if (!firebaseUser) {
      addToast('Connectez-vous pour publier un avis.', 'info');
      navigate('/login');
      return;
    }
    try {
      await createReview({
        targetType: 'company',
        targetId: company.id,
        authorId: firebaseUser.uid,
        authorName: userProfile?.displayName || firebaseUser.displayName || 'Candidat',
        authorRole: userProfile?.role === 'recruiter' ? 'Recruteur' : 'Candidat',
        rating,
        comment,
      });
      setReviews(await listReviews('company', company.id));
      setIsReviewFormOpen(false);
      addToast('Avis publié !', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Erreur lors de l'envoi de l'avis.", 'error');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-28 flex justify-center items-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
      </div>
    );
  }

  if (!company) {
    return (
      <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-32 pb-20 px-4">
        <div className="max-w-lg mx-auto bg-white dark:bg-dark-800 rounded-2xl p-8 border border-dark-100 dark:border-dark-700 text-center">
          <Building className="w-10 h-10 text-primary-500 mx-auto mb-3" />
          <h1 className="text-xl font-bold text-dark-900 dark:text-white mb-2">Aucun établissement trouvé</h1>
          <p className="text-sm text-dark-500 mb-5">
            Cet établissement n'a pas encore complété sa fiche publique.
          </p>
          <Link to="/jobs" className="px-5 py-2.5 bg-primary-500 text-white rounded-md font-semibold text-sm">
            Explorer les offres
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-28 pb-20">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-5xl">
        <div className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 overflow-hidden mb-8 shadow-sm">
          <div className="h-40 bg-gradient-to-r from-dark-900 to-dark-800 relative" />
          <div className="px-8 pb-8 relative">
            <div className="flex flex-col md:flex-row gap-6 items-start -mt-12">
              <div className="w-24 h-24 rounded-2xl bg-white dark:bg-dark-900 border-4 border-white dark:border-dark-800 shadow-md flex items-center justify-center shrink-0">
                <Building className="w-10 h-10 text-primary-500" />
              </div>
              <div className="flex-1 w-full pt-4 flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-bold text-dark-900 dark:text-white mb-2">{company.name}</h1>
                  <div className="flex flex-wrap items-center gap-4 text-sm text-dark-500 dark:text-dark-400 font-medium">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-4 h-4" /> {company.city}, {company.country}
                    </span>
                    {company.size && (
                      <span className="flex items-center gap-1">
                        <Users className="w-4 h-4" /> {company.size}
                      </span>
                    )}
                    <span className="flex items-center gap-1 text-primary-600 dark:text-primary-400">
                      <Star className="w-4 h-4 fill-current" /> {avgRating}/5 ({reviews.length} avis)
                    </span>
                  </div>
                </div>
                <button
                  onClick={handleFollowToggle}
                  className={`px-6 py-2.5 rounded-md font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    isFollowing
                      ? 'bg-dark-100 text-dark-900 border border-dark-200 dark:bg-dark-700 dark:text-white'
                      : 'bg-primary-500 hover:bg-primary-600 text-white'
                  }`}
                >
                  {isFollowing ? (
                    <>
                      <Check className="w-5 h-5 text-primary-500" /> Abonné(e)
                    </>
                  ) : (
                    "Suivre l'établissement"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          <div className="md:col-span-2 space-y-8">
            <div className="bg-white dark:bg-dark-800 rounded-xl border border-dark-100 dark:border-dark-700 p-8 shadow-sm">
              <h2 className="text-xl font-bold text-dark-900 dark:text-white mb-4">À propos</h2>
              <p className="text-dark-600 dark:text-dark-300 leading-relaxed mb-4 whitespace-pre-line">
                {company.description || "Cet établissement recrute des professionnels de l'hôtellerie et de la restauration."}
              </p>
              {company.website && /^https?:\/\//i.test(company.website) && (
                <a
                  href={company.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-primary-500 font-medium hover:underline text-sm"
                >
                  <LinkIcon className="w-4 h-4" /> Visiter le site web
                </a>
              )}
            </div>

            <div className="bg-white dark:bg-dark-800 rounded-xl border border-dark-100 dark:border-dark-700 p-8 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-dark-900 dark:text-white">
                  Avis & Évaluations ({reviews.length})
                </h2>
                {!isReviewFormOpen && (
                  <button
                    onClick={() => setIsReviewFormOpen(true)}
                    className="text-sm font-semibold text-primary-500 border border-primary-200 px-4 py-2 rounded-md cursor-pointer"
                  >
                    Laisser un avis
                  </button>
                )}
              </div>

              <AnimatePresence>
                {isReviewFormOpen && (
                  <ReviewForm onCancel={() => setIsReviewFormOpen(false)} onSubmit={handleReviewSubmit} />
                )}
              </AnimatePresence>

              {reviews.length === 0 ? (
                <p className="text-sm text-dark-500">Aucun avis publié pour cet établissement pour le moment.</p>
              ) : (
                <div className="space-y-5">
                  {reviews.map((review) => (
                    <div key={review.id} className="pb-5 border-b border-dark-100 dark:border-dark-700 last:border-0">
                      <div className="flex items-start justify-between mb-1">
                        <div>
                          <div className="font-bold text-dark-900 dark:text-white text-sm">{review.authorName}</div>
                          <div className="text-xs text-dark-500">
                            {review.authorRole} • {formatRelativeDateFr(review.createdAt)}
                          </div>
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
              <h3 className="font-bold text-lg text-dark-900 dark:text-white mb-4">
                Offres ouvertes ({companyJobs.length})
              </h3>
              {companyJobs.length === 0 ? (
                <p className="text-sm text-dark-500">Aucune offre publiée actuellement.</p>
              ) : (
                <div className="space-y-3">
                  {companyJobs.map((job) => (
                    <Link
                      key={job.id}
                      to={`/jobs/${job.id}`}
                      className="flex gap-3 items-start group p-2 rounded-lg hover:bg-dark-50 dark:hover:bg-dark-900"
                    >
                      <div className="w-9 h-9 rounded-md bg-dark-50 dark:bg-dark-900 flex items-center justify-center shrink-0 border border-dark-100 dark:border-dark-700">
                        <Briefcase className="w-4 h-4 text-primary-500" />
                      </div>
                      <div>
                        <div className="font-semibold text-sm text-dark-900 dark:text-white group-hover:text-primary-500">
                          {job.title}
                        </div>
                        <div className="text-xs text-dark-500">
                          {job.contractType} • {job.city}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
