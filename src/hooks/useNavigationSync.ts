import { startTransition, useCallback, useEffect, useRef } from "react";
import {
  formatHashFromRoute,
  NAV_SHORTCUT_MAP,
  type NavDocumentsSubTab,
  type NavHospitalSubViewId,
  type NavPatientsSubTab,
  type NavProtocolsSubTab,
  parseRouteFromHash,
  VALID_DIRECT_TABS,
} from "../config/navigation";
import { useAiAssistantUiActions } from "../contexts/AiAssistantUiContext";
import type { ActiveTab } from "../types";

export { parseRouteFromHash, VALID_DIRECT_TABS };

interface UseNavigationSyncOptions {
  activeTab: ActiveTab;
  documentsSubTab: NavDocumentsSubTab;
  hospitalSubView?: NavHospitalSubViewId;
  protocolsSubTab?: NavProtocolsSubTab;
  patientsSubTab?: NavPatientsSubTab;
  onSelectTab: (tab: ActiveTab, options?: { fromHistory?: boolean }) => void;
  onSelectHospitalSubView?: (subView: NavHospitalSubViewId) => void;
  onSelectProtocolsSubTab?: (subTab: NavProtocolsSubTab) => void;
  onSelectPatientsSubTab?: (subTab: NavPatientsSubTab) => void;
  onOpenCommandPalette: () => void;
  isAnyModalOpen: boolean;
}

/**
 * Lê a profundidade de navegação interna armazenada no history.state.
 */
export function getInternalNavDepth(): number {
  if (typeof window === "undefined") return 0;
  const raw = (window.history.state as { pcmNavDepth?: unknown } | null)?.pcmNavDepth;
  return typeof raw === "number" && Number.isFinite(raw) && raw >= 0 ? raw : 0;
}

export interface PendingHistoryNavigation {
  targetHash: string;
  rawHash: string;
}

export type HistorySyncAction =
  | { type: "noop"; clearPendingHistory: boolean }
  | { type: "replace"; hash: string; depth: number }
  | { type: "push"; hash: string; depth: number };

export interface ComputeHistorySyncParams {
  nextHash: string;
  currentLocationHash: string;
  hasCommittedInitialUrl: boolean;
  pendingHistory: PendingHistoryNavigation | null;
  currentDepth: number;
}

/**
 * Resolve de forma determinística se o efeito de sincronização de URL deve
 * fazer `replaceState`, `pushState` ou aguardar/consumir uma transição de `popstate`.
 */
export function computeHistorySyncAction({
  nextHash,
  currentLocationHash,
  hasCommittedInitialUrl,
  pendingHistory,
  currentDepth,
}: ComputeHistorySyncParams): HistorySyncAction {
  if (pendingHistory !== null) {
    if (nextHash === pendingHistory.targetHash) {
      return { type: "noop", clearPendingHistory: true };
    }
    if (currentLocationHash === pendingHistory.rawHash) {
      return { type: "noop", clearPendingHistory: false };
    }
  }

  if (!hasCommittedInitialUrl) {
    if (currentLocationHash !== nextHash) {
      return { type: "replace", hash: nextHash, depth: currentDepth };
    }
    return { type: "noop", clearPendingHistory: pendingHistory !== null };
  }

  if (currentLocationHash !== nextHash) {
    return { type: "push", hash: nextHash, depth: currentDepth + 1 };
  }

  return { type: "noop", clearPendingHistory: pendingHistory !== null };
}

/**
 * Converte um hash de URL (#scores, #documents/referral, #sus, etc.) em ActiveTab válido.
 */
export function parseTabFromHash(rawHash: string): ActiveTab | null {
  return parseRouteFromHash(rawHash)?.tab ?? null;
}

/**
 * Sincroniza atalhos de teclado globais (Alt+1..7 e Ctrl+K / Cmd+K)
 * e histórico real do navegador (`pushState` + `popstate` + `hashchange`).
 */
export function useNavigationSync({
  activeTab,
  documentsSubTab,
  hospitalSubView = "ward_map",
  protocolsSubTab = "patologias",
  patientsSubTab = "queue",
  onSelectTab,
  onSelectHospitalSubView,
  onSelectProtocolsSubTab,
  onSelectPatientsSubTab,
  onOpenCommandPalette,
  isAnyModalOpen,
}: UseNavigationSyncOptions) {
  const { toggleAi } = useAiAssistantUiActions();
  const onSelectTabRef = useRef(onSelectTab);
  onSelectTabRef.current = onSelectTab;
  const onSelectHospitalSubViewRef = useRef(onSelectHospitalSubView);
  onSelectHospitalSubViewRef.current = onSelectHospitalSubView;
  const onSelectProtocolsSubTabRef = useRef(onSelectProtocolsSubTab);
  onSelectProtocolsSubTabRef.current = onSelectProtocolsSubTab;
  const onSelectPatientsSubTabRef = useRef(onSelectPatientsSubTab);
  onSelectPatientsSubTabRef.current = onSelectPatientsSubTab;
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const documentsSubTabRef = useRef(documentsSubTab);
  documentsSubTabRef.current = documentsSubTab;
  const hospitalSubViewRef = useRef(hospitalSubView);
  hospitalSubViewRef.current = hospitalSubView;
  const protocolsSubTabRef = useRef(protocolsSubTab);
  protocolsSubTabRef.current = protocolsSubTab;
  const patientsSubTabRef = useRef(patientsSubTab);
  patientsSubTabRef.current = patientsSubTab;

  const didSyncInitialHashRef = useRef(false);
  const hasCommittedInitialUrlRef = useRef(false);
  const pendingHistoryRef = useRef<PendingHistoryNavigation | null>(null);

  // Escuta única de popstate/hashchange e sincronização inicial sem depender de activeTab
  useEffect(() => {
    if (typeof window === "undefined") return;

    const applyParsedRoute = (rawHash: string, fromHistory: boolean) => {
      const parsed = parseRouteFromHash(rawHash);
      if (!parsed) return;

      const resolvedDocumentsSubTab = parsed.documentsSubTab ?? documentsSubTabRef.current;
      const resolvedHospitalSubView = parsed.hospitalSubView ?? hospitalSubViewRef.current;
      const resolvedProtocolsSubTab = parsed.protocolsSubTab ?? protocolsSubTabRef.current;
      const resolvedPatientsSubTab = parsed.patientsSubTab ?? patientsSubTabRef.current;
      const resolvedActiveTab: ActiveTab = parsed.documentsSubTab ? "documents" : parsed.tab;

      const currentCanonicalHash = formatHashFromRoute({
        activeTab: activeTabRef.current,
        documentsSubTab: documentsSubTabRef.current,
        hospitalSubView: hospitalSubViewRef.current,
        protocolsSubTab: protocolsSubTabRef.current,
        patientsSubTab: patientsSubTabRef.current,
      });
      const targetCanonicalHash = formatHashFromRoute({
        activeTab: resolvedActiveTab,
        documentsSubTab: resolvedDocumentsSubTab,
        hospitalSubView: resolvedHospitalSubView,
        protocolsSubTab: resolvedProtocolsSubTab,
        patientsSubTab: resolvedPatientsSubTab,
      });

      if (fromHistory && targetCanonicalHash !== currentCanonicalHash) {
        pendingHistoryRef.current = {
          targetHash: targetCanonicalHash,
          rawHash,
        };
      }

      runTabViewTransition(() => {
        if (parsed.hospitalSubView) {
          onSelectHospitalSubViewRef.current?.(parsed.hospitalSubView);
        }
        if (parsed.protocolsSubTab) {
          onSelectProtocolsSubTabRef.current?.(parsed.protocolsSubTab);
        }
        if (parsed.patientsSubTab) {
          onSelectPatientsSubTabRef.current?.(parsed.patientsSubTab);
        }
        if (resolvedActiveTab !== activeTabRef.current || fromHistory) {
          onSelectTabRef.current(parsed.tab, { fromHistory });
        }
      });
    };

    if (!didSyncInitialHashRef.current) {
      didSyncInitialHashRef.current = true;
      applyParsedRoute(window.location.hash, false);
    }

    const handleHistoryNavigation = () => {
      applyParsedRoute(window.location.hash, true);
    };

    window.addEventListener("popstate", handleHistoryNavigation);
    window.addEventListener("hashchange", handleHistoryNavigation);
    return () => {
      window.removeEventListener("popstate", handleHistoryNavigation);
      window.removeEventListener("hashchange", handleHistoryNavigation);
    };
  }, []);

  // Sincroniza URL via pushState em navegações do usuário e consome pendingHistoryRef pós-commit
  useEffect(() => {
    if (typeof window === "undefined" || !window.history) return;

    const nextHash = formatHashFromRoute({
      activeTab,
      documentsSubTab,
      hospitalSubView,
      protocolsSubTab,
      patientsSubTab,
    });

    const action = computeHistorySyncAction({
      nextHash,
      currentLocationHash: window.location.hash,
      hasCommittedInitialUrl: hasCommittedInitialUrlRef.current,
      pendingHistory: pendingHistoryRef.current,
      currentDepth: getInternalNavDepth(),
    });

    hasCommittedInitialUrlRef.current = true;

    if (action.type === "noop") {
      if (action.clearPendingHistory) {
        pendingHistoryRef.current = null;
      }
      return;
    }

    pendingHistoryRef.current = null;

    if (action.type === "replace") {
      try {
        window.history.replaceState({ pcmNavDepth: action.depth }, "", action.hash);
      } catch {
        // Ignora em ambientes restritos / sandboxed
      }
      return;
    }

    try {
      window.history.pushState({ pcmNavDepth: action.depth }, "", action.hash);
    } catch {
      // Ignora em ambientes restritos / sandboxed
    }
  }, [activeTab, documentsSubTab, hospitalSubView, protocolsSubTab, patientsSubTab]);

  const handleGlobalKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Command Palette Global: Ctrl+K ou Cmd+K
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
        if (isAnyModalOpen) return;
        if (
          typeof document !== "undefined" &&
          document.querySelector('[role="dialog"][aria-modal="true"], [aria-modal="true"]')
        ) {
          return;
        }
        const activeEl = typeof document !== "undefined" ? document.activeElement : null;
        if (
          activeEl &&
          activeEl.id === "med-search-input" &&
          (activeEl as HTMLInputElement).value.trim().length > 0
        ) {
          return;
        }
        e.preventDefault();
        onOpenCommandPalette();
        return;
      }

      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (isAnyModalOpen) return;
      if (
        typeof document !== "undefined" &&
        document.querySelector('[role="dialog"][aria-modal="true"], [aria-modal="true"]')
      ) {
        return;
      }

      if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        toggleAi();
        return;
      }

      const targetTab = NAV_SHORTCUT_MAP[e.key];
      if (targetTab) {
        e.preventDefault();
        onSelectTab(targetTab);
      }
    },
    [isAnyModalOpen, onOpenCommandPalette, onSelectTab, toggleAi],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [handleGlobalKeyDown]);
}

/**
 * Executa transição de aba sincronizada com a animação CSS `.animate-tab-fade` do container principal,
 * sem congelar o drawer da Sidebar ou capturar snapshots assíncronos do root viewport.
 */
export function runTabViewTransition(updateFn: () => void) {
  startTransition(updateFn);
}
