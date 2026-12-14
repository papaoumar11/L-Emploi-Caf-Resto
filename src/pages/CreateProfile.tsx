import React, { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { Upload, Sparkles, Briefcase, MapPin, User, Mail, Lock, FileText, CheckCircle2, Loader2, Building2, Chrome } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePageSEO } from '../hooks/usePageSEO';
import { MOROCCO_CITIES, SUPPORTED_COUNTRIES } from '../data/moroccoLocations';
import {
  UserRole,
  upsertCandidateProfile,
  upsertCompany,
  addUserDocument,
} from '../services/firestoreService';
import { validateAndUploadCvDocument } from '../services/storageService';

export default function CreateProfile() {
  usePageSEO({
    title: 'Créer un compte & Profil',
    description: "Inscrivez-vous gratuitement en tant que candidat ou recruteur dans l'hôtellerie et la restauration au Maroc.",
    noIndex: true,
  });

  const navigate = useNavigate();
  const { firebaseUser, userProfile, isAdmin, loading, registerWithEmail, signInWithGoogle, getIdToken } = useAuth();
  const { addToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [role, setRole] = useState<UserRole>('candidate');
  const [isDragOver, setIsDragOver] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && !isSubmitting && firebaseUser && userProfile) {
      navigate(
        isAdmin
          ? '/admin'
          : userProfile.role === 'recruiter'
          ? '/dashboard/recruiter'
          : '/dashboard/candidate',
        { replace: true }
      );
    }
  }, [loading, isSubmitting, firebaseUser, userProfile, isAdmin, navigate]);

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    job: 'Serveur / Serveuse',
    companyName: '',
    city: 'Casablanca',
    country: 'Maroc',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateField = (name: string, value: string) => {
    let error = '';
    switch (name) {
      case 'firstName':
        if (!value.trim()) error = 'Le prénom est requis';
        break;
      case 'lastName':
        if (!value.trim()) error = 'Le nom est requis';
        break;
      case 'email':
        if (!value) error = "L'email est requis";
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) error = "L'adresse email est invalide";
        break;
      case 'password':
        if (!value) error = 'Le mot de passe est requis';
        else if (value.length < 8) error = 'Au moins 8 caractères requis';
        break;
      case 'city':
        if (!value.trim()) error = 'La ville est requise';
        break;
      case 'companyName':
        if (role === 'recruiter' && !value.trim()) error = "Le nom de l'établissement est requis";
        break;
    }
    setErrors((prev) => ({ ...prev, [name]: error }));
    return error === '';
  };

  const handleFilePick = (picked: File | null) => {
    if (!picked) return;
    if (picked.size > 5 * 1024 * 1024) {
      addToast('Le fichier ne doit pas dépasser 5 Mo.', 'error');
      return;
    }
    setFile(picked);
  };

  const handleGoogleSignUp = async () => {
    setIsSubmitting(true);
    try {
      const user = await signInWithGoogle(role);
      if (user.role === 'candidate') {
        await upsertCandidateProfile(user.uid, {
          displayName: user.displayName,
          jobTitle: formData.job || 'Professionnel Café & Resto',
          city: formData.city || 'Casablanca',
          country: formData.country || 'Maroc',
          skills: [],
          openToWork: true,
        });
        navigate('/dashboard/candidate', { replace: true });
      } else {
        await upsertCompany(user.uid, {
          name: formData.companyName.trim() || `${user.displayName} Établissement`,
          sector: 'Restauration & Hôtellerie',
          city: formData.city || 'Casablanca',
          country: formData.country || 'Maroc',
        });
        navigate('/dashboard/recruiter', { replace: true });
      }
      addToast('Compte connecté avec Google !', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Échec de l'inscription Google.", 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fieldsToCheck = ['firstName', 'lastName', 'email', 'password', 'city'];
    if (role === 'recruiter') fieldsToCheck.push('companyName');

    let isValid = true;
    for (const key of fieldsToCheck) {
      if (!validateField(key, formData[key as keyof typeof formData])) {
        isValid = false;
      }
    }
    if (!isValid) return;

    setIsSubmitting(true);
    try {
      const displayName = `${formData.firstName.trim()} ${formData.lastName.trim()}`;
      const user = await registerWithEmail({
        email: formData.email,
        password: formData.password,
        displayName,
        role,
        city: formData.city,
        country: formData.country,
      });

      if (role === 'candidate') {
        let extractedText = '';
        let storagePath = '';
        let uploadedName = file?.name || '';
        let uploadedMime = file?.type || 'application/pdf';
        let uploadedSize = file?.size || 0;

        if (file) {
          if (file.type.startsWith('text/')) {
            extractedText = (await file.text()).slice(0, 15000);
          }
          try {
            const token = await getIdToken();
            const uploaded = await validateAndUploadCvDocument({
              file,
              token,
              scope: 'personal',
            });
            storagePath = uploaded.storagePath;
            uploadedName = uploaded.sanitizedName;
            uploadedMime = uploaded.mimeType;
            uploadedSize = uploaded.sizeBytes;
          } catch (uploadErr) {
            addToast(
              uploadErr instanceof Error ? uploadErr.message : 'CV ignoré (format non valide).',
              'error'
            );
            uploadedName = '';
          }
        }

        await upsertCandidateProfile(user.uid, {
          displayName,
          jobTitle: formData.job,
          city: formData.city,
          country: formData.country,
          experienceYears: 1,
          skills: [],
          cvFileName: uploadedName,
          cvStoragePath: storagePath,
          cvSummary: extractedText,
          openToWork: true,
        });
        if (file && uploadedName) {
          await addUserDocument(user.uid, {
            name: uploadedName,
            docType: 'cv',
            mimeType: uploadedMime,
            sizeBytes: uploadedSize,
            storagePath,
            contentText: extractedText,
          });
        }
        addToast('Profil candidat créé avec succès !', 'success');
        navigate('/candidates');
      } else {
        await upsertCompany(user.uid, {
          name: formData.companyName.trim(),
          sector: 'Restauration & Hôtellerie',
          city: formData.city,
          country: formData.country,
        });
        addToast('Compte recruteur créé avec succès !', 'success');
        navigate('/companies');
      }
    } catch (err) {
      const code = (err as { code?: string })?.code;
      const msg =
        code === 'auth/email-already-in-use'
          ? 'Cette adresse email est déjà utilisée.'
          : code === 'auth/operation-not-allowed'
          ? "L'inscription par email/mot de passe doit être activée dans Firebase Console, ou utilisez Continuer avec Google."
          : err instanceof Error
          ? err.message
          : 'Erreur lors de la création du compte.';
      addToast(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 pt-24 pb-12 flex items-center justify-center">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-6xl">
        <div className="bg-white dark:bg-dark-800 rounded-2xl shadow-xl overflow-hidden border border-dark-100 dark:border-dark-700 flex flex-col lg:flex-row">
          <div className="w-full lg:w-3/5 p-8 md:p-10">
            <div className="mb-6">
              <h1 className="text-3xl font-bold text-dark-900 dark:text-white mb-2">Créez votre compte</h1>
              <p className="text-dark-600 dark:text-dark-300 text-sm">
                Inscription gratuite pour les candidats. Accès immédiat aux offres et candidatures au Maroc.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-6">
              {([
                { id: 'candidate', label: 'Je suis Candidat' },
                { id: 'recruiter', label: 'Je suis Recruteur' },
              ] as const).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setRole(item.id)}
                  className={`py-2.5 px-4 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                    role === item.id
                      ? 'bg-primary-500 text-white border-primary-500 shadow-sm'
                      : 'bg-dark-50 dark:bg-dark-900 text-dark-700 dark:text-dark-300 border-dark-200 dark:border-dark-700'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleGoogleSignUp}
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 border border-dark-200 dark:border-dark-700 bg-white dark:bg-dark-900 hover:bg-dark-50 dark:hover:bg-dark-700 text-dark-900 dark:text-white font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer mb-5"
            >
              <Chrome className="w-5 h-5 text-primary-500" />
              S'inscrire rapidement avec Google
            </button>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1.5">Prénom</label>
                  <div className="relative">
                    <User className="absolute left-3 top-3 w-5 h-5 text-dark-400" />
                    <input
                      type="text"
                      value={formData.firstName}
                      onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                      className={`w-full pl-10 pr-4 py-2.5 bg-dark-50 dark:bg-dark-900 border ${errors.firstName ? 'border-red-500' : 'border-dark-200 dark:border-dark-700'} rounded-md text-dark-900 dark:text-white focus:outline-none focus:border-primary-500`}
                      placeholder="Youssef"
                    />
                  </div>
                  {errors.firstName && <p className="text-red-500 text-xs mt-1">{errors.firstName}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1.5">Nom</label>
                  <div className="relative">
                    <User className="absolute left-3 top-3 w-5 h-5 text-dark-400" />
                    <input
                      type="text"
                      value={formData.lastName}
                      onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                      className={`w-full pl-10 pr-4 py-2.5 bg-dark-50 dark:bg-dark-900 border ${errors.lastName ? 'border-red-500' : 'border-dark-200 dark:border-dark-700'} rounded-md text-dark-900 dark:text-white focus:outline-none focus:border-primary-500`}
                      placeholder="Amrani"
                    />
                  </div>
                  {errors.lastName && <p className="text-red-500 text-xs mt-1">{errors.lastName}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1.5">Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 w-5 h-5 text-dark-400" />
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className={`w-full pl-10 pr-4 py-2.5 bg-dark-50 dark:bg-dark-900 border ${errors.email ? 'border-red-500' : 'border-dark-200 dark:border-dark-700'} rounded-md text-dark-900 dark:text-white focus:outline-none focus:border-primary-500`}
                      placeholder="nom@exemple.ma"
                    />
                  </div>
                  {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1.5">Mot de passe</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 w-5 h-5 text-dark-400" />
                    <input
                      type="password"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      className={`w-full pl-10 pr-4 py-2.5 bg-dark-50 dark:bg-dark-900 border ${errors.password ? 'border-red-500' : 'border-dark-200 dark:border-dark-700'} rounded-md text-dark-900 dark:text-white focus:outline-none focus:border-primary-500`}
                      placeholder="8 caractères minimum"
                    />
                  </div>
                  {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {role === 'candidate' ? (
                  <div>
                    <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1.5">Poste visé</label>
                    <div className="relative">
                      <Briefcase className="absolute left-3 top-3 w-4 h-4 text-dark-400" />
                      <select
                        value={formData.job}
                        onChange={(e) => setFormData({ ...formData, job: e.target.value })}
                        className="w-full pl-9 pr-4 py-2.5 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm text-dark-900 dark:text-white"
                      >
                        <option value="Serveur / Serveuse">Serveur / Serveuse</option>
                        <option value="Chef Cuisinier">Chef Cuisinier</option>
                        <option value="Chef de Partie">Chef de Partie</option>
                        <option value="Barista">Barista</option>
                        <option value="Manager Restaurant">Manager Restaurant</option>
                        <option value="Réceptionniste">Réceptionniste</option>
                        <option value="Pâtissier">Pâtissier</option>
                      </select>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1.5">Établissement</label>
                    <div className="relative">
                      <Building2 className="absolute left-3 top-3 w-4 h-4 text-dark-400" />
                      <input
                        type="text"
                        value={formData.companyName}
                        onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                        placeholder="Ex: Café de France"
                        className={`w-full pl-9 pr-4 py-2.5 bg-dark-50 dark:bg-dark-900 border ${errors.companyName ? 'border-red-500' : 'border-dark-200 dark:border-dark-700'} rounded-md text-sm text-dark-900 dark:text-white`}
                      />
                    </div>
                    {errors.companyName && <p className="text-red-500 text-xs mt-1">{errors.companyName}</p>}
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1.5">Ville</label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-3 w-4 h-4 text-dark-400" />
                    <input
                      list="morocco-cities-list"
                      type="text"
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      className="w-full pl-9 pr-4 py-2.5 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm text-dark-900 dark:text-white"
                      placeholder="Casablanca"
                    />
                    <datalist id="morocco-cities-list">
                      {MOROCCO_CITIES.map((c) => (
                        <option key={c.name} value={c.name} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1.5">Pays</label>
                  <select
                    value={formData.country}
                    onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                    className="w-full px-3 py-2.5 bg-dark-50 dark:bg-dark-900 border border-dark-200 dark:border-dark-700 rounded-md text-sm text-dark-900 dark:text-white"
                  >
                    {SUPPORTED_COUNTRIES.map((country) => (
                      <option key={country} value={country}>
                        {country}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {role === 'candidate' && (
                <div>
                  <label className="block text-sm font-medium text-dark-700 dark:text-dark-300 mb-1.5">
                    Votre CV (PDF, DOC, DOCX ou TXT)
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.txt"
                    className="hidden"
                    onChange={(e) => handleFilePick(e.target.files?.[0] || null)}
                  />
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragOver(true);
                    }}
                    onDragLeave={() => setIsDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragOver(false);
                      handleFilePick(e.dataTransfer.files?.[0] || null);
                    }}
                    className={`border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center transition-colors cursor-pointer ${
                      isDragOver
                        ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/10'
                        : 'border-dark-200 dark:border-dark-700 bg-dark-50 dark:bg-dark-900 hover:bg-dark-100 dark:hover:bg-dark-800'
                    }`}
                  >
                    {file ? (
                      <div className="flex flex-col items-center gap-1.5 text-primary-600 dark:text-primary-400">
                        <FileText className="w-8 h-8" />
                        <span className="font-semibold text-sm">{file.name}</span>
                        <span className="text-xs text-dark-500">{(file.size / 1024).toFixed(0)} Ko</span>
                      </div>
                    ) : (
                      <>
                        <Upload className="w-6 h-6 text-dark-400 mb-2" />
                        <p className="text-sm font-medium text-dark-900 dark:text-white">
                          Glissez votre CV ici ou <span className="text-primary-500">parcourez</span>
                        </p>
                        <p className="text-xs text-dark-500">Max 5 Mo</p>
                      </>
                    )}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-primary-500 hover:bg-primary-600 disabled:opacity-50 text-white font-semibold py-3 rounded-md transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitting && <Loader2 className="w-5 h-5 animate-spin" />}
                Créer mon compte {role === 'candidate' ? 'Candidat' : 'Recruteur'}
              </button>

              <p className="text-center text-sm text-dark-500 dark:text-dark-400">
                Vous avez déjà un compte ?{' '}
                <Link to="/login" className="text-primary-500 hover:underline font-semibold">
                  Connectez-vous
                </Link>
              </p>
            </form>
          </div>

          <div className="w-full lg:w-2/5 p-8 md:p-12 bg-dark-900 relative overflow-hidden flex flex-col justify-center text-white">
            <div className="absolute top-0 right-0 w-64 h-64 bg-primary-500/20 rounded-full -mr-20 -mt-20 blur-3xl" />
            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary-500/20 text-primary-400 font-semibold text-xs uppercase tracking-wider mb-6 border border-primary-500/30">
                <Sparkles className="w-4 h-4" /> Plateforme Sécurisée
              </div>
              <h2 className="text-3xl font-bold mb-6">Recrutement CHR au Maroc & à l'international</h2>
              <div className="space-y-5">
                {[
                  {
                    title: 'Sauvegarde persistante Firebase',
                    desc: 'Retrouvez vos candidatures, favoris, documents et alertes à tout moment après reconnexion.',
                  },
                  {
                    title: 'Outils IA Gemini intégrés',
                    desc: 'Améliorez votre CV ou générez des lettres de motivation et offres d’emploi en français.',
                  },
                  {
                    title: 'Suivi en temps réel',
                    desc: 'Chaque étape du recrutement est tracée entre le candidat et l’établissement.',
                  },
                ].map((feature, i) => (
                  <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 + i * 0.1 }}
                    key={feature.title}
                    className="flex gap-3"
                  >
                    <CheckCircle2 className="w-5 h-5 text-primary-400 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-semibold text-white text-sm mb-1">{feature.title}</h3>
                      <p className="text-dark-300 text-xs leading-relaxed">{feature.desc}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
