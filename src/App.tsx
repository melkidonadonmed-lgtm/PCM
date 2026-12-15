import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { DocumentsSubTab } from './components/ClinicalDocumentsHub';
import { Header } from './components/Header';
import {
  AppGlobalModalsAndOverlays,
  AppModuleWorkspaceSection,
  buildOncologyScreeningExamItem,
  loadDocumentEditor,
  loadHospitalWardModule,
  loadScoreboardModule,
  useAppLgpdAndCloudGovernance,
  useAppThemeAndSidebarViewport,
} from './components/layout/AppWorkspaceAndModals';
import { MobileBottomNav } from './components/MobileBottomNav';
import type { ProtocolNavigationRequest, ProtocolsSubTab } from './components/PrescriptionsAndProtocolsView';
import { PuxarParaAtualizar } from './components/PuxarParaAtualizar';
import { Sidebar } from './components/Sidebar';
import { normalizeNavigationTarget } from './config/navigation';
import { NuwaDockedWorkspaceContainer } from './contexts/AiAssistantUiContext';
import { ClinicalSessionProvider, useClinicalSessionBridge } from './contexts/ClinicalSessionContext';
import {
  type NavPatientsSubTab,
  PatientsWorkspaceProvider,
} from './contexts/PatientsWorkspaceContext';
import type { UnifiedMedication } from './data/medicationDatabase';
import { PATIENT_CONTEXT_SWITCH_EVENT } from './hooks/patientEncounterEventBus';
import { useAppPatientsWorkspace } from './hooks/useAppPatientsWorkspace';
import { useHospitalWardSession } from './hooks/useHospitalWardSession';
import { useModalAccessibility } from './hooks/useModalAccessibility';
import { parseRouteFromHash, runTabViewTransition, useNavigationSync } from './hooks/useNavigationSync';
import { usePrescriptionSession } from './hooks/usePrescriptionSession';
import { usePwaInstall } from './hooks/usePwaInstall';
import { useWorkContext } from './hooks/useWorkContext';
import { db } from './services/db';
import type { ActiveTab, PrescriptionItem, SusDocumentId } from './types';
import type { TipoDocumento } from './utils/documentoClinico';

const preloadDocumentEditorSilently = () => {
  loadDocumentEditor().catch(() => {});
  loadScoreboardModule().catch(() => {});
  loadHospitalWardModule().catch(() => {});
};

export default function App() {
  const { darkMode, setDarkMode, sidebarOpen, setSidebarOpen } =
    useAppThemeAndSidebarViewport(preloadDocumentEditorSilently);

  // Navegação entre abas (inicializada pelo hash para evitar montagem descartável de módulos)
  const initialRoute = typeof window !== 'undefined' ? parseRouteFromHash(window.location.hash) : null;
  const initialHashTab = initialRoute?.tab ?? null;
  const isInitialSubDoc = initialHashTab === 'certificate' || initialHashTab === 'referral' || initialHashTab === 'exams' || initialHashTab === 'sus';
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => (isInitialSubDoc ? 'documents' : (initialHashTab ?? 'prescription')));
  const [documentsSubTab, setDocumentsSubTab] = useState<DocumentsSubTab>(() => (isInitialSubDoc ? initialHashTab : 'certificate'));
  const [patientsSubTab, setPatientsSubTab] = useState<NavPatientsSubTab>(() => initialRoute?.patientsSubTab ?? 'queue');
  const [lastClinicalDocSubTab, setLastClinicalDocSubTab] = useState<'certificate' | 'referral' | 'exams'>('certificate');
  const [initialSusDocId, setInitialSusDocId] = useState<SusDocumentId | null>(null);
  const [susCatalogResetTrigger, setSusCatalogResetTrigger] = useState<number>(0);
  const [returnNavigationTab, setReturnNavigationTab] = useState<ActiveTab>('prescription');
  const [printDocType, setPrintDocType] = useState<TipoDocumento>('prescription');

  const handleNavigateToPrint = (type?: TipoDocumento) => {
    if (type) {
      setPrintDocType(type);
    }
    if (activeTab !== 'print_preview' && activeTab !== 'editor') {
      setReturnNavigationTab(activeTab);
    }
    setActiveTab('print_preview');
  };

  // Modais
  const [isPatientModalOpen, setIsPatientModalOpen] = useState(false);
  const [isDoctorModalOpen, setIsDoctorModalOpen] = useState(false);
  const [configModalTab, setConfigModalTab] = useState<'doctor' | 'contexts' | 'sheet'>('doctor');
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isLgpdModalOpen, setIsLgpdModalOpen] = useState(false);

  // Hook desacoplado de sessão clínica e persistência
  const {
    doctor, setDoctor, patient, setPatient, prescriptionItems, setPrescriptionItems,
    selectedExams, setSelectedExams, examIndication, setExamIndication,
    certificate, setCertificate, referral, setReferral, startNewConsultation, hydrateConsultationState,
  } = usePrescriptionSession();

  const { contexts: workContexts, activeContext, switchContext, saveContext, createContext, deleteContext, loadContexts } = useWorkContext();

  // Capacidade de instalação do PWA
  const { isInstallable, installApp, showInstallHelp, closeInstallHelp } = usePwaInstall();

  // Callbacks estáveis para modais
  const handleOpenConfigModal = React.useCallback((tab: 'doctor' | 'contexts' | 'sheet' = 'doctor') => {
    setConfigModalTab(tab);
    setIsDoctorModalOpen(true);
  }, []);
  const handleOpenDoctorModal = React.useCallback(() => handleOpenConfigModal('doctor'), [handleOpenConfigModal]);
  const handleCloseDoctorModal = React.useCallback(() => setIsDoctorModalOpen(false), []);
  const handleOpenPatientModal = React.useCallback(() => setIsPatientModalOpen(true), []);
  const handleClosePatientModal = React.useCallback(() => setIsPatientModalOpen(false), []);
  const handleOpenBackupModal = React.useCallback(() => setIsBackupModalOpen(true), []);
  const handleCloseBackupModal = React.useCallback(() => setIsBackupModalOpen(false), []);
  const handleOpenLgpdModal = React.useCallback(() => setIsLgpdModalOpen(true), []);
  const handleCloseLgpdModal = React.useCallback(() => setIsLgpdModalOpen(false), []);

  const [editorInitialSyncTrigger, setEditorInitialSyncTrigger] = useState(0);
  const [editorCustomDoc, setEditorCustomDoc] = useState<{ html: string; title: string; type?: 'prescription' | 'referral' | 'certificate' | 'sus' | 'custom' } | null>(null);
  const [selectedScoreboardId, setSelectedScoreboardId] = useState<string | null>(null);

  // Toast de notificação e limpeza coordenada de estado transiente da ponte IA
  const [kitToastState, setKitToastState] = useState<{ message: string; undoable: boolean } | null>(null);
  const clearBridgeStateRef = useRef<() => void>(() => {});
  const startNewSafeRef = useRef<(() => Promise<void>) | undefined>(undefined);
  const showAppToast = useCallback((message: string, opts?: { undoable?: boolean }) => {
    setKitToastState({ message, undoable: Boolean(opts?.undoable) });
  }, []);
  const handleStartNewConsultation = useCallback(() => {
    clearBridgeStateRef.current();
    setEditorCustomDoc(null);
    if (startNewSafeRef.current) {
      void startNewSafeRef.current();
      return;
    }
    startNewConsultation();
  }, [startNewConsultation]);
  const { workspace: patientsWorkspace, handleApplyClonedConsultation } = useAppPatientsWorkspace({
    doctor, patient, setPatient, activeContext, workContexts, onSwitchContext: switchContext,
    prescriptionItems, selectedExams, examIndication, certificate, referral, hydrateConsultationState,
    onShowToast: showAppToast, setActiveTab,
  });
  startNewSafeRef.current = patientsWorkspace.startNewConsultationSafely;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onPatientSwitch = () => setEditorCustomDoc(null);
    window.addEventListener(PATIENT_CONTEXT_SWITCH_EVENT, onPatientSwitch);
    return () => window.removeEventListener(PATIENT_CONTEXT_SWITCH_EVENT, onPatientSwitch);
  }, []);

  const {
    hospitalBeds,
    activeHospitalBedId,
    setActiveHospitalBedId,
    hospitalSubView,
    setHospitalSubView,
    hospitalDashboardMetricSource,
    hospitalDashboardScoreAcronym,
    hospitalClinicScopeProps,
    reloadHospitalBedsFromStorage,
    handleUpdateHospitalBed,
    handleCreateHospitalBed,
    handleDeleteHospitalBed,
    handleRecordScoreToHospitalBed,
    handleNavigateToHospitalDashboardFromScore,
    handleOpenScoreboardForBed,
  } = useHospitalWardSession({
    setActiveTab,
    setSelectedScoreboardId,
    onShowToast: showAppToast,
    initialSubView: initialRoute?.hospitalSubView,
    activeClinicId: activeContext?.id,
  });

  const {
    lgpdConsent, cloudUser, handleAcceptEssentialCookies, handleAcceptAllCookies,
    handleSaveLgpdPreferences, handleClearActiveConsultationOnly, handleSanitizeShiftData, handleEraseAllLocalData, handleDismissNoLoginNotice,
  } = useAppLgpdAndCloudGovernance({
    startNewConsultation: handleStartNewConsultation, setDoctor, loadContexts, reloadHospitalBedsFromStorage, onShowToast: showAppToast,
  });

  const handleBackupRestored = React.useCallback(async () => {
    await loadContexts();
    await reloadHospitalBedsFromStorage();
    await patientsWorkspace.reloadPatientsAndQueue();
  }, [loadContexts, patientsWorkspace, reloadHospitalBedsFromStorage]);

  const handleUpdatePatientWeight = (newWeight: number) => setPatient((prev) => ({ ...prev, weightKg: newWeight }));
  const handleToggleWeightCalc = (enabled: boolean) => setPatient((prev) => ({ ...prev, weightCalcEnabled: enabled }));
  const handleAddPrescriptionItem = (newItem: PrescriptionItem) => setPrescriptionItems((prev) => [...prev, newItem]);
  const handleClearPrescription = () => {
    setPrescriptionItems([]);
    if (typeof indexedDB !== 'undefined') db.savedDocuments.delete('draft-current').catch(() => {});
  };
  const handleClearPatient = () => handleStartNewConsultation();
  const handleResetAll = () => { handleStartNewConsultation(); setActiveTab('prescription'); };
  const handleSelectScoreFromPalette = React.useCallback((calculatorId: string) => { setSelectedScoreboardId(calculatorId); setActiveTab('scores'); }, []);

  const handleAddExamFromScoreboard = React.useCallback((examId: string) => {
    const nextExam = buildOncologyScreeningExamItem(examId);
    if (!nextExam) return;
    setSelectedExams(prev => {
      if (prev.some(ex => ex.id === nextExam.id)) return prev;
      return [...prev, nextExam];
    });
    showAppToast('Exame de rastreio adicionado à Solicitação de Exames.');
  }, [setSelectedExams, showAppToast]);

  const handleDocumentsSubTabChange = React.useCallback((subTab: DocumentsSubTab) => {
    setDocumentsSubTab(subTab);
    if (subTab !== 'sus') {
      setLastClinicalDocSubTab(subTab);
      setInitialSusDocId(null);
    }
  }, []);

  const handleSelectSusDocFromPalette = React.useCallback((docId: SusDocumentId) => {
    runTabViewTransition(() => {
      setInitialSusDocId(docId);
      setDocumentsSubTab('sus');
      setActiveTab('documents');
    });
  }, []);

  const handleSelectTab = React.useCallback((tab: ActiveTab, options?: { fromHistory?: boolean }) => {
    if (tab !== 'print_preview') patientsWorkspace.clearHistoricalPreview?.();
    runTabViewTransition(() => {
      if (tab === 'editor') {
        if (!options?.fromHistory) { setEditorCustomDoc(null); setEditorInitialSyncTrigger(prev => prev + 1); }
        if (activeTab !== 'editor' && activeTab !== 'print_preview') setReturnNavigationTab(activeTab);
        setActiveTab('editor');
        return;
      }
      const normalized = normalizeNavigationTarget(tab);
      if (normalized.documentsSubTab === 'sus') {
        const isAlreadyOnSus = activeTab === 'sus' || (activeTab === 'documents' && documentsSubTab === 'sus');
        setInitialSusDocId(null);
        if (isAlreadyOnSus && !options?.fromHistory) setSusCatalogResetTrigger(prev => prev + 1);
        setDocumentsSubTab('sus'); setActiveTab('documents');
        return;
      }
      if (normalized.documentsSubTab) {
        setInitialSusDocId(null); setLastClinicalDocSubTab(normalized.documentsSubTab);
        setDocumentsSubTab(normalized.documentsSubTab); setActiveTab('documents');
        return;
      }
      if (normalized.activeTab === 'documents') {
        setInitialSusDocId(null);
        if (!options?.fromHistory) setDocumentsSubTab(prev => (prev === 'sus' ? lastClinicalDocSubTab : prev));
      }
      setActiveTab(normalized.activeTab);
    });
  }, [activeTab, documentsSubTab, lastClinicalDocSubTab, patientsWorkspace]);

  const handleNavigateToEditor = React.useCallback(() => handleSelectTab('editor'), [handleSelectTab]);
  const handleNavigateToCertificate = React.useCallback(() => handleSelectTab('certificate'), [handleSelectTab]);
  const handleNavigateToReferral = React.useCallback(() => handleSelectTab('referral'), [handleSelectTab]);
  const handleNavigateToExams = React.useCallback(() => handleSelectTab('exams'), [handleSelectTab]);
  const handleNavigateToSus = React.useCallback(() => handleSelectTab('sus'), [handleSelectTab]);
  const handleOpenCommandPalette = React.useCallback(() => setIsCommandPaletteOpen(true), []);
  const handleCloseCommandPalette = React.useCallback(() => setIsCommandPaletteOpen(false), []);

  const handleNavigateToEditorWithHtml = (html: string, title: string, type: 'prescription' | 'referral' | 'certificate' | 'sus' | 'custom' = 'custom') => {
    if (activeTab !== 'editor' && activeTab !== 'print_preview') {
      setReturnNavigationTab(activeTab);
    }
    setEditorCustomDoc({ html, title, type });
    setActiveTab('editor');
  };

  // Rolagem para o topo ao trocar de módulo respeitando preferência vestibular
  useEffect(() => {
    if (activeTab && typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      const reducedMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  }, [activeTab]);

  const [medicamentoPendente, setMedicamentoPendente] = useState<UnifiedMedication | null>(null);
  const [protocolInitialSubTab, setProtocolInitialSubTab] = useState<ProtocolsSubTab>(
    () => initialRoute?.protocolsSubTab ?? 'patologias',
  );
  const [protocolNavigationRequest, setProtocolNavigationRequest] = useState<ProtocolNavigationRequest | null>(null);
  const protocolNavSeqRef = useRef(0);
  const handleSelectProtocolFromPalette = useCallback(
    ({ protocolId, query, subTab }: { protocolId?: string; query?: string; subTab?: ProtocolsSubTab }) => {
      const nextSubTab = subTab ?? 'patologias';
      protocolNavSeqRef.current += 1;
      setProtocolInitialSubTab(nextSubTab);
      setProtocolNavigationRequest({
        requestId: protocolNavSeqRef.current,
        protocolId: protocolId ?? null,
        query: query ?? null,
        subTab: nextSubTab,
      });
      setActiveTab('presc_comum');
    },
    [],
  );
  const handleConsumeProtocolNavigation = useCallback(() => {
    setProtocolNavigationRequest(null);
  }, []);

  const isAnyAppModalOpen =
    isPatientModalOpen || isDoctorModalOpen || isBackupModalOpen || isLgpdModalOpen ||
    isCommandPaletteOpen || showInstallHelp || patientsWorkspace.vaultModalOpen ||
    Boolean(patientsWorkspace.pendingClinicSwitchPrompt);

  // Sincronização de navegação, hash e atalhos rápidos (Alt+1..8 e Ctrl+K)
  useNavigationSync({
    activeTab, documentsSubTab, hospitalSubView, protocolsSubTab: protocolInitialSubTab, patientsSubTab,
    onSelectTab: handleSelectTab, onSelectHospitalSubView: setHospitalSubView,
    onSelectProtocolsSubTab: setProtocolInitialSubTab, onSelectPatientsSubTab: setPatientsSubTab,
    onOpenCommandPalette: handleOpenCommandPalette, isAnyModalOpen: isAnyAppModalOpen,
  });

  const installHelpModalRef = useRef<HTMLDivElement>(null);

  useModalAccessibility({
    isOpen: showInstallHelp,
    onClose: closeInstallHelp,
    containerRef: installHelpModalRef,
  });

  const documentsBadgeCount = selectedExams.length;

  const handleGoHome = () => {
    patientsWorkspace.clearHistoricalPreview?.();
    setActiveTab('prescription');
    if (typeof window !== 'undefined') {
      const reducedMotion =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
      if (window.innerWidth < 1024) {
        setSidebarOpen(false);
      }
    }
  };

  const handleAddPrescriptionItems = (items: PrescriptionItem[], sourceLabel: string) => {
    if (items.length === 0) return;
    setPrescriptionItems(prev => [...prev, ...items]);
    showAppToast(
      `${items.length} ${items.length === 1 ? 'item' : 'itens'} de ${sourceLabel} ${
        items.length === 1 ? 'adicionado' : 'adicionados'
      } à receita.`,
    );
  };

  const handleUsarMedicamento = (med: UnifiedMedication) => {
    setMedicamentoPendente(med);
    setActiveTab('prescription');
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  };

  const clinicalBridge = useClinicalSessionBridge({
    activeTab, documentsSubTab, doctor, patient, activeContext, prescriptionItems, selectedExams, examIndication, certificate, referral, lgpdConsent, cloudUser,
    hospitalBeds, activeHospitalBedId, updateHospitalBed: handleUpdateHospitalBed,
    selectSusDoc: handleSelectSusDocFromPalette, openScoreCalculator: handleSelectScoreFromPalette,
    setPatient, setPrescriptionItems, addPrescriptionItems: handleAddPrescriptionItems, setSelectedExams, setExamIndication, setCertificate, setReferral,
    selectTab: handleSelectTab, navigateToPrint: handleNavigateToPrint, navigateToEditor: handleNavigateToEditor,
    navigateToEditorWithHtml: handleNavigateToEditorWithHtml, openLgpdModal: handleOpenLgpdModal, showToast: showAppToast, startNewConsultation: handleStartNewConsultation,
  });
  clearBridgeStateRef.current = clinicalBridge.clearTransientState;

  useEffect(() => {
    if (!kitToastState) return;
    const timer = setTimeout(() => setKitToastState(null), kitToastState.undoable ? 10_000 : 2500);
    return () => clearTimeout(timer);
  }, [kitToastState]);

  return (
    <ClinicalSessionProvider state={clinicalBridge.state} actions={clinicalBridge.actions}>
    <PatientsWorkspaceProvider value={patientsWorkspace}>
    <div
      data-state="idle"
      aria-busy={false}
      className="min-h-dvh font-sans antialiased flex flex-col surface-raised"
      style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-main)' }}
    >
      <a href="#conteudo-principal" className="skip-link no-print">
        Pular para o conteúdo principal
      </a>
      <PuxarParaAtualizar
        desativado={
          (sidebarOpen && (typeof window !== 'undefined' ? window.innerWidth < 1024 : false)) ||
          isAnyAppModalOpen
        }
      />

      <Header
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
        onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        isSidebarOpen={sidebarOpen}
        onGoHome={handleGoHome}
        activeTab={activeTab}
        documentsSubTab={documentsSubTab}
        onSelectTab={handleSelectTab}
        patient={patient}
        onOpenPatientModal={handleOpenPatientModal}
        doctor={doctor}
        onOpenDoctorModal={handleOpenDoctorModal}
        onNavigateToEditor={handleNavigateToEditor}
        prescriptionCount={prescriptionItems.length}
        selectedExamsCount={documentsBadgeCount}
        isInstallable={isInstallable}
        onInstallApp={installApp}
        onOpenCommandPalette={handleOpenCommandPalette}
        onOpenLgpdModal={handleOpenLgpdModal}
      />

      <NuwaDockedWorkspaceContainer
        className="flex-1 w-full max-w-screen-2xl container mx-auto px-2.5 sm:px-4 lg:px-4 xl:px-6 py-2.5 sm:py-3 flex gap-3 lg:gap-4 xl:gap-5 relative min-h-0"
        dockedClassName="xl:pr-[calc(var(--nuwa-panel-width,480px)+16px)]"
      >
        <Sidebar
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode(!darkMode)}
          activeTab={activeTab}
          documentsSubTab={documentsSubTab}
          onSelectTab={handleSelectTab}
          isOpen={sidebarOpen}
          onToggleOpen={() => setSidebarOpen(!sidebarOpen)}
          onClose={() => setSidebarOpen(false)}
          doctor={doctor}
          patient={patient}
          prescriptionCount={prescriptionItems.length}
          selectedExamsCount={documentsBadgeCount}
          contexts={workContexts}
          activeContext={activeContext}
          onSwitchContext={switchContext}
          onOpenConfigModal={handleOpenConfigModal}
          onOpenDoctorModal={handleOpenDoctorModal}
          onOpenPatientModal={handleOpenPatientModal}
          onOpenBackupModal={handleOpenBackupModal}
          onOpenLgpdModal={handleOpenLgpdModal}
          isInstallable={isInstallable}
          onInstallApp={installApp}
          onClearPrescription={handleClearPrescription}
          onClearPatient={handleClearPatient}
          onResetAll={handleResetAll}
        />

        <AppModuleWorkspaceSection
          darkMode={darkMode}
          activeTab={activeTab}
          documentsSubTab={documentsSubTab}
          patientsSubTab={patientsSubTab}
          onPatientsSubTabChange={setPatientsSubTab}
          returnNavigationTab={returnNavigationTab}
          printDocType={printDocType}
          doctor={doctor}
          setDoctor={setDoctor}
          patient={patient}
          setPatient={setPatient}
          activeContext={activeContext}
          saveContext={saveContext}
          prescriptionItems={prescriptionItems}
          setPrescriptionItems={setPrescriptionItems}
          selectedExams={selectedExams}
          setSelectedExams={setSelectedExams}
          examIndication={examIndication}
          setExamIndication={setExamIndication}
          certificate={certificate}
          setCertificate={setCertificate}
          referral={referral}
          setReferral={setReferral}
          lgpdConsent={lgpdConsent}
          cloudUser={cloudUser}
          documentsBadgeCount={documentsBadgeCount}
          initialSusDocId={initialSusDocId}
          susCatalogResetTrigger={susCatalogResetTrigger}
          editorInitialSyncTrigger={editorInitialSyncTrigger}
          editorCustomDoc={editorCustomDoc}
          selectedScoreboardId={selectedScoreboardId}
          medicamentoPendente={medicamentoPendente}
          setMedicamentoPendente={setMedicamentoPendente}
          protocolInitialSubTab={protocolInitialSubTab}
          onProtocolsSubTabChange={setProtocolInitialSubTab}
          protocolNavigationRequest={protocolNavigationRequest}
          onConsumeProtocolNavigation={handleConsumeProtocolNavigation}
          hospitalBeds={hospitalBeds}
          activeHospitalBedId={activeHospitalBedId}
          setActiveHospitalBedId={setActiveHospitalBedId}
          hospitalSubView={hospitalSubView}
          setHospitalSubView={setHospitalSubView}
          hospitalDashboardMetricSource={hospitalDashboardMetricSource}
          hospitalDashboardScoreAcronym={hospitalDashboardScoreAcronym}
          hospitalClinicScopeProps={hospitalClinicScopeProps}
          setActiveTab={setActiveTab}
          handleSelectTab={handleSelectTab}
          handleDocumentsSubTabChange={handleDocumentsSubTabChange}
          handleNavigateToPrint={handleNavigateToPrint}
          handleNavigateToEditor={handleNavigateToEditor}
          handleNavigateToCertificate={handleNavigateToCertificate}
          handleNavigateToReferral={handleNavigateToReferral}
          handleNavigateToExams={handleNavigateToExams}
          handleNavigateToSus={handleNavigateToSus}
          handleNavigateToEditorWithHtml={handleNavigateToEditorWithHtml}
          handleOpenDoctorModal={handleOpenDoctorModal}
          handleOpenConfigModal={handleOpenConfigModal}
          handleOpenPatientModal={handleOpenPatientModal}
          handleOpenBackupModal={handleOpenBackupModal}
          handleOpenLgpdModal={handleOpenLgpdModal}
          handleOpenCommandPalette={handleOpenCommandPalette}
          handleSanitizeShiftData={handleSanitizeShiftData}
          handleDismissNoLoginNotice={handleDismissNoLoginNotice}
          handleToggleWeightCalc={handleToggleWeightCalc}
          handleUpdatePatientWeight={handleUpdatePatientWeight}
          handleAddPrescriptionItem={handleAddPrescriptionItem}
          handleClearPrescription={handleClearPrescription}
          handleClearPatient={handleClearPatient}
          handleAddPrescriptionItems={handleAddPrescriptionItems}
          handleUsarMedicamento={handleUsarMedicamento}
          handleAddExamFromScoreboard={handleAddExamFromScoreboard}
          handleUpdateHospitalBed={handleUpdateHospitalBed}
          handleCreateHospitalBed={handleCreateHospitalBed}
          handleDeleteHospitalBed={handleDeleteHospitalBed}
          handleRecordScoreToHospitalBed={handleRecordScoreToHospitalBed}
          handleNavigateToHospitalDashboardFromScore={handleNavigateToHospitalDashboardFromScore}
          handleOpenScoreboardForBed={handleOpenScoreboardForBed}
          onApplyClonedConsultation={handleApplyClonedConsultation}
          onShowToast={showAppToast}
        />
      </NuwaDockedWorkspaceContainer>

      <MobileBottomNav
        activeTab={activeTab}
        sidebarOpen={sidebarOpen}
        onSelectTab={handleSelectTab}
        prescriptionCount={prescriptionItems.length}
        selectedExamsCount={documentsBadgeCount}
        patientWeight={patient?.weightKg && patient.weightKg > 0 ? patient.weightKg : 0}
        onOpenMenu={() => setSidebarOpen(true)}
      />

      <AppGlobalModalsAndOverlays
        darkMode={darkMode}
        doctor={doctor}
        setDoctor={setDoctor}
        patient={patient}
        setPatient={setPatient}
        activeContext={activeContext}
        contexts={workContexts}
        saveContext={saveContext}
        createContext={createContext}
        deleteContext={deleteContext}
        switchContext={(id) => void patientsWorkspace.switchClinicSafely(id)}
        configModalTab={configModalTab}
        hospitalBeds={hospitalBeds}
        setActiveHospitalBedId={setActiveHospitalBedId}
        setHospitalSubView={setHospitalSubView}
        onSelectProtocolFromPalette={handleSelectProtocolFromPalette}
        setActiveTab={setActiveTab}
        isCommandPaletteOpen={isCommandPaletteOpen}
        handleCloseCommandPalette={handleCloseCommandPalette}
        handleSelectTab={handleSelectTab}
        onSelectPatientsSubTab={setPatientsSubTab}
        handleSelectSusDocFromPalette={handleSelectSusDocFromPalette}
        handleSelectScoreFromPalette={handleSelectScoreFromPalette}
        handleUsarMedicamento={handleUsarMedicamento}
        isPatientModalOpen={isPatientModalOpen}
        handleOpenPatientModal={handleOpenPatientModal}
        handleClosePatientModal={handleClosePatientModal}
        handleClearPatient={handleClearPatient}
        isDoctorModalOpen={isDoctorModalOpen}
        handleOpenDoctorModal={handleOpenDoctorModal}
        handleCloseDoctorModal={handleCloseDoctorModal}
        isBackupModalOpen={isBackupModalOpen}
        handleOpenBackupModal={handleOpenBackupModal}
        handleCloseBackupModal={handleCloseBackupModal}
        handleBackupRestored={handleBackupRestored}
        isLgpdModalOpen={isLgpdModalOpen}
        handleOpenLgpdModal={handleOpenLgpdModal}
        handleCloseLgpdModal={handleCloseLgpdModal}
        lgpdConsent={lgpdConsent}
        cloudUser={cloudUser}
        handleSaveLgpdPreferences={handleSaveLgpdPreferences}
        handleAcceptEssentialCookies={handleAcceptEssentialCookies}
        handleAcceptAllCookies={handleAcceptAllCookies}
        handleClearActiveConsultationOnly={handleClearActiveConsultationOnly}
        handleSanitizeShiftData={handleSanitizeShiftData}
        handleEraseAllLocalData={handleEraseAllLocalData}
        showInstallHelp={showInstallHelp}
        closeInstallHelp={closeInstallHelp}
        installHelpModalRef={installHelpModalRef}
        kitToast={kitToastState?.message ?? null}
        isKitToastUndoable={kitToastState?.undoable ?? false}
      />
    </div>
    </PatientsWorkspaceProvider>
    </ClinicalSessionProvider>
  );
}
