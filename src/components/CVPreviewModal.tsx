import { motion, AnimatePresence } from 'framer-motion';
import { X, Download, FileText } from 'lucide-react';
import { CandidateProfileRecord } from '../services/firestoreService';

interface CVPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidate: CandidateProfileRecord | null;
}

export default function CVPreviewModal({ isOpen, onClose, candidate }: CVPreviewModalProps) {
  if (!isOpen || !candidate) return null;

  const handleDownloadTxt = () => {
    const content = [
      `CV - ${candidate.displayName}`,
      `Poste : ${candidate.jobTitle || 'Non précisé'}`,
      `Localisation : ${candidate.city}, ${candidate.country}`,
      `Expérience : ${candidate.experienceYears ?? 0} ans`,
      '',
      'À propos :',
      candidate.bio || 'Non renseigné',
      '',
      `Compétences : ${(candidate.skills || []).join(', ') || 'Aucune'}`,
      '',
      candidate.cvSummary ? `Détails du CV :\n${candidate.cvSummary}` : '',
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${candidate.displayName.replace(/\s+/g, '_')}_CV.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-white dark:bg-dark-900 rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col relative z-10 overflow-hidden"
        >
          <div className="flex items-center justify-between p-4 border-b border-dark-100 dark:border-dark-800 bg-dark-50 dark:bg-dark-900">
            <h3 className="font-bold text-dark-900 dark:text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary-500" />
              CV — {candidate.displayName}
            </h3>
            <div className="flex items-center gap-2">
              <button
                onClick={handleDownloadTxt}
                className="flex items-center gap-2 px-3 py-1.5 text-sm font-semibold bg-dark-900 text-white hover:bg-dark-800 dark:bg-white dark:text-dark-900 rounded-md transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" /> Télécharger
              </button>
              <button
                onClick={onClose}
                className="p-1.5 text-dark-400 hover:text-dark-900 dark:hover:text-white transition-colors rounded-md"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto bg-dark-100 dark:bg-dark-950 p-4 md:p-8 flex justify-center">
            <div className="bg-white w-full max-w-[210mm] shadow-lg rounded-sm p-8 md:p-10 text-dark-900">
              <div className="border-b-2 border-dark-900 pb-5 mb-6">
                <h1 className="text-2xl font-bold uppercase tracking-wider">{candidate.displayName}</h1>
                <h2 className="text-lg text-primary-600 font-semibold mt-1">
                  {candidate.jobTitle || 'Professionnel Hôtellerie & Restauration'}
                </h2>
                <div className="flex gap-4 mt-3 text-sm text-dark-600 flex-wrap">
                  <span>{candidate.city}, {candidate.country}</span>
                  <span>• {candidate.experienceYears ?? 0} ans d'expérience</span>
                  {candidate.cvFileName && <span>• Fichier joint : {candidate.cvFileName}</span>}
                </div>
              </div>

              <div className="space-y-6">
                <section>
                  <h3 className="text-sm font-bold uppercase tracking-wider mb-2 border-b border-dark-200 pb-1">
                    Présentation
                  </h3>
                  <p className="text-sm leading-relaxed whitespace-pre-line">
                    {candidate.bio || 'Aucune présentation renseignée pour le moment.'}
                  </p>
                </section>

                <section>
                  <h3 className="text-sm font-bold uppercase tracking-wider mb-2 border-b border-dark-200 pb-1">
                    Compétences clés
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {(candidate.skills || []).length > 0 ? (
                      candidate.skills.map((skill) => (
                        <span
                          key={skill}
                          className="px-2.5 py-1 bg-dark-100 text-dark-800 text-xs font-semibold rounded"
                        >
                          {skill}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-dark-500">Aucune compétence renseignée.</span>
                    )}
                  </div>
                </section>

                {candidate.cvSummary && (
                  <section>
                    <h3 className="text-sm font-bold uppercase tracking-wider mb-2 border-b border-dark-200 pb-1">
                      Parcours & Contenu du CV
                    </h3>
                    <p className="text-sm leading-relaxed whitespace-pre-line">{candidate.cvSummary}</p>
                  </section>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
