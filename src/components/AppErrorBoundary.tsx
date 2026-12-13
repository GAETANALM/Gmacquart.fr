import React from 'react';
import { isDynamicImportError } from '../utils/lazyWithRetry';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
  resetKey?: string | number;
  title?: string;
  description?: string;
  onResetHome?: () => void;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  isChunkError: boolean;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, isChunkError: false };
  }

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    return {
      hasError: true,
      isChunkError: isDynamicImportError(error),
    };
  }

  componentDidUpdate(prevProps: AppErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, isChunkError: false });
    }
  }

  componentDidCatch(error: unknown): void {
    if (import.meta.env.DEV) {
      console.error('Section render error:', error);
    }
  }

  private handleRetry = (): void => {
    if (this.state.isChunkError && typeof window !== 'undefined') {
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, isChunkError: false });
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const {
      title = 'Cette section a rencontré un souci d’affichage',
      description = 'Vous pouvez relancer ce module ou revenir à l’accueil du site sans perdre vos données.',
      onResetHome,
    } = this.props;

    return (
      <section
        role="alert"
        className="max-w-2xl mx-auto my-8 rounded-3xl atelier-card border border-[#B47846]/35 bg-[#FCFDFC] p-6 sm:p-8 text-center space-y-4"
      >
        <p className="font-mono text-xs font-semibold text-[#8A562C]">
          Atelier · Récupération d’affichage
        </p>
        <h2 className="font-display text-2xl font-semibold text-[#11241E]">{title}</h2>
        <p className="text-sm text-[#2F4E42] leading-relaxed">
          {this.state.isChunkError
            ? 'Le module vient d’être mis à jour sur le serveur. Cliquez sur Réessayer pour recharger la dernière version.'
            : description}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={this.handleRetry}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339] transition-colors"
          >
            Réessayer
          </button>
          {onResetHome && (
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, isChunkError: false });
                onResetHome();
              }}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E7F4FB] border border-[#0284C7]/30 text-[#0369A1] text-xs font-semibold hover:bg-[#D5ECF9] transition-colors"
            >
              Revenir à l’accueil
            </button>
          )}
        </div>
      </section>
    );
  }
}
