import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Loader2, Mail, MapPin, Phone, Send, AlertCircle, CreditCard, ShieldCheck } from 'lucide-react';
import FAQ from '../components/FAQ';
import { usePageSEO } from '../hooks/usePageSEO';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { apiGet, apiPostAuthed, apiPostPublic } from '../services/apiClient';

interface BillingPlan {
  id: string;
  name: string;
  priceMad: number;
  priceEur: number;
  period: string;
  offerLimit: number;
  features: string[];
}

export function AboutPage() {
  usePageSEO({
    title: 'À propos',
    description: "Découvrez la mission de L'Emploi Café & Resto pour le recrutement CHR au Maroc et à l'international.",
    canonicalPath: '/about',
  });

  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-28 pb-20 px-4">
      <div className="max-w-4xl mx-auto bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-8 sm:p-12 space-y-6">
        <h1 className="text-3xl font-bold text-dark-900 dark:text-white">À propos de L'Emploi Café & Resto</h1>
        <p className="text-dark-600 dark:text-dark-300 leading-relaxed">
          L'Emploi Café & Resto est une plateforme de recrutement spécialisée dans les métiers des cafés, restaurants, boulangeries-pâtisseries et établissements hôteliers au Maroc (Casablanca, Rabat, Marrakech, Tanger, Agadir, Fès) ainsi qu'à l'international.
        </p>
        <p className="text-dark-600 dark:text-dark-300 leading-relaxed">
          Notre mission est de connecter rapidement les talents qualifiés (chefs cuisiniers, serveurs, baristas, pâtissiers, managers, réceptionnistes) avec les établissements qui recrutent, grâce à des outils de suivi transparents et à une assistance rédactionnelle IA sécurisée.
        </p>
        <div className="pt-4 flex flex-wrap gap-4">
          <Link to="/jobs" className="px-6 py-2.5 bg-primary-500 text-white font-semibold rounded-md text-sm">
            Explorer les offres
          </Link>
          <Link to="/create-profile" className="px-6 py-2.5 border border-dark-200 dark:border-dark-700 font-semibold rounded-md text-sm">
            Créer un compte
          </Link>
        </div>
      </div>
    </div>
  );
}

export function ContactPage() {
  usePageSEO({
    title: 'Contact',
    description: "Contactez l'équipe L'Emploi Café & Resto à Casablanca, Maroc.",
    canonicalPath: '/contact',
  });

  const { addToast } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      await apiPostPublic('/api/contact', { name, email, subject, message });
      addToast('Message envoyé avec succès !', 'success');
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Impossible d'envoyer le message.", 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-28 pb-20 px-4">
      <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-8">
        <div className="bg-dark-900 text-white rounded-2xl p-8 space-y-6">
          <h1 className="text-3xl font-bold">Contactez-nous</h1>
          <p className="text-dark-300 text-sm leading-relaxed">
            Une question sur un recrutement, un compte entreprise ou une fonctionnalité ? Notre équipe basée au Maroc vous répond rapidement.
          </p>
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-3">
              <MapPin className="w-5 h-5 text-primary-500" />
              <span>123 Avenue Hassan II, Casablanca, Maroc</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="w-5 h-5 text-primary-500" />
              <span>+212 5 22 00 00 00</span>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="w-5 h-5 text-primary-500" />
              <span>contact@emploicaferesto.ma</span>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-8 space-y-4"
        >
          <h2 className="text-xl font-bold text-dark-900 dark:text-white">Envoyer un message</h2>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nom complet"
            className="w-full px-3 py-2.5 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Votre adresse email"
            className="w-full px-3 py-2.5 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
          />
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Sujet"
            className="w-full px-3 py-2.5 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
          />
          <textarea
            required
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Votre message (10 caractères minimum)..."
            className="w-full px-3 py-2.5 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm"
          />
          <button
            type="submit"
            disabled={sending}
            className="w-full py-3 bg-primary-500 hover:bg-primary-600 text-white font-semibold rounded-md text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Envoyer
          </button>
        </form>
      </div>
    </div>
  );
}

export function PricingPage() {
  usePageSEO({
    title: 'Tarifs & Abonnements Recruteurs',
    description:
      "Plans gratuits pour candidats et forfaits recruteurs transparents en MAD / EUR pour publier vos offres et sponsoriser vos annonces.",
    canonicalPath: '/pricing',
  });

  const { firebaseUser, getIdToken } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [stripeConfigured, setStripeConfigured] = useState(false);
  const [paymentNote, setPaymentNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [checkoutBusyId, setCheckoutBusyId] = useState<string | null>(null);

  useEffect(() => {
    apiGet<{ stripeConfigured: boolean; paymentMethodsNote: string; plans: BillingPlan[] }>('/api/billing/plans')
      .then((res) => {
        setPlans(res.plans);
        setStripeConfigured(res.stripeConfigured);
        setPaymentNote(res.paymentMethodsNote);
      })
      .catch((err) => addToast(err instanceof Error ? err.message : 'Erreur chargement tarifs.', 'error'))
      .finally(() => setLoading(false));
  }, [addToast]);

  const handleCheckout = async (planId: string) => {
    if (planId === 'free') {
      navigate('/create-profile');
      return;
    }
    if (!firebaseUser) {
      addToast('Connectez-vous avec votre compte recruteur pour souscrire à un forfait.', 'info');
      navigate('/login');
      return;
    }
    setCheckoutBusyId(planId);
    try {
      const token = await getIdToken();
      const res = await apiPostAuthed<{ url: string }>('/api/billing/checkout', token, { planId });
      if (res.url) {
        window.location.assign(res.url);
      }
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Paiement indisponible.', 'error');
    } finally {
      setCheckoutBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-28 pb-20 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h1 className="text-3xl sm:text-4xl font-bold text-dark-900 dark:text-white mb-3">
            Tarifs & Formules de Recrutement
          </h1>
          <p className="text-dark-600 dark:text-dark-300 text-sm sm:text-base">
            L'inscription et la candidature sont 100% gratuites pour tous les candidats. Les recruteurs démarrent gratuitement puis évoluent selon leurs besoins.
          </p>
        </div>

        {!loading && !stripeConfigured && (
          <div className="mb-8 p-4 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 flex items-start gap-3 text-sm text-amber-800 dark:text-amber-300">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <strong>Paiement en ligne en attente de configuration marchande :</strong> Les clés Stripe (
              <code>STRIPE_SECRET_KEY</code>, <code>STRIPE_WEBHOOK_SECRET</code>) ne sont pas encore configurées côté serveur. Aucune transaction factice n'est simulée.
            </div>
          </div>
        )}

        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className={`bg-white dark:bg-dark-800 rounded-2xl border p-6 flex flex-col shadow-sm ${
                  plan.id === 'pro' ? 'border-primary-500 ring-2 ring-primary-500/20' : 'border-dark-100 dark:border-dark-700'
                }`}
              >
                <h2 className="text-xl font-bold text-dark-900 dark:text-white mb-1">{plan.name}</h2>
                <div className="my-4">
                  <span className="text-3xl font-extrabold text-dark-900 dark:text-white">
                    {plan.priceMad === 0 ? 'Gratuit' : `${plan.priceMad} MAD`}
                  </span>
                  {plan.priceEur > 0 && (
                    <span className="text-xs text-dark-500 block mt-1">
                      (~{plan.priceEur} €) • {plan.period}
                    </span>
                  )}
                </div>

                <ul className="space-y-2.5 text-sm text-dark-600 dark:text-dark-300 mb-6 flex-1">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-primary-500 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <button
                  onClick={() => handleCheckout(plan.id)}
                  disabled={checkoutBusyId === plan.id}
                  className={`w-full py-2.5 rounded-md font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                    plan.id === 'pro'
                      ? 'bg-primary-500 hover:bg-primary-600 text-white'
                      : 'bg-dark-900 hover:bg-dark-800 text-white'
                  }`}
                >
                  {checkoutBusyId === plan.id && <Loader2 className="w-4 h-4 animate-spin" />}
                  {plan.id === 'free' ? 'Démarrer gratuitement' : 'Choisir cette formule'}
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="mt-10 bg-white dark:bg-dark-800 rounded-xl border border-dark-100 dark:border-dark-700 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm">
          <div className="flex items-center gap-3">
            <CreditCard className="w-6 h-6 text-primary-500 shrink-0" />
            <div>
              <strong className="text-dark-900 dark:text-white">Paiement sécurisé Maroc & International</strong>
              <p className="text-dark-500 dark:text-dark-400 text-xs mt-0.5">
                {paymentNote || 'Cartes marocaines CMI compatibles e-commerce et cartes internationales via Stripe.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-emerald-600 font-semibold">
            <ShieldCheck className="w-4 h-4" /> Vérification Webhook Stripe serveur
          </div>
        </div>
      </div>
    </div>
  );
}

export function TermsPage() {
  usePageSEO({
    title: "Conditions d'utilisation",
    description: "Conditions générales d'utilisation de L'Emploi Café & Resto.",
    canonicalPath: '/terms',
  });

  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-28 pb-20 px-4">
      <div className="max-w-4xl mx-auto bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-8 sm:p-12 space-y-5 text-sm text-dark-600 dark:text-dark-300 leading-relaxed">
        <h1 className="text-3xl font-bold text-dark-900 dark:text-white">Conditions Générales d'Utilisation</h1>
        <p>L'utilisation de la plateforme L'Emploi Café & Resto implique l'acceptation pleine et entière des présentes conditions.</p>
        <h2 className="text-lg font-bold text-dark-900 dark:text-white pt-2">1. Accès Candidats & Recruteurs</h2>
        <p>L'inscription candidat et la soumission de candidatures sont gratuites. Les recruteurs s'engagent à publier uniquement des offres d'emploi réelles, légales et conformes au Code du travail marocain ou du pays concerné.</p>
        <h2 className="text-lg font-bold text-dark-900 dark:text-white pt-2">2. Confidentialité & Usage loyal</h2>
        <p>Les coordonnées des candidats ne doivent être utilisées que dans le cadre exclusif d'un processus de recrutement.</p>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  usePageSEO({
    title: 'Politique de confidentialité',
    description: 'Protection des données personnelles (Loi 09-08 Maroc & RGPD) sur L’Emploi Café & Resto.',
    canonicalPath: '/privacy',
  });

  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-28 pb-20 px-4">
      <div className="max-w-4xl mx-auto bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-8 sm:p-12 space-y-5 text-sm text-dark-600 dark:text-dark-300 leading-relaxed">
        <h1 className="text-3xl font-bold text-dark-900 dark:text-white">Politique de Confidentialité</h1>
        <p>Conformément à la loi marocaine n° 09-08 relative à la protection des personnes physiques à l'égard du traitement des données à caractère personnel, vos données privées (email, téléphone, documents) sont isolées et accessibles uniquement par vous et les recruteurs auprès desquels vous postulez.</p>
        <p>Vous pouvez modifier ou supprimer vos alertes, favoris et documents à tout moment depuis votre espace personnel.</p>
      </div>
    </div>
  );
}

export function CookiesPage() {
  usePageSEO({
    title: 'Politique de cookies',
    description: 'Gestion des cookies et traceurs sur L’Emploi Café & Resto.',
    canonicalPath: '/cookies',
  });

  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-28 pb-20 px-4">
      <div className="max-w-4xl mx-auto bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-8 sm:p-12 space-y-5 text-sm text-dark-600 dark:text-dark-300 leading-relaxed">
        <h1 className="text-3xl font-bold text-dark-900 dark:text-white">Politique de Cookies</h1>
        <p>Nous utilisons uniquement le stockage technique nécessaire au maintien de votre session authentifiée Firebase et à la mémorisation de votre préférence de thème (clair/sombre).</p>
      </div>
    </div>
  );
}

export function FAQPage() {
  usePageSEO({
    title: 'Questions Fréquentes (FAQ)',
    description: "Réponses aux questions fréquentes sur L'Emploi Café & Resto.",
    canonicalPath: '/faq',
  });

  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-20">
      <FAQ />
    </div>
  );
}

export function NotFoundPage() {
  usePageSEO({
    title: 'Page introuvable (404)',
    description: 'La page demandée est introuvable.',
    noIndex: true,
  });

  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-32 pb-20 px-4 flex items-center justify-center">
      <div className="max-w-md w-full bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-10 text-center shadow-sm">
        <div className="text-6xl font-extrabold text-primary-500 mb-3">404</div>
        <h1 className="text-2xl font-bold text-dark-900 dark:text-white mb-2">Page introuvable</h1>
        <p className="text-sm text-dark-600 dark:text-dark-300 mb-6">
          Désolé, l'adresse que vous recherchez n'existe pas ou a été déplacée.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link to="/" className="px-5 py-2.5 bg-primary-500 text-white rounded-md font-semibold text-sm">
            Retour à l'accueil
          </Link>
          <Link to="/jobs" className="px-5 py-2.5 border border-dark-200 dark:border-dark-700 rounded-md font-semibold text-sm">
            Voir les offres
          </Link>
        </div>
      </div>
    </div>
  );
}
