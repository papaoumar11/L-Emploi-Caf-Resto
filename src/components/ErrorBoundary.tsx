import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends Component<Props, State> {
  declare props: Readonly<Props>;

  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let readable = "Une erreur inattendue est survenue lors de l'affichage.";
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed.error && parsed.error.includes('permission')) {
        readable = "Accès refusé par les règles de sécurité. Veuillez vérifier vos droits d'accès ou vous reconnecter.";
      } else if (parsed.error) {
        readable = parsed.error;
      }
    } catch {
      if (error.message) readable = error.message;
    }
    return { hasError: true, message: readable };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-dark-50 dark:bg-dark-900 p-6">
          <div className="max-w-md w-full bg-white dark:bg-dark-800 rounded-2xl border border-dark-100 dark:border-dark-700 p-8 text-center shadow-lg">
            <div className="w-14 h-14 bg-red-50 dark:bg-red-900/20 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold text-dark-900 dark:text-white mb-2">
              Oups, quelque chose s'est bloqué
            </h1>
            <p className="text-sm text-dark-600 dark:text-dark-300 mb-6">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary-500 hover:bg-primary-600 text-white font-semibold rounded-lg transition-colors"
            >
              <RefreshCw className="w-4 h-4" /> Recharger la page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
