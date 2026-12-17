import { useCallback, useRef, useState } from "react";
import type {
  ProtocolNavigationRequest,
  ProtocolsSubTab,
} from "../components/PrescriptionsAndProtocolsView";
import type { ActiveTab } from "../types";
import { useModalAccessibility } from "./useModalAccessibility";

export interface UseAppShellModalsParams {
  initialProtocolsSubTab: ProtocolsSubTab;
  showInstallHelp: boolean;
  closeInstallHelp: () => void;
  setActiveTab: React.Dispatch<React.SetStateAction<ActiveTab>>;
}

export function useAppShellModals({
  initialProtocolsSubTab,
  showInstallHelp,
  closeInstallHelp,
  setActiveTab,
}: UseAppShellModalsParams) {
  const [isPatientModalOpen, setIsPatientModalOpen] = useState(false);
  const [isDoctorModalOpen, setIsDoctorModalOpen] = useState(false);
  const [configModalTab, setConfigModalTab] = useState<"doctor" | "contexts" | "sheet">("doctor");
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isLgpdModalOpen, setIsLgpdModalOpen] = useState(false);

  const handleOpenConfigModal = useCallback((tab: "doctor" | "contexts" | "sheet" = "doctor") => {
    setConfigModalTab(tab);
    setIsDoctorModalOpen(true);
  }, []);
  const handleOpenDoctorModal = useCallback(
    () => handleOpenConfigModal("doctor"),
    [handleOpenConfigModal],
  );
  const handleCloseDoctorModal = useCallback(() => setIsDoctorModalOpen(false), []);
  const handleOpenPatientModal = useCallback(() => setIsPatientModalOpen(true), []);
  const handleClosePatientModal = useCallback(() => setIsPatientModalOpen(false), []);
  const handleOpenBackupModal = useCallback(() => setIsBackupModalOpen(true), []);
  const handleCloseBackupModal = useCallback(() => setIsBackupModalOpen(false), []);
  const handleOpenLgpdModal = useCallback(() => setIsLgpdModalOpen(true), []);
  const handleCloseLgpdModal = useCallback(() => setIsLgpdModalOpen(false), []);
  const handleOpenCommandPalette = useCallback(() => setIsCommandPaletteOpen(true), []);
  const handleCloseCommandPalette = useCallback(() => setIsCommandPaletteOpen(false), []);

  const [protocolInitialSubTab, setProtocolInitialSubTab] =
    useState<ProtocolsSubTab>(initialProtocolsSubTab);
  const [protocolNavigationRequest, setProtocolNavigationRequest] =
    useState<ProtocolNavigationRequest | null>(null);
  const protocolNavSeqRef = useRef(0);

  const handleSelectProtocolFromPalette = useCallback(
    ({
      protocolId,
      query,
      subTab,
    }: {
      protocolId?: string;
      query?: string;
      subTab?: ProtocolsSubTab;
    }) => {
      const nextSubTab = subTab ?? "patologias";
      protocolNavSeqRef.current += 1;
      setProtocolInitialSubTab(nextSubTab);
      setProtocolNavigationRequest({
        requestId: protocolNavSeqRef.current,
        protocolId: protocolId ?? null,
        query: query ?? null,
        subTab: nextSubTab,
      });
      setActiveTab("presc_comum");
    },
    [setActiveTab],
  );

  const handleConsumeProtocolNavigation = useCallback(() => {
    setProtocolNavigationRequest(null);
  }, []);

  const installHelpModalRef = useRef<HTMLDivElement>(null);
  useModalAccessibility({
    isOpen: showInstallHelp,
    onClose: closeInstallHelp,
    containerRef: installHelpModalRef,
  });

  return {
    isPatientModalOpen,
    isDoctorModalOpen,
    configModalTab,
    isBackupModalOpen,
    isCommandPaletteOpen,
    isLgpdModalOpen,
    handleOpenConfigModal,
    handleOpenDoctorModal,
    handleCloseDoctorModal,
    handleOpenPatientModal,
    handleClosePatientModal,
    handleOpenBackupModal,
    handleCloseBackupModal,
    handleOpenLgpdModal,
    handleCloseLgpdModal,
    handleOpenCommandPalette,
    handleCloseCommandPalette,
    protocolInitialSubTab,
    setProtocolInitialSubTab,
    protocolNavigationRequest,
    handleSelectProtocolFromPalette,
    handleConsumeProtocolNavigation,
    installHelpModalRef,
  };
}
