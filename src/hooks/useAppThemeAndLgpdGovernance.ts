import type React from "react";
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { cloudAuthService, type DoctorUserProfile } from "../services/cloud/cloudAuthService";
import { lgpdConsentService } from "../services/lgpdConsentService";
import { storageService } from "../services/storageService";
import type { DoctorProfile, LgpdConsentPreferences } from "../types";

const useIsomorphicLayoutEffect = typeof document !== "undefined" ? useLayoutEffect : useEffect;

export function useAppThemeAndSidebarViewport(onIdlePreload?: () => void) {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = storageService.loadRawString("prescmed_theme");
    return saved !== null ? saved === "dark" : false;
  });

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth >= 1024;
    }
    return false;
  });

  useIsomorphicLayoutEffect(() => {
    storageService.saveRawString("prescmed_theme", darkMode ? "dark" : "light");
    if (typeof document === "undefined" || typeof window === "undefined") return;
    const root = document.documentElement;
    root.classList.add("theme-switching");
    root.setAttribute("data-theme", "satin");
    root.setAttribute("data-mode", darkMode ? "dark" : "light");
    if (darkMode) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    void root.offsetHeight;
    const rafId = window.requestAnimationFrame(() => {
      root.classList.remove("theme-switching");
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      root.classList.remove("theme-switching");
    };
  }, [darkMode]);

  useEffect(() => {
    const DESKTOP_BREAKPOINT = 1024;
    let wasDesktop = window.innerWidth >= DESKTOP_BREAKPOINT;

    const handleBreakpointChange = () => {
      const isDesktop = window.innerWidth >= DESKTOP_BREAKPOINT;
      if (isDesktop !== wasDesktop) {
        wasDesktop = isDesktop;
        setSidebarOpen(isDesktop);
      }
    };

    handleBreakpointChange();
    window.addEventListener("resize", handleBreakpointChange);
    return () => window.removeEventListener("resize", handleBreakpointChange);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isMobile = window.innerWidth < 1024;
    if (isMobile && sidebarOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
    return undefined;
  }, [sidebarOpen]);

  useEffect(() => {
    if (!onIdlePreload || typeof window === "undefined") return;
    const idleWin = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    if (typeof idleWin.requestIdleCallback === "function") {
      idleWin.requestIdleCallback(onIdlePreload, { timeout: 2500 });
    } else {
      setTimeout(onIdlePreload, 1200);
    }
  }, [onIdlePreload]);

  return {
    darkMode,
    setDarkMode,
    sidebarOpen,
    setSidebarOpen,
  };
}

export interface UseAppLgpdAndCloudGovernanceParams {
  startNewConsultation?: () => void;
  onResetTransientUi?: () => void;
  resetDoctorSilently?: () => void;
  setDoctor?: React.Dispatch<React.SetStateAction<DoctorProfile>>;
  clearContextsState?: () => void;
  loadContexts: () => Promise<void>;
  reloadHospitalBedsFromStorage: () => Promise<void>;
  onShowToast: (msg: string) => void;
}

export function useAppLgpdAndCloudGovernance({
  onResetTransientUi,
  resetDoctorSilently,
  setDoctor,
  clearContextsState,
  loadContexts,
  reloadHospitalBedsFromStorage,
  onShowToast,
}: UseAppLgpdAndCloudGovernanceParams) {
  const [lgpdConsent, setLgpdConsent] = useState<LgpdConsentPreferences>(() =>
    lgpdConsentService.loadConsent(),
  );
  const [cloudUser, setCloudUser] = useState<DoctorUserProfile | null>(() =>
    cloudAuthService.getCurrentUser(),
  );

  useEffect(() => {
    let disposed = false;
    const unsubscribeLgpd = lgpdConsentService.subscribe((nextPrefs) => {
      setLgpdConsent(nextPrefs);
    });
    let unsubscribeAuth: (() => void) | undefined;
    cloudAuthService
      .subscribe((userProfile) => {
        if (!disposed) {
          setCloudUser(userProfile);
        }
      })
      .then((unsub) => {
        if (disposed) {
          unsub();
        } else {
          unsubscribeAuth = unsub;
        }
      })
      .catch(() => {});

    const handleDbVersionChange = () => {
      onShowToast("Banco local atualizado em outra aba. Recarregue a página para continuar.");
    };
    window.addEventListener("prescmed:db-versionchange", handleDbVersionChange);

    return () => {
      disposed = true;
      unsubscribeLgpd();
      unsubscribeAuth?.();
      window.removeEventListener("prescmed:db-versionchange", handleDbVersionChange);
    };
  }, [onShowToast]);

  const handleAcceptEssentialCookies = useCallback(() => {
    const updated = lgpdConsentService.acceptEssentialOnly();
    setLgpdConsent(updated);
    if (cloudUser) {
      cloudAuthService.logout().catch(() => {});
    }
    onShowToast("Modo 100% Local ativado: apenas armazenamento essencial offline permitido.");
  }, [cloudUser, onShowToast]);

  const handleAcceptAllCookies = useCallback(() => {
    const updated = lgpdConsentService.acceptAllCookies();
    setLgpdConsent(updated);
    onShowToast("Preferências LGPD salvas: armazenamento local e nuvem opcional habilitados.");
  }, [onShowToast]);

  const handleSaveLgpdPreferences = useCallback(
    (prefs: {
      cloudAuthCookies: boolean;
      aiCloudProcessing?: boolean;
      vaultE2eeSync?: boolean;
      vaultAutoSync?: boolean;
      keepLocalPhiOnTrustedDevice?: boolean;
      sharedComputerMode: boolean;
      dismissedNoLoginNotice?: boolean;
    }) => {
      const updated = lgpdConsentService.saveConsent(prefs, { markConsentedNow: true });
      setLgpdConsent(updated);
      if (!prefs.cloudAuthCookies && cloudUser) {
        cloudAuthService.logout().catch(() => {});
      }
      onShowToast("Configurações de segurança e cookies LGPD atualizadas.");
    },
    [cloudUser, onShowToast],
  );

  const handleClearActiveConsultationOnly = useCallback(async () => {
    await lgpdConsentService.clearActiveConsultationOnly();
    onResetTransientUi?.();
    onShowToast("Consulta ativa limpa na tela. Diretório, histórico e leitos locais preservados.");
  }, [onResetTransientUi, onShowToast]);

  const handleSanitizeShiftData = useCallback(async () => {
    // CLINICAL_DATA_CLEARED_EVENT já limpa usePrescriptionSession (com suppressClinicalPersistRef=true),
    // usePatientEncounterSession, useHospitalWardSession e SusDocumentsFiller sem regravar localStorage.
    await lgpdConsentService.sanitizeSharedShiftClinicalData();
    onResetTransientUi?.();
    await reloadHospitalBedsFromStorage();
    onShowToast("Plantão encerrado: histórico local, fila e leitos removidos deste navegador.");
  }, [onResetTransientUi, reloadHospitalBedsFromStorage, onShowToast]);

  const handleEraseAllLocalData = useCallback(async () => {
    if (cloudUser) await cloudAuthService.logout({ clearLocalSession: true });
    await lgpdConsentService.eraseAllLocalData();
    onResetTransientUi?.();
    if (resetDoctorSilently) {
      resetDoctorSilently();
    } else if (setDoctor) {
      setDoctor({
        name: "",
        crm: "",
        crmState: "SP",
        specialty: "",
        clinicName: "",
        address: "",
        cityState: "",
        phone: "",
        email: "",
        showSignature: true,
      });
    }
    if (clearContextsState) {
      clearContextsState();
    } else {
      await loadContexts();
    }
    await reloadHospitalBedsFromStorage();
    onShowToast("Base local eliminada com sucesso conforme Art. 18, VI da LGPD.");
  }, [
    cloudUser,
    onResetTransientUi,
    resetDoctorSilently,
    setDoctor,
    clearContextsState,
    loadContexts,
    reloadHospitalBedsFromStorage,
    onShowToast,
  ]);

  const handleDismissNoLoginNotice = useCallback(() => {
    const updated = lgpdConsentService.setNoLoginNoticeDismissed(true);
    setLgpdConsent(updated);
  }, []);

  return {
    lgpdConsent,
    cloudUser,
    handleAcceptEssentialCookies,
    handleAcceptAllCookies,
    handleSaveLgpdPreferences,
    handleClearActiveConsultationOnly,
    handleSanitizeShiftData,
    handleEraseAllLocalData,
    handleDismissNoLoginNotice,
  };
}
