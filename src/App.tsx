import { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, BrowserRouter, useLocation, useNavigationType } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import ErrorBoundary from './components/ErrorBoundary';
import ProtectedRoute from './components/ProtectedRoute';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import Home from './pages/Home';

const Jobs = lazy(() => import('./pages/Jobs'));
const JobDetail = lazy(() => import('./pages/JobDetail'));
const Categories = lazy(() => import('./pages/Categories'));
const CandidateDashboard = lazy(() => import('./pages/CandidateDashboard'));
const RecruiterDashboard = lazy(() => import('./pages/RecruiterDashboard'));
const CompanyProfile = lazy(() => import('./pages/CompanyProfile'));
const CandidateProfile = lazy(() => import('./pages/CandidateProfile'));
const CreateProfile = lazy(() => import('./pages/CreateProfile'));
const Login = lazy(() => import('./pages/Login'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const AboutPage = lazy(() => import('./pages/LegalAndInfo').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('./pages/LegalAndInfo').then((m) => ({ default: m.ContactPage })));
const PricingPage = lazy(() => import('./pages/LegalAndInfo').then((m) => ({ default: m.PricingPage })));
const TermsPage = lazy(() => import('./pages/LegalAndInfo').then((m) => ({ default: m.TermsPage })));
const PrivacyPage = lazy(() => import('./pages/LegalAndInfo').then((m) => ({ default: m.PrivacyPage })));
const CookiesPage = lazy(() => import('./pages/LegalAndInfo').then((m) => ({ default: m.CookiesPage })));
const FAQPage = lazy(() => import('./pages/LegalAndInfo').then((m) => ({ default: m.FAQPage })));
const NotFoundPage = lazy(() => import('./pages/LegalAndInfo').then((m) => ({ default: m.NotFoundPage })));

function PageLoader() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center pt-24">
      <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
    </div>
  );
}

function ScrollManager() {
  const { pathname, search } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType !== 'POP') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [pathname, search, navigationType]);

  return null;
}

function AppContent() {
  return (
    <div className="flex flex-col min-h-screen">
      <ScrollManager />
      <Navbar />
      <main className="flex-grow">
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/jobs" element={<Jobs />} />
            <Route path="/jobs/:id" element={<JobDetail />} />
            <Route path="/categories" element={<Categories />} />

            {/* Espaces privés Candidat */}
            <Route
              path="/candidates"
              element={
                <ProtectedRoute requiredRole="candidate">
                  <CandidateDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/candidate"
              element={
                <ProtectedRoute requiredRole="candidate">
                  <CandidateDashboard />
                </ProtectedRoute>
              }
            />

            {/* Espaces privés Recruteur */}
            <Route
              path="/companies"
              element={
                <ProtectedRoute requiredRole="recruiter">
                  <RecruiterDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/recruiter"
              element={
                <ProtectedRoute requiredRole="recruiter">
                  <RecruiterDashboard />
                </ProtectedRoute>
              }
            />

            {/* Administration */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />

            {/* Profils publics & privés */}
            <Route path="/company-profile" element={<CompanyProfile />} />
            <Route path="/company-profile/:id" element={<CompanyProfile />} />
            <Route
              path="/candidate-profile"
              element={
                <ProtectedRoute>
                  <CandidateProfile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/candidate-profile/:id"
              element={
                <ProtectedRoute>
                  <CandidateProfile />
                </ProtectedRoute>
              }
            />

            {/* Authentification & Inscription */}
            <Route path="/create-profile" element={<CreateProfile />} />
            <Route path="/register" element={<CreateProfile />} />
            <Route path="/login" element={<Login />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />

            {/* Pages informatives & légales */}
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/cookies" element={<CookiesPage />} />
            <Route path="/faq" element={<FAQPage />} />

            {/* Page 404 explicite et fallback */}
            <Route path="/404" element={<NotFoundPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <AppContent />
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
