import type React from "react";
import { useEffect, useRef, useState } from "react";
import {
  type VaultPublicSnapshot,
  type VaultSessionStatus,
  vaultSessionManager,
} from "../../services/vault/vaultSessionManager";
import { Icon } from "../Icon";

export interface VaultSyncStatusPillProps {
  onClick?: () => void;
}

const SYNCED_TOAST_MS = 1800;

/**
 * Indicador flutuante discreto no canto inferior esquerdo (Mineral Matte, `.no-print`)
 * sem dependência de Firebase/crypto no boot. Exibe setas circulares girando durante
 * a sincronização E2EE, confirmação breve ao concluir ou alerta clicável em caso de erro.
 */
export const VaultSyncStatusPill: React.FC<VaultSyncStatusPillProps> = ({ onClick }) => {
  const [snap, setSnap] = useState<VaultPublicSnapshot>(() => vaultSessionManager.getSnapshot());
  const [recentlySynced, setRecentlySynced] = useState(false);
  const prevStatusRef = useRef<VaultSessionStatus>(snap.status);

  useEffect(() => {
    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    const unsub = vaultSessionManager.subscribe((next) => {
      const prev = prevStatusRef.current;
      prevStatusRef.current = next.status;
      setSnap(next);

      if (next.status === "syncing") {
        if (hideTimer !== null) {
          clearTimeout(hideTimer);
          hideTimer = null;
        }
        setRecentlySynced(false);
      } else if (prev === "syncing" && next.status === "unlocked") {
        setRecentlySynced(true);
        if (hideTimer !== null) clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
          setRecentlySynced(false);
          hideTimer = null;
        }, SYNCED_TOAST_MS);
      } else if (next.status !== "unlocked") {
        setRecentlySynced(false);
      }
    });

    return () => {
      unsub();
      if (hideTimer !== null) clearTimeout(hideTimer);
    };
  }, []);

  const isSyncing = snap.status === "syncing";
  const isError = snap.status === "error";

  if (!isSyncing && !isError && !recentlySynced) {
    return null;
  }

  const label = isSyncing
    ? "Sincronizando cofre..."
    : isError
      ? "Erro na sincronização"
      : "Cofre sincronizado";

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-3 lg:bottom-4 lg:left-4 z-[900] no-print"
    >
      <button
        type="button"
        onClick={onClick}
        aria-label={`${label}. Abrir painel do Cofre E2EE`}
        title={isError && snap.lastError ? snap.lastError : label}
        className={`min-h-[44px] px-3.5 py-2 rounded-full tactile-modal border bg-[var(--surface-card-lit)] text-[var(--ink-primary)] shadow-tactile-md text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors hover:bg-[var(--surface-hover)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
          isError ? "border-[var(--status-danger)]" : "border-[var(--border-medium)]"
        }`}
      >
        {isSyncing ? (
          <Icon
            name="sync"
            size={16}
            className="animate-spin motion-reduce:animate-none text-[var(--ink-clinical)]"
          />
        ) : isError ? (
          <Icon name="warning" size={16} className="text-[var(--status-danger)]" />
        ) : (
          <Icon name="check_circle" size={16} className="text-[var(--ink-clinical)]" />
        )}
        <span>{label}</span>
      </button>
    </div>
  );
};

export default VaultSyncStatusPill;
