import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChefHat,
  Utensils,
  Coffee,
  Briefcase,
  MapPin,
  Star,
  Building2,
  ChevronRight,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { usePageSEO } from '../hooks/usePageSEO';
import { JobRecord } from '../services/sharedTypes';
import { listPublishedJobs } from '../services/jobService';
import { ESTABLISHMENT_TYPES, MOROCCO_CITIES } from '../data/moroccoLocations';

const SECTOR_CARDS = [
  {
    icon: ChefHat,
    name: 'Cuisine & Gastronomie',
    filter: 'Cuisine',
    description: 'Chefs cuisiniers, seconds de cuisine, chefs de partie, commis et plongeurs.',
  },
  {
    icon: Utensils,
    name: 'Salle & Service',
    filter: 'Salle',
    description: 'Serveurs, maîtres d’hôtel, chefs de rang, runners et hôtes d’accueil.',
  },
  {
    icon: Coffee,
    name: 'Bar & Café',
    filter: 'Bar',
    description: 'Baristas, barmans, mixologues, préparateurs café et gérants de comptoir.',
  },
  {
    icon: Briefcase,
    name: 'Management & Direction',
    filter: 'Management',
    description: 'Directeurs de restaurant, gérants de café, responsables de salle et F&B managers.',
  },
  {
    icon: MapPin,
    name: 'Réception & Hôtellerie',
    filter: 'Réception',
    description: 'Réceptionnistes, concierges, bagagistes, gouvernantes et personnel hôtelier.',
  },
  {
    icon: Star,
    name: 'Pâtisserie & Boulangerie',
    filter: 'Pâtisserie',
    description: 'Chefs pâtissiers, boulangers, touriers, chocolatiers et traiteurs.',
  },
];

export default function Categories() {
  usePageSEO({
    title: 'Catégories de métiers — Café, Restauration & Hôtellerie',
    description:
      "Explorez toutes les catégories d'emplois dans les cafés, restaurants, boulangeries et hôtels au Maroc et à l'international.",
    canonicalPath: '/categories',
  });

  const navigate = useNavigate();
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadJobs = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await listPublishedJobs(100);
      setJobs(res);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Erreur lors du chargement des catégories.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadJobs();
  }, []);

  const countBySector = (sectorKey: string) =>
    jobs.filter((j) => j.sector.toLowerCase().includes(sectorKey.toLowerCase())).length;

  const countByEstablishment = (typeKey: string) =>
    jobs.filter((j) => j.establishmentType.toLowerCase().includes(typeKey.toLowerCase())).length;

  const countByCity = (cityName: string) =>
    jobs.filter((j) => j.city.toLowerCase() === cityName.toLowerCase()).length;

  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-28 pb-20">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-6xl">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400 text-xs font-bold uppercase tracking-wider mb-3">
              Secteurs CHR
            </span>
            <h1 className="text-3xl sm:text-4xl font-bold text-dark-900 dark:text-white mb-2">
              Catégories & Métiers
            </h1>
            <p className="text-dark-600 dark:text-dark-300 text-sm sm:text-base max-w-2xl">
              Parcourez les offres par spécialité, type d'établissement ou grande ville au Maroc et à l'international.
            </p>
          </div>
          <Link
            to="/jobs"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-md font-semibold text-sm w-fit shrink-0"
          >
            Toutes les offres ({jobs.length}) <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-12 flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
            <p className="text-sm text-dark-500">Chargement des catégories en direct...</p>
          </div>
        ) : loadError ? (
          <div className="bg-white dark:bg-dark-800 rounded-2xl border border-red-200 dark:border-red-900/40 p-10 text-center space-y-4">
            <AlertCircle className="w-10 h-10 text-red-500 mx-auto" />
            <h2 className="text-lg font-bold text-dark-900 dark:text-white">Chargement impossible</h2>
            <p className="text-sm text-dark-600 dark:text-dark-300">{loadError}</p>
            <button
              onClick={() => void loadJobs()}
              className="px-5 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-md font-semibold text-sm cursor-pointer"
            >
              Réessayer
            </button>
          </div>
        ) : (
          <div className="space-y-12">
            {/* Métiers / Secteurs */}
            <section>
              <h2 className="text-xl font-bold text-dark-900 dark:text-white mb-5">Par spécialité métier</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {SECTOR_CARDS.map((cat) => {
                  const count = countBySector(cat.filter);
                  return (
                    <button
                      key={cat.filter}
                      type="button"
                      onClick={() => navigate(`/jobs?sector=${encodeURIComponent(cat.filter)}`)}
                      className="text-left bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-6 hover:border-primary-500 hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-4">
                          <div className="w-12 h-12 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-500 group-hover:bg-primary-500 group-hover:text-white flex items-center justify-center transition-colors">
                            <cat.icon className="w-6 h-6" />
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-dark-50 dark:bg-dark-900 text-dark-600 dark:text-dark-300 text-xs font-semibold">
                            {count} {count > 1 ? 'offres' : 'offre'}
                          </span>
                        </div>
                        <h3 className="text-lg font-bold text-dark-900 dark:text-white group-hover:text-primary-500 transition-colors mb-1.5">
                          {cat.name}
                        </h3>
                        <p className="text-sm text-dark-600 dark:text-dark-300 leading-relaxed">{cat.description}</p>
                      </div>
                      <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary-500">
                        Voir les offres <ChevronRight className="w-4 h-4" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Types d'établissements */}
            <section>
              <h2 className="text-xl font-bold text-dark-900 dark:text-white mb-5">Par type d'établissement</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {ESTABLISHMENT_TYPES.map((type) => {
                  const count = countByEstablishment(type);
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => navigate(`/jobs?type=${encodeURIComponent(type)}`)}
                      className="bg-white dark:bg-dark-800 rounded-xl border border-dark-100 dark:border-dark-700 p-4 hover:border-primary-500 transition-colors flex items-center justify-between gap-3 cursor-pointer text-left group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Building2 className="w-5 h-5 text-primary-500 shrink-0" />
                        <span className="font-semibold text-sm text-dark-900 dark:text-white group-hover:text-primary-500 truncate">
                          {type}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-dark-500 dark:text-dark-400 shrink-0">{count}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Principales villes */}
            <section>
              <h2 className="text-xl font-bold text-dark-900 dark:text-white mb-5">Principales villes</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {MOROCCO_CITIES.slice(0, 10).map((city) => {
                  const count = countByCity(city.name);
                  return (
                    <button
                      key={city.name}
                      type="button"
                      onClick={() => navigate(`/jobs?city=${encodeURIComponent(city.name)}`)}
                      className="bg-white dark:bg-dark-800 rounded-xl border border-dark-100 dark:border-dark-700 px-4 py-3 hover:border-primary-500 transition-colors flex items-center justify-between gap-2 cursor-pointer text-left group"
                    >
                      <span className="font-semibold text-sm text-dark-900 dark:text-white group-hover:text-primary-500 truncate">
                        {city.name}
                      </span>
                      <span className="text-xs text-dark-500 shrink-0">{count}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
