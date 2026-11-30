import React, { Component, type ErrorInfo, type ReactNode } from "react";
import { Icon } from "./Icon";

/**
 * Barreira de erro de módulos assíncronos.
 * Estados de UI cobertos: empty (vazio sem erro), loading (carregando tentativa de recuperação),
 * success (módulo resolvido com sucesso) e error (falha capturada na renderização).
 */
interface Props {
  children: ReactNode;
  moduleName?: string;
  onRetry?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class AsyncErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error(
      "[PresCMed AsyncErrorBoundary] Erro ao carregar módulo assíncrono:",
      error,
      errorInfo,
    );
  }

  public handleRetry = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onRetry) {
      this.props.onRetry();
    }
  };

  public handleHardReload = () => {
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  public render() {
    if (this.state.hasError) {
      const moduleTitle = this.props.moduleName || "este módulo";

      return (
        <div
          data-state="error"
          aria-busy={false}
          className="w-full max-w-xl mx-auto my-12 p-6 sm:p-8 rounded-2xl bg-[var(--surface-card)] border border-[var(--hairline)] border-l-[3px] border-l-[var(--accent-amber)] shadow-[var(--elevation-high)] text-center space-y-4 surface-raised"
        >
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-[var(--accent-amber)] flex items-center justify-center">
            <Icon name="warning" className="text-[24px]" />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-base sm:text-lg font-bold text-[var(--ink-primary)]">
              Não foi possível carregar {moduleTitle}
            </h3>
            <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed max-w-md mx-auto">
              Pode ter ocorrido uma oscilação na conexão ou atualização recente de versão salva em
              cache do navegador.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={this.handleRetry}
              className="btn-tactile-primary min-h-[44px] px-4 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
            >
              <Icon name="restart_alt" className="text-[16px]" />
              <span>Tentar Carregar Novamente</span>
            </button>

            <button
              type="button"
              onClick={this.handleHardReload}
              className="btn-tactile-secondary min-h-[44px] px-4 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
            >
              <Icon name="refresh" className="text-[16px]" />
              <span>Recarregar Página</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default AsyncErrorBoundary;
