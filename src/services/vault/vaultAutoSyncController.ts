import { VAULT_OUTBOX_CHANGED_EVENT } from "../../hooks/patientEncounterEventBus";
import { lgpdConsentService } from "../lgpdConsentService";
import { type VaultSessionStatus, vaultSessionManager } from "./vaultSessionManager";

export interface VaultAutoSyncResult {
  pushed: number;
  pulled: number;
  warnings: string[];
}

export interface VaultAutoSyncControllerOptions {
  debounceMs?: number;
  onSyncCompleted?: (result: VaultAutoSyncResult) => void | Promise<void>;
  /** Injeção opcional para testes; em produção carrega `./vaultSyncService` dinamicamente sob demanda. */
  syncRunner?: (uid: string) => Promise<VaultAutoSyncResult>;
}

const DEFAULT_AUTO_SYNC_DEBOUNCE_MS = 1200;

async function defaultDynamicSyncRunner(uid: string): Promise<VaultAutoSyncResult> {
  const { vaultSyncService } = await import("./vaultSyncService");
  return vaultSyncService.syncNow(uid);
}

/**
 * Controlador leve e sem dependência estática do Firebase para sincronização automática
 * do Cofre E2EE (ON/OFF). Só carrega `vaultSyncService` via `import()` dinâmico quando
 * `vaultE2eeSync === true && vaultAutoSync === true && status === "unlocked"` e online.
 */
export function startVaultAutoSyncController(
  options: VaultAutoSyncControllerOptions = {},
): () => void {
  const debounceMs = options.debounceMs ?? DEFAULT_AUTO_SYNC_DEBOUNCE_MS;
  const runSync = options.syncRunner ?? defaultDynamicSyncRunner;

  let timer: ReturnType<typeof setTimeout> | null = null;
  let isRunning = false;
  let pendingRerun = false;
  let stopped = false;

  const initialPrefs = lgpdConsentService.loadConsent();
  let prevAutoEnabled = Boolean(initialPrefs.vaultE2eeSync && initialPrefs.vaultAutoSync);
  let prevVaultStatus: VaultSessionStatus = vaultSessionManager.getSnapshot().status;

  const clearScheduled = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const getEligibleUid = (): string | null => {
    if (stopped) return null;
    const prefs = lgpdConsentService.loadConsent();
    if (!prefs.vaultE2eeSync || !prefs.vaultAutoSync) return null;
    const snap = vaultSessionManager.getSnapshot();
    if (snap.status !== "unlocked" || !snap.uid) return null;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return null;
    return snap.uid;
  };

  const executeSync = async () => {
    timer = null;
    const uid = getEligibleUid();
    if (!uid) return;
    if (isRunning) {
      pendingRerun = true;
      return;
    }
    isRunning = true;
    pendingRerun = false;
    try {
      const result = await runSync(uid);
      if (!stopped && options.onSyncCompleted) {
        await options.onSyncCompleted(result);
      }
    } catch {
      // Erro já registrado em vaultSessionManager.setError() pelo vaultSyncService
    } finally {
      isRunning = false;
      if (pendingRerun && !stopped && getEligibleUid()) {
        pendingRerun = false;
        scheduleSync();
      }
    }
  };

  const scheduleSync = () => {
    if (stopped) return;
    if (isRunning) {
      pendingRerun = true;
      return;
    }
    if (!getEligibleUid()) return;
    clearScheduled();
    timer = setTimeout(() => {
      void executeSync();
    }, debounceMs);
  };

  const unsubscribeVault = vaultSessionManager.subscribe((snap) => {
    const previous = prevVaultStatus;
    prevVaultStatus = snap.status;

    if (snap.status === "locked" || snap.status === "unconfigured") {
      clearScheduled();
      pendingRerun = false;
      return;
    }
    if (
      snap.status === "unlocked" &&
      (previous === "locked" || previous === "unconfigured") &&
      getEligibleUid()
    ) {
      scheduleSync();
    }
  });

  const unsubscribeLgpd = lgpdConsentService.subscribe((prefs) => {
    const nextAutoEnabled = Boolean(prefs.vaultE2eeSync && prefs.vaultAutoSync);
    const wasEnabled = prevAutoEnabled;
    prevAutoEnabled = nextAutoEnabled;

    if (!nextAutoEnabled) {
      clearScheduled();
      pendingRerun = false;
      return;
    }
    if (!wasEnabled && nextAutoEnabled && getEligibleUid()) {
      scheduleSync();
    }
  });

  const handleOutboxChanged = () => {
    scheduleSync();
  };

  const handleOnline = () => {
    scheduleSync();
  };

  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener(VAULT_OUTBOX_CHANGED_EVENT, handleOutboxChanged);
    window.addEventListener("online", handleOnline);
  }

  return () => {
    stopped = true;
    clearScheduled();
    pendingRerun = false;
    unsubscribeVault();
    unsubscribeLgpd();
    if (typeof window !== "undefined" && typeof window.removeEventListener === "function") {
      window.removeEventListener(VAULT_OUTBOX_CHANGED_EVENT, handleOutboxChanged);
      window.removeEventListener("online", handleOnline);
    }
  };
}
