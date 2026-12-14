import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  MapPin,
  Search,
  Filter,
  Briefcase,
  Clock,
  DollarSign,
  Share2,
  Check,
  Bell,
  ChevronDown,
  ChevronUp,
  Store,
  LayoutGrid,
  List,
  Map as MapIcon,
  Loader2,
  Globe,
} from 'lucide-react';
import AlertModal from '../components/AlertModal';
import AdBanner from '../components/AdBanner';
import JobsMap from '../components/JobsMap';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { usePageSEO } from '../hooks/usePageSEO';
import {
  JobRecord,
  listPublishedJobs,
  addFavoriteJob,
  removeFavoriteJob,
  listFavoriteJobs,
  timestampToMillis,
  formatRelativeDateFr,
} from '../services/firestoreService';
import {
  MOROCCO_CITIES,
  SUPPORTED_COUNTRIES,
  HOSPITALITY_SECTORS,
  ESTABLISHMENT_TYPES,
  calculateDistanceKm,
  resolveCityCoordinates,
} from '../data/moroccoLocations';
import { sanitizeSearchParam, parsePositiveInt } from '../utils/urlValidation';
import { motion, animate, useMotionValue, useTransform } from 'framer-motion';

function AnimatedCounter({ value }: { value: number }) {
  const count = useMotionValue(0);
  const rounded = useTransform(count, (latest) => Math.round(latest));

  useEffect(() => {
    const controls = animate(count, value, { duration: 0.45 });
    return controls.stop;
  }, [value, count]);

  return <motion.strong>{rounded}</motion.strong>;
}

const PAGE_SIZE = 10;

export default function Jobs() {
  usePageSEO({
    title: "Offres d'emploi Café, Restauration & Hôtellerie au Maroc",
    description:
      "Recherchez des offres d'emploi vérifiées en cuisine, salle, bar, pâtisserie et management à Casablanca, Rabat, Marrakech, Tanger, Agadir et à l'international.",
    canonicalPath: '/jobs',
  });

  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const { firebaseUser } = useAuth();

  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isAlertModalOpen, setIsAlertModalOpen] = useState(false);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'grid' | 'map'>('list');
  const [hoveredJobId, setHoveredJobId] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState('Les plus récentes');
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [currentPage, setCurrentPage] = useState(() => parsePositiveInt(searchParams.get('page'), 1, 100));

  const [searchQuery, setSearchQuery] = useState(() => sanitizeSearchParam(searchParams.get('q')));
  const [selectedEstablishment, setSelectedEstablishment] = useState(() => sanitizeSearchParam(searchParams.get('type')));
  const [selectedSector, setSelectedSector] = useState(() => sanitizeSearchParam(searchParams.get('sector')));
  const [searchCity, setSearchCity] = useState(() => sanitizeSearchParam(searchParams.get('city')));
  const [selectedCountry, setSelectedCountry] = useState(() => sanitizeSearchParam(searchParams.get('country')));
  const [selectedDateRange, setSelectedDateRange] = useState('Toutes');
  const [selectedContracts, setSelectedContracts] = useState<string[]>([]);
  const [selectedExperiences, setSelectedExperiences] = useState<string[]>([]);
  const [selectedSalaries, setSelectedSalaries] = useState<string[]>([]);

  useEffect(() => {
    setSearchQuery(sanitizeSearchParam(searchParams.get('q')));
    setSelectedEstablishment(sanitizeSearchParam(searchParams.get('type')));
    setSelectedSector(sanitizeSearchParam(searchParams.get('sector')));
    setSearchCity(sanitizeSearchParam(searchParams.get('city')));
    setSelectedCountry(sanitizeSearchParam(searchParams.get('country')));
    setCurrentPage(parsePositiveInt(searchParams.get('page'), 1, 100));
  }, [searchParams]);

  const fetchPublishedJobs = React.useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await listPublishedJobs(100);
      setJobs(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur lors du chargement des offres.';
      setLoadError(msg);
      addToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    void fetchPublishedJobs();
  }, [fetchPublishedJobs]);

  useEffect(() => {
    if (!firebaseUser) {
      setFavoriteIds(new Set());
      return;
    }
    listFavoriteJobs(firebaseUser.uid)
      .then((favs) => setFavoriteIds(new Set(favs.map((f) => f.jobId))))
      .catch(() => {});
  }, [firebaseUser]);

  useEffect(() => {
    if (sortBy === 'Distance' && !userLocation) {
      if (searchCity.trim()) {
        setUserLocation(resolveCityCoordinates(searchCity.trim(), selectedCountry));
        return;
      }
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          () => addToast("Position indisponible : sélectionnez une ville pour trier par distance.", 'info')
        );
      }
    }
  }, [sortBy, userLocation, searchCity, selectedCountry, addToast]);

  const toggleFilter = (setState: React.Dispatch<React.SetStateAction<string[]>>, item: string) => {
    setCurrentPage(1);
    setState((prev) => (prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]));
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedEstablishment('');
    setSelectedSector('');
    setSearchCity('');
    setSelectedCountry('');
    setSelectedDateRange('Toutes');
    setSelectedContracts([]);
    setSelectedExperiences([]);
    setSelectedSalaries([]);
    setSearchParams({});
    setCurrentPage(1);
  };

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const cityQ = searchCity.trim().toLowerCase();
    const now = Date.now();

    const list = jobs.filter((job) => {
      if (q) {
        const hay = `${job.title} ${job.companyName} ${job.description} ${job.sector} ${job.city}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (selectedEstablishment && !job.establishmentType.toLowerCase().includes(selectedEstablishment.toLowerCase())) {
        return false;
      }
      if (selectedSector && !job.sector.toLowerCase().includes(selectedSector.toLowerCase())) {
        return false;
      }
      if (cityQ && !job.city.toLowerCase().includes(cityQ)) {
        return false;
      }
      if (selectedCountry && job.country.toLowerCase() !== selectedCountry.toLowerCase()) {
        return false;
      }
      if (selectedContracts.length > 0 && !selectedContracts.includes(job.contractType)) {
        return false;
      }
      if (selectedExperiences.length > 0 && !selectedExperiences.includes(job.experienceLevel)) {
        return false;
      }
      if (selectedDateRange !== 'Toutes') {
        const createdMs = timestampToMillis(job.createdAt);
        const days = (now - createdMs) / (1000 * 60 * 60 * 24);
        if (selectedDateRange === 'Dernières 24h' && days > 1) return false;
        if (selectedDateRange === '7 derniers jours' && days > 7) return false;
        if (selectedDateRange === '14 derniers jours' && days > 14) return false;
        if (selectedDateRange === '30 derniers jours' && days > 30) return false;
      }
      if (selectedSalaries.length > 0) {
        const sal = job.salaryMax || job.salaryMin || 0;
        const matchesAny = selectedSalaries.some((range) => {
          if (range === 'Moins de 5 000 DH') return sal > 0 && sal < 5000;
          if (range === '5 000 - 8 000 DH') return sal >= 5000 && sal <= 8000;
          if (range === '8 000 - 12 000 DH') return sal >= 8000 && sal <= 12000;
          if (range === '12 000 - 20 000 DH') return sal >= 12000 && sal <= 20000;
          if (range === 'Plus de 20 000 DH') return sal > 20000;
          return true;
        });
        if (!matchesAny) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'Salaire décroissant') {
      sorted.sort((a, b) => (b.salaryMax || b.salaryMin) - (a.salaryMax || a.salaryMin));
    } else if (sortBy === 'Distance' && userLocation) {
      sorted.sort(
        (a, b) =>
          calculateDistanceKm(userLocation.lat, userLocation.lng, a.lat, a.lng) -
          calculateDistanceKm(userLocation.lat, userLocation.lng, b.lat, b.lng)
      );
    } else {
      sorted.sort((a, b) => {
        if (a.sponsored !== b.sponsored) return a.sponsored ? -1 : 1;
        return timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt);
      });
    }
    return sorted;
  }, [
    jobs,
    searchQuery,
    selectedEstablishment,
    selectedSector,
    searchCity,
    selectedCountry,
    selectedDateRange,
    selectedContracts,
    selectedExperiences,
    selectedSalaries,
    sortBy,
    userLocation,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE));
  const paginatedJobs = filteredJobs.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const mapJobs = useMemo(
    () =>
      filteredJobs.map((j) => ({
        id: j.id,
        position: { lat: j.lat, lng: j.lng },
        title: j.title,
        companyName: j.companyName,
        city: j.city,
        salary: j.salaryDisplay,
        category: j.sector,
      })),
    [filteredJobs]
  );

  const handleShare = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    void navigator.clipboard.writeText(`${window.location.origin}/jobs/${id}`);
    setCopiedId(id);
    addToast("Lien de l'offre copié", 'info');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSaveJob = async (e: React.MouseEvent, job: JobRecord) => {
    e.stopPropagation();
    if (!firebaseUser) {
      addToast('Connectez-vous pour enregistrer des offres en favoris.', 'info');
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
        addToast('Offre sauvegardée avec succès !', 'success');
      }
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-24 pb-20">
      <div className="bg-primary-500 text-white py-12 mb-8">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl md:text-4xl font-bold mb-3">Trouvez le job parfait</h1>
          <p className="text-white/90 max-w-2xl mb-7 text-sm sm:text-base">
            Explorez les offres d'emploi vérifiées au Maroc et à l'international. Combinez nos filtres par métier, ville, pays et salaire.
          </p>

          <div className="bg-white p-2 rounded-2xl shadow-lg grid grid-cols-1 md:grid-cols-4 gap-2 max-w-6xl">
            <div className="flex items-center px-3 py-2 border-b md:border-b-0 md:border-r border-dark-100">
              <Search className="w-5 h-5 text-dark-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Métier, entreprise..."
                className="w-full bg-transparent border-none text-dark-900 placeholder:text-dark-400 px-3 focus:outline-none text-sm"
              />
            </div>

            <div className="flex items-center px-3 py-2 border-b md:border-b-0 md:border-r border-dark-100">
              <Store className="w-5 h-5 text-dark-400 shrink-0" />
              <select
                value={selectedEstablishment}
                onChange={(e) => {
                  setSelectedEstablishment(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full bg-transparent border-none text-dark-900 px-3 focus:outline-none text-sm cursor-pointer"
              >
                <option value="">Tout établissement</option>
                {ESTABLISHMENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center px-3 py-2 border-b md:border-b-0 md:border-r border-dark-100">
              <MapPin className="w-5 h-5 text-dark-400 shrink-0" />
              <input
                list="jobs-morocco-cities"
                type="text"
                placeholder="Ville (Casablanca, Rabat...)"
                value={searchCity}
                onChange={(e) => {
                  setSearchCity(e.target.value);
                  setUserLocation(null);
                  setCurrentPage(1);
                }}
                className="w-full bg-transparent border-none text-dark-900 placeholder:text-dark-400 px-3 focus:outline-none text-sm"
              />
              <datalist id="jobs-morocco-cities">
                {MOROCCO_CITIES.map((c) => (
                  <option key={c.name} value={c.name} />
                ))}
              </datalist>
            </div>

            <div className="flex items-center px-3 py-2">
              <Globe className="w-5 h-5 text-dark-400 shrink-0" />
              <select
                value={selectedCountry}
                onChange={(e) => {
                  setSelectedCountry(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full bg-transparent border-none text-dark-900 px-3 focus:outline-none text-sm cursor-pointer"
              >
                <option value="">Tous les pays</option>
                {SUPPORTED_COUNTRIES.map((country) => (
                  <option key={country} value={country}>
                    {country}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 flex items-start gap-8 flex-col lg:flex-row">
        {/* Sidebar Filters */}
        <aside className="w-full lg:w-1/4 bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-4 lg:p-6 lg:sticky lg:top-24 self-start z-10 shadow-sm">
          <div className="flex items-center justify-between lg:mb-4">
            <button
              onClick={() => setIsFiltersOpen(!isFiltersOpen)}
              className="flex-1 flex items-center justify-between font-semibold text-lg text-dark-900 dark:text-white cursor-pointer lg:cursor-default"
            >
              <div className="flex items-center gap-2">
                <Filter className="w-5 h-5 text-primary-500" />
                Filtres
              </div>
              <div className="lg:hidden text-dark-500">
                {isFiltersOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
              </div>
            </button>
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-xs font-semibold text-primary-500 hover:underline ml-3 cursor-pointer"
            >
              Réinitialiser
            </button>
          </div>

          <div className={`mt-4 lg:mt-0 space-y-6 ${isFiltersOpen ? 'block' : 'hidden'} lg:block`}>
            <div>
              <h3 className="font-medium text-dark-900 dark:text-white mb-2.5 text-sm">Secteur / Catégorie</h3>
              <select
                value={selectedSector}
                onChange={(e) => {
                  setSelectedSector(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-3 py-2 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm text-dark-900 dark:text-white"
              >
                <option value="">Toutes les catégories</option>
                {HOSPITALITY_SECTORS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
            </div>

            <div className="h-px bg-dark-100 dark:bg-dark-700" />

            <div>
              <h3 className="font-medium text-dark-900 dark:text-white mb-2.5 text-sm">Date de publication</h3>
              <div className="space-y-2">
                {['Toutes', 'Dernières 24h', '7 derniers jours', '14 derniers jours', '30 derniers jours'].map((date) => (
                  <label key={date} className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="radio"
                      name="dateRange"
                      checked={selectedDateRange === date}
                      onChange={() => {
                        setSelectedDateRange(date);
                        setCurrentPage(1);
                      }}
                      className="w-4 h-4 border-dark-300 text-primary-500 focus:ring-primary-500"
                    />
                    <span className="text-dark-700 dark:text-dark-300 text-sm">{date}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="h-px bg-dark-100 dark:bg-dark-700" />

            <div>
              <h3 className="font-medium text-dark-900 dark:text-white mb-2.5 text-sm">Type de contrat</h3>
              <div className="space-y-2">
                {['CDI', 'CDD', 'Stage', 'Freelance', 'Saisonnier'].map((type) => (
                  <label key={type} className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      className="w-4 h-4 rounded border-dark-300 text-primary-500 focus:ring-primary-500"
                      checked={selectedContracts.includes(type)}
                      onChange={() => toggleFilter(setSelectedContracts, type)}
                    />
                    <span className="text-dark-700 dark:text-dark-300 text-sm">{type}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="h-px bg-dark-100 dark:bg-dark-700" />

            <div>
              <h3 className="font-medium text-dark-900 dark:text-white mb-2.5 text-sm">Niveau d'expérience</h3>
              <div className="space-y-2">
                {['Débutant', '1 à 3 ans', '3 à 5 ans', '+5 ans'].map((exp) => (
                  <label key={exp} className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      className="w-4 h-4 rounded border-dark-300 text-primary-500 focus:ring-primary-500"
                      checked={selectedExperiences.includes(exp)}
                      onChange={() => toggleFilter(setSelectedExperiences, exp)}
                    />
                    <span className="text-dark-700 dark:text-dark-300 text-sm">{exp}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="h-px bg-dark-100 dark:bg-dark-700" />

            <div>
              <h3 className="font-medium text-dark-900 dark:text-white mb-2.5 text-sm">Fourchette salariale (MAD)</h3>
              <div className="space-y-2">
                {[
                  'Moins de 5 000 DH',
                  '5 000 - 8 000 DH',
                  '8 000 - 12 000 DH',
                  '12 000 - 20 000 DH',
                  'Plus de 20 000 DH',
                ].map((range) => (
                  <label key={range} className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      className="w-4 h-4 rounded border-dark-300 text-primary-500 focus:ring-primary-500"
                      checked={selectedSalaries.includes(range)}
                      onChange={() => toggleFilter(setSelectedSalaries, range)}
                    />
                    <span className="text-dark-700 dark:text-dark-300 text-sm">{range}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* Main Results */}
        <div className="flex-1 w-full space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-4">
            <span className="text-dark-600 dark:text-dark-300 text-sm sm:text-base">
              <AnimatedCounter value={filteredJobs.length} /> {filteredJobs.length > 1 ? 'offres trouvées' : 'offre trouvée'}
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex bg-white dark:bg-dark-800 rounded-md p-1 border border-dark-100 dark:border-dark-700">
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-1.5 rounded transition-colors cursor-pointer ${viewMode === 'list' ? 'bg-dark-50 dark:bg-dark-700 text-primary-500' : 'text-dark-400'}`}
                  title="Vue liste"
                  aria-label="Vue liste"
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded transition-colors cursor-pointer ${viewMode === 'grid' ? 'bg-dark-50 dark:bg-dark-700 text-primary-500' : 'text-dark-400'}`}
                  title="Vue grille"
                  aria-label="Vue grille"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('map')}
                  className={`p-1.5 rounded transition-colors cursor-pointer ${viewMode === 'map' ? 'bg-dark-50 dark:bg-dark-700 text-primary-500' : 'text-dark-400'}`}
                  title="Vue carte"
                  aria-label="Vue carte"
                >
                  <MapIcon className="w-4 h-4" />
                </button>
              </div>
              <button
                onClick={() => setIsAlertModalOpen(true)}
                className="flex items-center gap-2 text-sm font-semibold text-primary-500 hover:text-primary-600 border border-primary-200 dark:border-primary-900/50 hover:bg-primary-50 dark:hover:bg-primary-900/20 px-3 py-1.5 rounded-md transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" /> Créer une alerte
              </button>
              <select
                className="bg-white dark:bg-dark-800 border border-dark-200 dark:border-dark-700 rounded-md px-3 py-1.5 text-sm text-dark-900 dark:text-white font-medium cursor-pointer"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="Les plus récentes">Les plus récentes</option>
                <option value="Salaire décroissant">Salaire décroissant</option>
                <option value="Distance">Distance</option>
              </select>
            </div>
          </div>

          {isLoading ? (
            <div className="bg-white dark:bg-dark-800 rounded-xl p-12 border border-dark-100 dark:border-dark-700 flex flex-col items-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
              <p className="text-sm text-dark-500 dark:text-dark-400">Chargement des offres d'emploi...</p>
            </div>
          ) : loadError ? (
            <div className="bg-white dark:bg-dark-800 rounded-xl p-12 border border-red-200 dark:border-red-900/40 text-center">
              <Briefcase className="w-10 h-10 text-red-400 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-dark-900 dark:text-white mb-2">Impossible de charger les offres</h3>
              <p className="text-sm text-dark-500 dark:text-dark-400 mb-5">{loadError}</p>
              <button
                onClick={() => void fetchPublishedJobs()}
                className="px-5 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-md font-semibold text-sm cursor-pointer"
              >
                Réessayer
              </button>
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="bg-white dark:bg-dark-800 rounded-xl p-12 border border-dark-100 dark:border-dark-700 text-center">
              <Briefcase className="w-10 h-10 text-dark-300 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-dark-900 dark:text-white mb-2">Aucune offre ne correspond</h3>
              <p className="text-sm text-dark-500 dark:text-dark-400 mb-5">
                Essayez d'élargir vos critères de recherche ou créez une alerte pour être prévenu dès qu'une offre correspondante est publiée.
              </p>
              <button
                onClick={resetAllFilters}
                className="px-5 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-md font-semibold text-sm cursor-pointer"
              >
                Réinitialiser les filtres
              </button>
            </div>
          ) : viewMode === 'map' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="overflow-y-auto space-y-3 pr-2 h-[560px] lg:h-[700px]">
                {filteredJobs.map((job) => (
                  <div
                    key={job.id}
                    onMouseEnter={() => setHoveredJobId(job.id)}
                    onMouseLeave={() => setHoveredJobId(null)}
                    onClick={() => navigate(`/jobs/${job.id}`)}
                    className={`bg-white dark:bg-dark-800 rounded-xl p-5 border transition-colors shadow-sm cursor-pointer group ${
                      hoveredJobId === job.id ? 'border-primary-500' : 'border-dark-100 dark:border-dark-700'
                    }`}
                  >
                    <h3 className="text-lg font-bold text-dark-900 dark:text-white group-hover:text-primary-500 mb-1">
                      {job.title}
                    </h3>
                    <p className="text-sm text-dark-600 dark:text-dark-400 mb-3">
                      {job.companyName} • {job.city}, {job.country}
                    </p>
                    <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
                      <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                        <DollarSign className="w-4 h-4" /> {job.salaryDisplay}
                      </span>
                      <span className="flex items-center gap-1 text-dark-500 dark:text-dark-400">
                        <Briefcase className="w-4 h-4" /> {job.contractType}
                      </span>
                      <span className="flex items-center gap-1 text-dark-500 dark:text-dark-400">
                        <Clock className="w-4 h-4" /> {job.workSchedule}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="h-[560px] lg:h-[700px] sticky top-24">
                <JobsMap
                  jobs={mapJobs}
                  hoveredJobId={hoveredJobId}
                  onSelectJob={(id) => navigate(`/jobs/${id}`)}
                />
              </div>
            </div>
          ) : (
            <div className={viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 gap-4' : 'space-y-4'}>
              {paginatedJobs.map((job, index) => {
                const isSaved = favoriteIds.has(job.id);
                return (
                  <div key={job.id} className={`flex flex-col gap-4 ${viewMode === 'grid' && index === 2 ? 'md:col-span-2' : ''}`}>
                    <div
                      onClick={() => navigate(`/jobs/${job.id}`)}
                      className={`bg-white dark:bg-dark-800 rounded-xl p-5 border-y border-r border-dark-100 dark:border-dark-700 border-l-4 border-l-primary-500 hover:border-y-primary-500 hover:border-r-primary-500 transition-colors flex ${
                        viewMode === 'grid' ? 'flex-col gap-4 h-full' : 'flex-col md:flex-row gap-6'
                      } shadow-sm hover:shadow-md cursor-pointer`}
                    >
                      <div className="flex-1 flex flex-col">
                        <div className="flex items-start justify-between gap-4 mb-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <h3 className="text-xl font-bold text-dark-900 dark:text-white hover:text-primary-500">
                                {job.title}
                              </h3>
                              {job.sponsored && (
                                <span className="px-2 py-0.5 bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400 text-xs font-semibold rounded">
                                  Sponsorisée
                                </span>
                              )}
                              {job.urgent && (
                                <span className="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 text-xs font-semibold rounded">
                                  Urgent
                                </span>
                              )}
                            </div>
                            <div className="text-primary-600 dark:text-primary-400 font-medium text-sm">
                              {job.companyName}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={(e) => handleShare(e, job.id)}
                              title="Copier le lien"
                              className="p-2 text-dark-400 hover:text-primary-500 bg-dark-50 dark:bg-dark-900 rounded-full transition-colors cursor-pointer"
                            >
                              {copiedId === job.id ? <Check className="w-4 h-4 text-green-500" /> : <Share2 className="w-4 h-4" />}
                            </button>
                            <button
                              onClick={(e) => handleSaveJob(e, job)}
                              title="Sauvegarder"
                              className={`p-2 rounded-full transition-colors cursor-pointer ${
                                isSaved
                                  ? 'text-primary-500 bg-primary-50 dark:bg-primary-900/20'
                                  : 'text-dark-400 hover:text-primary-500 bg-dark-50 dark:bg-dark-900'
                              }`}
                            >
                              <svg className={`w-4 h-4 ${isSaved ? 'fill-current' : 'fill-none'}`} stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                              </svg>
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-4 text-sm text-dark-500 dark:text-dark-400 mb-3">
                          <span className="flex items-center gap-1.5">
                            <MapPin className="w-4 h-4" /> {job.city}, {job.country}
                          </span>
                          <span className="flex items-center gap-1.5">
                            <Briefcase className="w-4 h-4" /> {job.contractType}
                          </span>
                          <span className="flex items-center gap-1.5">
                            <Clock className="w-4 h-4" /> {job.workSchedule}
                          </span>
                          <span className="flex items-center gap-1.5">
                            <DollarSign className="w-4 h-4" /> {job.salaryDisplay}
                          </span>
                        </div>

                        <p className="text-dark-600 dark:text-dark-300 text-sm line-clamp-2 mb-3">
                          {job.description}
                        </p>

                        <div className="flex flex-wrap items-center gap-2 mt-auto pt-3">
                          <span className="px-3 py-1 bg-dark-50 dark:bg-dark-900 text-dark-600 dark:text-dark-300 text-xs rounded-md">
                            {job.sector}
                          </span>
                          <span className="px-3 py-1 bg-dark-50 dark:bg-dark-900 text-dark-600 dark:text-dark-300 text-xs rounded-md">
                            {job.experienceLevel}
                          </span>
                          <span className="text-xs text-dark-400 ml-auto">
                            {formatRelativeDateFr(job.createdAt)}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col justify-end">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/jobs/${job.id}`);
                          }}
                          className="w-full md:w-auto bg-primary-50 text-primary-600 dark:bg-primary-900/20 dark:text-primary-400 hover:bg-primary-500 hover:text-white px-5 py-2.5 rounded-md font-semibold transition-colors text-sm cursor-pointer"
                        >
                          Voir l'offre
                        </button>
                      </div>
                    </div>
                    {index === 2 && <AdBanner dataAdSlot="1234567890" />}
                  </div>
                );
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex justify-center gap-2 mt-8">
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
                <button
                  key={page}
                  onClick={() => setCurrentPage(page)}
                  className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium transition-colors cursor-pointer ${
                    page === currentPage
                      ? 'bg-primary-500 text-white shadow-md'
                      : 'bg-white dark:bg-dark-800 text-dark-600 dark:text-dark-300 border border-dark-100 dark:border-dark-700'
                  }`}
                >
                  {page}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <AlertModal
        isOpen={isAlertModalOpen}
        onClose={() => setIsAlertModalOpen(false)}
        searchQuery={searchQuery || selectedSector || 'Tous les emplois'}
        locationQuery={searchCity || selectedCountry || 'Maroc'}
      />
    </div>
  );
}
