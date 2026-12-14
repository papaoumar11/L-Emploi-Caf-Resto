import { Link } from 'react-router-dom';
import { Coffee, MapPin, Mail, Phone } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-dark-900 text-dark-300 pt-16 pb-10 border-t border-dark-800">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-12">
          <div>
            <Link to="/" className="flex items-center gap-2 mb-5">
              <div className="w-10 h-10 rounded-xl bg-primary-500 flex items-center justify-center text-white">
                <Coffee className="w-6 h-6" />
              </div>
              <span className="text-xl font-bold tracking-tight text-white">
                L'Emploi <span className="text-primary-500">Café & Resto</span>
              </span>
            </Link>
            <p className="mb-6 leading-relaxed text-sm text-dark-300">
              Plateforme marocaine et internationale de recrutement dédiée aux cafés, restaurants, boulangeries et hôtels.
            </p>
            <div className="flex flex-wrap gap-3 text-xs">
              <Link to="/about" className="px-3 py-1.5 rounded-md bg-dark-800 hover:bg-primary-500 hover:text-white transition-colors">
                À propos
              </Link>
              <Link to="/contact" className="px-3 py-1.5 rounded-md bg-dark-800 hover:bg-primary-500 hover:text-white transition-colors">
                Contact
              </Link>
              <Link to="/faq" className="px-3 py-1.5 rounded-md bg-dark-800 hover:bg-primary-500 hover:text-white transition-colors">
                FAQ
              </Link>
            </div>
          </div>

          <div>
            <h3 className="text-white font-semibold text-lg mb-5">Candidats</h3>
            <ul className="space-y-3 text-sm">
              <li><Link to="/jobs" className="hover:text-primary-500 transition-colors">Rechercher une offre</Link></li>
              <li><Link to="/categories" className="hover:text-primary-500 transition-colors">Catégories & Métiers</Link></li>
              <li><Link to="/register" className="hover:text-primary-500 transition-colors">Créer mon profil & CV</Link></li>
              <li><Link to="/dashboard/candidate" className="hover:text-primary-500 transition-colors">Espace Candidat & Alertes</Link></li>
              <li><Link to="/login" className="hover:text-primary-500 transition-colors">Connexion</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-white font-semibold text-lg mb-5">Recruteurs</h3>
            <ul className="space-y-3 text-sm">
              <li><Link to="/companies" className="hover:text-primary-500 transition-colors">Publier une offre</Link></li>
              <li><Link to="/pricing" className="hover:text-primary-500 transition-colors">Tarifs & Packs</Link></li>
              <li><Link to="/companies" className="hover:text-primary-500 transition-colors">Tableau de bord & CVthèque</Link></li>
              <li><Link to="/contact" className="hover:text-primary-500 transition-colors">Accompagnement RH</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-white font-semibold text-lg mb-5">Contact</h3>
            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-primary-500 shrink-0 mt-0.5" />
                <span>Casablanca, Maroc — Couverture nationale & internationale</span>
              </li>
              <li className="flex items-center gap-3">
                <Phone className="w-5 h-5 text-primary-500 shrink-0" />
                <a href="tel:+212522000000" className="hover:text-white transition-colors">+212 5 22 00 00 00</a>
              </li>
              <li className="flex items-center gap-3">
                <Mail className="w-5 h-5 text-primary-500 shrink-0" />
                <a href="mailto:contact@emploicaferesto.ma" className="hover:text-white transition-colors">contact@emploicaferesto.ma</a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-dark-800 flex flex-col md:flex-row items-center justify-between gap-4 text-sm">
          <p>© {new Date().getFullYear()} L'Emploi Café & Resto. Tous droits réservés.</p>
          <div className="flex flex-wrap items-center gap-6">
            <Link to="/privacy" className="hover:text-white transition-colors">Confidentialité</Link>
            <Link to="/terms" className="hover:text-white transition-colors">Conditions d'utilisation</Link>
            <Link to="/cookies" className="hover:text-white transition-colors">Cookies</Link>
            <Link to="/faq" className="hover:text-white transition-colors">FAQ</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
