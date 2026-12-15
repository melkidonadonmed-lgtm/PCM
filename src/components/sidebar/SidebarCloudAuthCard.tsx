import type React from "react";
import { useEffect, useState } from "react";
import {
  cloudAuthService,
  type DoctorUserProfile,
  formatCloudAuthErrorMessage,
  isBenignPopupAuthError,
} from "../../services/cloud/cloudAuthService";
import { cloudSyncManager, type SyncStatus } from "../../services/cloud/cloudSyncManager";
import { Icon } from "../Icon";

export interface SidebarCloudAuthCardProps {
  collapsed: boolean;
  onActionComplete?: () => void;
}

/**
 * Cartão compacto de autenticação Google e status de sincronização para a Sidebar e Drawer Mobile.
 * Garante acesso ao login em telas < 640px (onde o botão da Topbar fica oculto).
 */
export const SidebarCloudAuthCard: React.FC<SidebarCloudAuthCardProps> = ({
  collapsed,
  onActionComplete,
}) => {
  const [user, setUser] = useState<DoctorUserProfile | null>(() =>
    cloudAuthService.getCurrentUser(),
  );
  const [restoring, setRestoring] = useState<boolean>(() => cloudAuthService.isRestoringSession());
  const [loading, setLoading] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    let unsubscribeAuth: (() => void) | undefined;
    cloudAuthService
      .subscribe((profile) => {
        if (!mounted) return;
        setUser(profile);
        if (profile || !cloudAuthService.isRestoringSession()) {
          setRestoring(false);
        }
      })
      .then((unsub) => {
        if (!mounted) {
          unsub();
          return;
        }
        unsubscribeAuth = unsub;
        setRestoring(false);
      });

    const unsubscribeSync = cloudSyncManager.subscribe((status) => {
      if (!mounted) return;
      setSyncStatus(status);
    });

    return () => {
      mounted = false;
      if (unsubscribeAuth) unsubscribeAuth();
      unsubscribeSync();
    };
  }, []);

  const handleToggleAuth = async () => {
    if (loading) return;
    setLoading(true);
    setAuthError(null);
    try {
      if (user) {
        await cloudAuthService.logout();
      } else {
        await cloudAuthService.loginWithGoogle();
      }
      onActionComplete?.();
    } catch (error) {
      if (!isBenignPopupAuthError(error)) {
        console.error("Falha na autenticação Google:", error);
        setAuthError(formatCloudAuthErrorMessage(error));
      }
    } finally {
      setLoading(false);
    }
  };

  if (collapsed) {
    const busy = loading || restoring;
    return (
      <button
        id="sidebar-cloud-auth-btn"
        type="button"
        onClick={handleToggleAuth}
        disabled={busy}
        aria-busy={busy || undefined}
        aria-label={
          user
            ? "Desconectar Conta Google"
            : restoring
              ? "Reconectando Conta Google"
              : "Conectar Conta Google na nuvem"
        }
        className="w-11 h-11 min-w-[44px] min-h-[44px] mx-auto rounded-[10px] bg-[var(--sidebar-chip-bg)] hover:bg-[var(--sidebar-chip-hover)] border border-[oklch(1_0_0/0.12)] text-[var(--sidebar-text-secondary)] hover:text-[var(--sidebar-text-primary)] flex items-center justify-center transition-colors duration-150 cursor-pointer active:translate-y-px focus-visible:ring-2 focus-visible:ring-white/40 outline-none relative group"
      >
        <Icon
          name="cloud"
          size={18}
          filled={Boolean(user)}
          className={`${user ? "text-[var(--icon-on-navy-active)]" : "text-[var(--icon-on-navy)]"} ${busy ? "animate-pulse" : ""}`}
        />
        {user && (
          <span
            aria-hidden="true"
            className={`w-2 h-2 rounded-full absolute bottom-1.5 right-1.5 ${
              syncStatus === "error"
                ? "bg-[var(--status-danger)]"
                : syncStatus === "offline"
                  ? "bg-[var(--accent-amber)]"
                  : "bg-[var(--clinical)]"
            }`}
          />
        )}
        <span className="absolute left-[calc(100%+10px)] bg-[var(--sidebar-surface-elevated)] border border-white/15 text-[var(--sidebar-text-primary)] text-xs px-2.5 py-1.5 rounded-[10px] opacity-0 pointer-events-none group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 whitespace-nowrap shadow-tactile-md z-50">
          {user
            ? `Conectado: ${user.displayName?.split(" ")[0] || "Dr(a)."}`
            : restoring
              ? "Reconectando..."
              : "Conectar Google"}
        </span>
      </button>
    );
  }

  if (user) {
    return (
      <div
        id="sidebar-cloud-auth-card"
        className="w-full min-h-[44px] py-1.5 pl-2.5 pr-1 rounded-[10px] border border-[oklch(1_0_0/0.12)] bg-[var(--sidebar-chip-bg)] flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="relative shrink-0">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || "Médico"}
                className="w-6 h-6 rounded-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-6 h-6 rounded-full bg-[var(--clinical)] flex items-center justify-center text-xs text-white font-bold">
                {user.displayName ? user.displayName[0].toUpperCase() : "M"}
              </div>
            )}
          </div>
          <div className="min-w-0 leading-tight">
            <p className="text-xs font-semibold text-[var(--sidebar-text-primary)] truncate">
              {user.displayName?.split(" ")[0] || "Dr(a)."}
            </p>
            <p className="text-[11px] text-[var(--sidebar-text-muted)] truncate">
              {syncStatus === "syncing"
                ? "Sincronizando..."
                : syncStatus === "offline"
                  ? "Modo local"
                  : syncStatus === "error"
                    ? "Erro de sincronização"
                    : "Conta Google conectada"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleToggleAuth}
          disabled={loading}
          aria-label="Desconectar da nuvem"
          title="Desconectar da nuvem"
          className="touch-target w-11 h-11 min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-[var(--sidebar-text-muted)] hover:text-[var(--sidebar-text-primary)] hover:bg-[var(--sidebar-chip-hover)] cursor-pointer focus-visible:ring-2 focus-visible:ring-white/40 outline-none shrink-0"
        >
          <Icon name="close" size={14} />
        </button>
      </div>
    );
  }

  const busy = loading || restoring;

  return (
    <button
      id="sidebar-cloud-auth-btn"
      type="button"
      onClick={handleToggleAuth}
      onPointerEnter={() => cloudAuthService.preloadAuth()}
      onFocus={() => cloudAuthService.preloadAuth()}
      disabled={busy}
      aria-busy={busy || undefined}
      className="w-full min-h-[44px] py-1.5 px-2.5 rounded-[10px] border border-[oklch(1_0_0/0.12)] bg-[var(--sidebar-chip-bg)] hover:bg-[var(--sidebar-chip-hover)] active:translate-y-px transition-colors duration-150 cursor-pointer focus-visible:ring-2 focus-visible:ring-white/40 outline-none flex items-center justify-between gap-2 text-left"
    >
      <div className="flex items-center gap-2 min-w-0">
        <Icon
          name="cloud"
          size={16}
          className={`shrink-0 text-[var(--icon-on-navy)] ${busy ? "animate-pulse" : ""}`}
        />
        <div className="min-w-0 leading-tight">
          <p className="text-xs font-semibold text-[var(--sidebar-text-primary)] truncate">
            {loading ? "Conectando..." : restoring ? "Reconectando..." : "Conectar Google"}
          </p>
          <p className="text-[11px] text-[var(--sidebar-text-muted)] truncate">
            {authError || (restoring ? "Restaurando sessão..." : "Nuvem e assistente IA")}
          </p>
        </div>
      </div>
    </button>
  );
};
