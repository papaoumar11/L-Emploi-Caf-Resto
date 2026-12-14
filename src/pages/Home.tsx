import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Search, MapPin, Briefcase, ChevronRight, Star, ChefHat, Utensils, Coffee, Share2, Check, Loader2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import FAQ from '../components/FAQ';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { usePageSEO } from '../hooks/usePageSEO';
import {
  JobRecord,
  listPublishedJobs,
  addFavoriteJob,
  removeFavoriteJob,
  listFavoriteJobs,
  formatRelativeDateFr,
} from '../services/firestoreService';

export default function Home() {
  usePageSEO({
    title: "L'Emploi Café & Resto — Recrutement Hôtellerie & Restauration au Maroc",
    description:
      "Trouvez un emploi ou recrutez dans les cafés, restaurants, boulangeries et hôtels au Maroc (Casablanca, Rabat, Marrakech, Tanger, Agadir) et à l'international.",
    canonicalPath: '/',
  });

  const navigate = useNavigate();
  const { addToast } = useToast();
  const { firebaseUser } = useAuth();

  const [queryText, setQueryText] = useState('');
  const [cityText, setCityText] = useState('');
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [isLoadingJobs, setIsLoadingJobs] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setIsLoadingJobs(true);
    listPublishedJobs(50)
      .then((res) => {
        if (active) setJobs(res);
      })
      .catch((err) => {
        console.error(err);
      })
      .finally(() => {
        if (active) setIsLoadingJobs(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!firebaseUser) {
      setFavoriteIds(new Set());
      return;
    }
    listFavoriteJobs(firebaseUser.uid)
      .then((favs) => setFavoriteIds(new Set(favs.map((f) => f.jobId))))
      .catch(() => {});
  }, [firebaseUser]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (queryText.trim()) params.set('q', queryText.trim());
    if (cityText.trim()) params.set('city', cityText.trim());
    navigate(`/jobs${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const countBySector = (sectorKey: string) =>
    jobs.filter((j) => j.sector.toLowerCase().includes(sectorKey.toLowerCase())).length;

  const categories = [
    { icon: ChefHat, name: 'Cuisine', filter: 'Cuisine', count: countBySector('cuisine') },
    { icon: Utensils, name: 'Salle & Service', filter: 'Salle', count: countBySector('salle') },
    { icon: Coffee, name: 'Bar & Café', filter: 'Bar', count: countBySector('bar') },
    { icon: Briefcase, name: 'Management', filter: 'Management', count: countBySector('management') },
    { icon: MapPin, name: 'Réception', filter: 'Réception', count: countBySector('réception') },
    { icon: Star, name: 'Pâtisserie', filter: 'Pâtisserie', count: countBySector('pâtisserie') },
  ];

  const handleShare = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    void navigator.clipboard.writeText(`${window.location.origin}/jobs/${id}`);
    setCopiedId(id);
    addToast("Lien de l'offre copié", 'info');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleToggleFavorite = async (e: React.MouseEvent, job: JobRecord) => {
    e.stopPropagation();
    if (!firebaseUser) {
      addToast('Connectez-vous pour sauvegarder cette offre en favoris.', 'info');
      navigate('/login');
      return;
    }
    try {
      if (favoriteIds.has(job.id)) {
        await removeFavoriteJob(firebaseUser.uid, job.id);
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          next.delete(job.id);
          return next;
        });
        addToast('Offre retirée des favoris', 'info');
      } else {
        await addFavoriteJob(firebaseUser.uid, job);
        setFavoriteIds((prev) => new Set(prev).add(job.id));
        addToast('Offre sauvegardée dans vos favoris !', 'success');
      }
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.', 'error');
    }
  };

  const featuredJobs = jobs.slice(0, 6);

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative pt-32 pb-20 lg:pt-44 lg:pb-28 overflow-hidden">
        <div className="absolute top-0 right-0 -mr-20 -mt-20 w-[600px] h-[600px] bg-primary-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-[500px] h-[500px] bg-blue-500/10 rounded-full blur-3xl dark:bg-primary-500/5 pointer-events-none" />

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="max-w-4xl mx-auto text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FFE3E5] text-primary-600 font-bold text-xs uppercase tracking-wider mb-6"
            >
              Recrutement Café, Restauration & Hôtellerie — Maroc
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-dark-900 dark:text-white mb-6 leading-tight"
            >
              Trouvez votre emploi ou recrutez les{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary-500 to-primary-600">
                meilleurs talents
              </span>{' '}
              de la restauration
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="text-lg md:text-xl text-dark-600 dark:text-dark-300 mb-10 max-w-2xl mx-auto"
            >
              Offres vérifiées dans les cafés, restaurants, boulangeries et hôtels au Maroc et à l'international.
            </motion.p>

            <form
              onSubmit={handleSearchSubmit}
              className="bg-white dark:bg-dark-800 p-2 md:p-3 rounded-xl border border-dark-100 dark:border-dark-700 shadow-sm flex flex-col md:flex-row items-center gap-2 md:gap-0 max-w-4xl mx-auto"
            >
              <div className="flex-1 flex items-center md:pl-4 w-full py-2">
                <Search className="w-5 h-5 text-dark-400 shrink-0" />
                <input
                  type="text"
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  placeholder="Métier, mot-clé, établissement..."
                  className="w-full bg-transparent border-none focus:ring-0 text-dark-900 dark:text-white placeholder:text-dark-400 px-3 md:text-base focus:outline-none"
                />
              </div>
              <div className="hidden md:block w-px h-8 bg-dark-200 dark:bg-dark-700 mx-3" />
              <div className="flex-1 flex items-center px-3 md:px-0 md:pr-4 w-full border-t border-dark-100 dark:border-dark-700 md:border-none pt-2 md:pt-0">
                <MapPin className="w-5 h-5 text-dark-400 shrink-0" />
                <input
                  type="text"
                  value={cityText}
                  onChange={(e) => setCityText(e.target.value)}
                  placeholder="Ville (Casablanca, Rabat, Marrakech...)"
                  className="w-full bg-transparent border-none focus:ring-0 text-dark-900 dark:text-white placeholder:text-dark-400 px-3 md:text-base focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full md:w-auto bg-primary-500 hover:bg-primary-600 text-white font-semibold px-7 py-3 rounded-md transition-all shrink-0 cursor-pointer"
              >
                Rechercher
              </button>
            </form>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-sm text-dark-500 dark:text-dark-400">
              <span>Recherches populaires :</span>
              {['Serveur', 'Chef Cuisinier', 'Barista', 'Manager', 'Pâtissier'].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => navigate(`/jobs?q=${encodeURIComponent(tag)}`)}
                  className="px-3 py-1 rounded-md bg-dark-50 dark:bg-dark-800 border border-dark-100 dark:border-dark-700 hover:border-primary-500 cursor-pointer transition-colors text-xs font-semibold text-dark-700 dark:text-dark-200"
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Featured Categories */}
      <section className="py-16 bg-dark-50 dark:bg-dark-800">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-6">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-extrabold mb-3 text-dark-900 dark:text-white tracking-tight">
                Découvrez nos métiers
              </h2>
              <p className="text-dark-600 dark:text-dark-300">
                Explorez les opportunités par spécialité dans les cafés, restaurants et hôtels.
              </p>
            </div>
            <Link
              to="/jobs"
              className="inline-flex items-center gap-2 text-primary-500 font-semibold hover:text-primary-600 transition-colors bg-primary-50 dark:bg-primary-900/20 px-5 py-2.5 rounded-xl w-fit"
            >
              Toutes les offres <ChevronRight className="w-5 h-5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-6">
            {categories.map((cat) => (
              <button
                key={cat.name}
                type="button"
                onClick={() => navigate(`/jobs?sector=${encodeURIComponent(cat.filter)}`)}
                className="bg-white dark:bg-dark-900 p-6 rounded-2xl border border-dark-100 dark:border-dark-800 flex flex-col items-center justify-center text-center hover:border-primary-500 hover:shadow-lg transition-all cursor-pointer group"
              >
                <div className="w-14 h-14 rounded-2xl bg-dark-50 dark:bg-dark-800 group-hover:bg-primary-500 flex items-center justify-center text-dark-500 dark:text-dark-400 group-hover:text-white mb-4 transition-colors">
                  <cat.icon className="w-7 h-7" />
                </div>
                <h3 className="font-bold text-dark-900 dark:text-white mb-2 text-sm group-hover:text-primary-500">
                  {cat.name}
                </h3>
                <span className="inline-block px-2.5 py-0.5 bg-dark-50 dark:bg-dark-800 text-dark-500 dark:text-dark-400 text-xs font-semibold rounded-full">
                  {cat.count} {cat.count > 1 ? 'offres' : 'offre'}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Latest Published Jobs */}
      <section className="py-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
            <div>
              <h2 className="text-3xl font-bold mb-2 text-dark-900 dark:text-white">Dernières Opportunités</h2>
              <p className="text-dark-600 dark:text-dark-300">
                Offres d'emploi actuellement publiées par les recruteurs sur la plateforme.
              </p>
            </div>
            <Link
              to="/jobs"
              className="px-5 py-2.5 rounded-md border border-primary-500 text-primary-500 font-semibold hover:bg-primary-50 dark:hover:bg-primary-900/20 transition-all w-fit"
            >
              Voir tout ({jobs.length})
            </Link>
          </div>

          {isLoadingJobs ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
            </div>
          ) : featuredJobs.length === 0 ? (
            <div className="bg-dark-50 dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-10 text-center">
              <Briefcase className="w-10 h-10 text-primary-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-dark-900 dark:text-white mb-2">
                Aucune offre publiée pour le moment
              </h3>
              <p className="text-sm text-dark-600 dark:text-dark-300 max-w-md mx-auto mb-6">
                Les offres apparaîtront ici dès qu'un recruteur publiera un poste depuis son espace entreprise.
              </p>
              <Link
                to="/companies"
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-md font-semibold text-sm"
              >
                Publier la première offre
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredJobs.map((job) => {
                const isSaved = favoriteIds.has(job.id);
                return (
                  <div
                    key={job.id}
                    onClick={() => navigate(`/jobs/${job.id}`)}
                    className="bg-white dark:bg-dark-900 rounded-xl p-5 border-y border-r border-dark-100 dark:border-dark-800 border-l-4 border-l-primary-500 shadow-sm hover:shadow-md transition-all cursor-pointer group flex flex-col h-full"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex gap-3">
                        <div className="w-12 h-12 rounded-xl bg-dark-50 dark:bg-dark-800 border border-dark-100 dark:border-dark-700 flex items-center justify-center shrink-0">
                          <Coffee className="w-6 h-6 text-primary-500" />
                        </div>
                        <div>
                          <h3 className="font-bold text-lg text-dark-900 dark:text-white leading-tight group-hover:text-primary-500 transition-colors">
                            {job.title}
                          </h3>
                          <span className="text-dark-500 dark:text-dark-400 text-sm">{job.companyName}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => handleShare(e, job.id)}
                          title="Copier le lien"
                          className="p-2 text-dark-400 hover:text-primary-500 rounded-full transition-colors cursor-pointer"
                        >
                          {copiedId === job.id ? <Check className="w-4 h-4 text-green-500" /> : <Share2 className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={(e) => handleToggleFavorite(e, job)}
                          title="Sauvegarder"
                          className={`p-2 rounded-full transition-colors cursor-pointer ${
                            isSaved ? 'text-primary-500 bg-primary-50 dark:bg-primary-900/20' : 'text-dark-400 hover:text-primary-500'
                          }`}
                        >
                          <svg className={`w-4 h-4 ${isSaved ? 'fill-current' : 'fill-none'}`} stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                          </svg>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 mb-4">
                      <span className="px-2.5 py-1 bg-dark-50 dark:bg-dark-800 text-dark-600 dark:text-dark-300 text-xs font-medium rounded-md">
                        {job.contractType}
                      </span>
                      <span className="px-2.5 py-1 bg-dark-50 dark:bg-dark-800 text-dark-600 dark:text-dark-300 text-xs font-medium rounded-md">
                        {job.sector}
                      </span>
                      {job.urgent && (
                        <span className="px-2.5 py-1 bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400 text-xs font-medium rounded-md">
                          Urgent
                        </span>
                      )}
                      {job.sponsored && (
                        <span className="px-2.5 py-1 bg-primary-50 text-primary-600 dark:bg-primary-900/20 dark:text-primary-400 text-xs font-medium rounded-md">
                          Sponsorisée
                        </span>
                      )}
                    </div>

                    <div className="mt-auto pt-4 border-t border-dark-100 dark:border-dark-800 flex items-center justify-between text-sm">
                      <div className="flex items-center gap-1.5 text-dark-500 dark:text-dark-400">
                        <MapPin className="w-4 h-4" />
                        <span>{job.city}, {job.country}</span>
                      </div>
                      <div className="font-semibold text-dark-900 dark:text-white">
                        {job.salaryDisplay}
                      </div>
                    </div>
                    <div className="text-[11px] text-dark-400 mt-1">{formatRelativeDateFr(job.createdAt)}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Split CTA */}
      <section className="py-10 pb-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-8">
            <div className="bg-dark-900 rounded-3xl p-10 lg:p-12 relative overflow-hidden flex flex-col justify-center">
              <div className="relative z-10">
                <span className="inline-block px-4 py-1.5 rounded-full bg-white/10 text-white text-sm font-medium mb-5">
                  Pour les Candidats
                </span>
                <h3 className="text-3xl font-bold text-white mb-4">Créez votre profil gratuitement</h3>
                <p className="text-dark-300 mb-7 max-w-sm text-sm">
                  Suivez vos candidatures, sauvegardez vos offres favorites et utilisez l'IA pour votre CV et lettre de motivation.
                </p>
                <Link
                  to="/create-profile"
                  className="bg-primary-500 hover:bg-primary-600 text-white px-7 py-3 rounded-md font-semibold transition-colors w-fit"
                >
                  S'inscrire gratuitement
                </Link>
              </div>
            </div>

            <div className="bg-primary-500 rounded-3xl p-10 lg:p-12 relative overflow-hidden flex flex-col justify-center">
              <div className="relative z-10">
                <span className="inline-block px-4 py-1.5 rounded-full bg-black/10 text-white text-sm font-medium mb-5">
                  Pour les Recruteurs
                </span>
                <h3 className="text-3xl font-bold text-white mb-4">Trouvez le personnel idéal</h3>
                <p className="text-white/90 mb-7 max-w-sm text-sm">
                  Publiez vos offres au Maroc et à l'international, suivez les candidatures et gérez vos entretiens.
                </p>
                <Link
                  to="/companies"
                  className="bg-white hover:bg-dark-50 text-primary-600 px-7 py-3 rounded-md font-semibold transition-colors w-fit"
                >
                  Publier une offre
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <FAQ />
    </div>
  );
}
