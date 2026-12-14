import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, Coffee, Moon, Sun, Bell, LogOut, User as UserIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function Navbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(() => localStorage.getItem('theme') === 'dark');
  const location = useLocation();
  const navigate = useNavigate();
  const { firebaseUser, userProfile, isAdmin, unreadNotificationsCount, logout } = useAuth();
  const { addToast } = useToast();

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDarkMode]);

  const handleLogout = async () => {
    await logout();
    addToast('Déconnexion effectuée.', 'info');
    navigate('/');
  };

  const navLinks = [
    { name: 'Accueil', path: '/', matchPaths: ['/'] },
    { name: "Offres d'emploi", path: '/jobs', matchPaths: ['/jobs'] },
    { name: 'Catégories', path: '/categories', matchPaths: ['/categories'] },
    { name: 'Tarifs', path: '/pricing', matchPaths: ['/pricing'] },
    ...(!firebaseUser || isAdmin || userProfile?.role === 'candidate'
      ? [{ name: 'Candidats', path: '/candidates', matchPaths: ['/candidates', '/dashboard/candidate'] }]
      : []),
    ...(!firebaseUser || isAdmin || userProfile?.role === 'recruiter'
      ? [{ name: 'Entreprises', path: '/companies', matchPaths: ['/companies', '/dashboard/recruiter'] }]
      : []),
    ...(firebaseUser && isAdmin ? [{ name: 'Admin', path: '/admin', matchPaths: ['/admin'] }] : []),
  ];

  const isNavLinkActive = (matchPaths: string[]) =>
    matchPaths.some((p) => (p === '/' ? location.pathname === '/' : location.pathname.startsWith(p)));

  const dashboardPath = isAdmin
    ? '/admin'
    : userProfile?.role === 'recruiter'
    ? '/dashboard/recruiter'
    : '/dashboard/candidate';

  return (
    <header className="fixed top-0 w-full z-50 bg-dark-900/95 backdrop-blur-md text-white h-[70px] flex items-center shadow-md dark:border-b dark:border-white/10">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 group shrink-0">
            <div className="w-10 h-10 rounded-xl bg-primary-500 flex items-center justify-center text-white group-hover:bg-primary-600 transition-colors">
              <Coffee className="w-6 h-6" />
            </div>
            <span className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
              L'EMPLOI <span className="text-primary-500">CAFÉ & RESTO</span>
            </span>
          </Link>

          <nav className="hidden lg:flex items-center gap-6">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={`text-sm font-medium transition-colors hover:text-primary-500 whitespace-nowrap ${
                  isNavLinkActive(link.matchPaths) ? 'text-primary-500' : 'text-white/90'
                }`}
              >
                {link.name}
              </Link>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-3">
            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="p-2 text-white/90 hover:text-white hover:bg-white/10 rounded-full transition-colors cursor-pointer"
              aria-label="Basculer le thème sombre"
            >
              {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>

            {firebaseUser ? (
              <>
                <Link
                  to={dashboardPath}
                  className="relative p-2 text-white/90 hover:text-white hover:bg-white/10 rounded-full transition-colors"
                  title="Notifications"
                  aria-label="Notifications"
                >
                  <Bell className="w-5 h-5" />
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-primary-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                      {unreadNotificationsCount}
                    </span>
                  )}
                </Link>
                <Link
                  to={dashboardPath}
                  className="flex items-center gap-2 text-sm font-semibold border border-white/20 hover:bg-white/10 text-white px-4 py-2 rounded-md transition-all"
                >
                  <UserIcon className="w-4 h-4 text-primary-400" />
                  <span className="max-w-[120px] truncate">
                    {userProfile?.displayName || firebaseUser.displayName || 'Mon espace'}
                  </span>
                </Link>
                <button
                  onClick={handleLogout}
                  className="p-2 text-white/80 hover:text-red-400 hover:bg-white/10 rounded-md transition-colors cursor-pointer"
                  title="Se déconnecter"
                  aria-label="Se déconnecter"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-semibold border border-white/20 hover:bg-white/10 text-white px-4 py-2 rounded-md transition-all whitespace-nowrap"
                >
                  Connexion
                </Link>
                <Link
                  to="/companies"
                  className="text-sm font-semibold bg-primary-500 text-white px-4 py-2 rounded-md hover:bg-primary-600 transition-all whitespace-nowrap"
                >
                  Publier une offre
                </Link>
              </>
            )}
          </div>

          <button
            className="lg:hidden p-2 text-white cursor-pointer"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label={isMobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
          >
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="lg:hidden absolute top-[70px] left-0 right-0 bg-white dark:bg-dark-900 border-t border-dark-100 dark:border-dark-800 shadow-xl z-50"
          >
            <div className="px-4 py-6 flex flex-col gap-3">
              {navLinks.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`text-base font-medium py-2 px-3 rounded-lg ${
                    isNavLinkActive(link.matchPaths)
                      ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400'
                      : 'text-dark-900 dark:text-white'
                  }`}
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  {link.name}
                </Link>
              ))}
              <div className="h-px bg-dark-100 dark:bg-dark-800 my-1" />
              <div className="flex items-center justify-between py-2 px-3">
                <span className="text-sm font-medium text-dark-600 dark:text-dark-300">
                  Thème sombre
                </span>
                <button
                  onClick={() => setIsDarkMode(!isDarkMode)}
                  className="p-2 rounded-full bg-dark-100 dark:bg-dark-800 text-dark-900 dark:text-white cursor-pointer"
                  aria-label="Basculer le thème"
                >
                  {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                </button>
              </div>
              {firebaseUser ? (
                <div className="grid grid-cols-2 gap-3 mt-2">
                  <Link
                    to={dashboardPath}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="w-full py-3 text-center rounded-xl bg-primary-500 text-white text-sm font-semibold"
                  >
                    Mon espace
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="w-full py-3 text-center rounded-xl border border-dark-200 dark:border-dark-700 text-sm font-semibold text-dark-800 dark:text-white"
                  >
                    Déconnexion
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 mt-2">
                  <Link
                    to="/login"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="w-full py-3 text-center rounded-xl border border-dark-200 dark:border-dark-700 text-sm font-semibold text-dark-900 dark:text-white"
                  >
                    Connexion
                  </Link>
                  <Link
                    to="/create-profile"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="w-full py-3 text-center rounded-xl bg-primary-500 text-white text-sm font-semibold shadow-md"
                  >
                    Inscription
                  </Link>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
