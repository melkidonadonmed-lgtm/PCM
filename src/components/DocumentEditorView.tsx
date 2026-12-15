import TextAlign from '@tiptap/extension-text-align';
import { Placeholder } from '@tiptap/extensions';
import { useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useOptionalClinicalSessionActions } from '../contexts/ClinicalSessionContext';
import { useOptionalPatientsWorkspace } from '../contexts/PatientsWorkspaceContext';
import { type EditorConfirmDialogState, useDocumentLogoManager } from '../hooks/useDocumentLogoManager';
import { resolveDraftRecipeType, useDocumentTemplatesAndStyles } from '../hooks/useDocumentTemplatesAndStyles';
import { LGPD_CANCEL_AUTOSAVE_EVENT } from '../services/lgpdConsentService';
import type {
  DoctorProfile, DocumentHeaderConfig, DocumentLogoConfig,
  DocumentOrientation, DocumentViaLayout, EditorSheetOverrides,MedicalCertificate,
  MedicalReferral, Patient, PrescriptionItem, WatermarkType, WorkContext, 
} from '../types';
import { separarPorRegime } from '../utils/documentoClinico';
import { flushEditorDraftToDexie, useEditorPatientSwitchSync } from '../utils/editor/editorDraftSyncHelpers';
import { exportarFolhaPdf, prepararRaizDeImpressao } from '../utils/folhaA4';
import { notificacaoExigida } from '../utils/notificacaoDeReceita';
import { parsePrescriptionHtmlToItems } from '../utils/parsePrescriptionHtml';
import {
  normalizeBaseFontSize,
  normalizeFontFamilyId,
  resolveEffectiveSheetConfig,
} from '../utils/prescriptionConfig';
import { AvisoNotificacaoReceita } from './AvisoNotificacaoReceita';
import { ConfirmationModal } from './ConfirmationModal';
import { EditorMobileWritingCanvas } from './editor/EditorMobileWritingCanvas';
import { EditorModelsAndStylesDrawer } from './editor/EditorModelsAndStylesDrawer';
import { EditorSheetConfigBar } from './editor/EditorSheetConfigBar';
import { EditorSheetViewport, mergeHeaderConfigWithDoctorProfile } from './editor/EditorSheetViewport';
import { EditorTextFormattingToolbar } from './editor/EditorTextFormattingToolbar';
import { EditorTopActionsBar } from './editor/EditorTopActionsBar';
import {
  buildDefaultHeaderConfig, CustomUnderline, DEFAULT_PRESCRIPTION_STYLES, FONT_OPTIONS, type FontOption,
  htmlDoEditorMontado, isEditorReady, type PresetQuickTemplateType, REGIMES_RECEITA, shouldDeselectFreeLogoOnClick,
} from './editor/editorConfigAndFormatters';

export type { FontOption, PresetQuickTemplateType };
export { DEFAULT_PRESCRIPTION_STYLES, FONT_OPTIONS, shouldDeselectFreeLogoOnClick };

import { Icon } from './Icon';
import { AiToastSlot } from './ui/AiToastSlot';

const EDITOR_EXTENSIONS = [
  StarterKit.configure({ underline: false }),
  CustomUnderline,
  Placeholder.configure({
    placeholder: 'Digite ou cole o texto da receita médica, laudo ou parecer clínico livre aqui...',
  }),
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
];

interface DocumentEditorViewProps {
  darkMode: boolean;
  doctor: DoctorProfile;
  patient: Patient;
  prescriptionItems?: PrescriptionItem[];
  onUpdatePrescriptionItems?: (items: PrescriptionItem[]) => void;
  referral?: MedicalReferral;
  certificate?: MedicalCertificate;
  initialDocumentToLoad?: { html: string; title: string; type?: 'prescription' | 'referral' | 'certificate' | 'sus' | 'custom' } | null;
  activeContext: WorkContext | null;
  onSaveContext?: (updatedContext: WorkContext) => Promise<void>;
  onNavigateToPrint?: () => void;
  onOpenDoctorModal?: () => void;
  onOpenConfigModal?: (tab?: 'doctor' | 'contexts' | 'sheet') => void;
  editorInitialSyncTrigger?: number;
  returnTabLabel?: string;
  onNavigateBack?: () => void;
}

export const DocumentEditorView: React.FC<DocumentEditorViewProps> = ({
  darkMode, doctor, patient, prescriptionItems = [], onUpdatePrescriptionItems,
  referral, certificate, initialDocumentToLoad, activeContext, onOpenConfigModal,
  editorInitialSyncTrigger = 0, returnTabLabel = 'Receitas', onNavigateBack,
}) => {
  const [sheetOverrides, setSheetOverrides] = useState<EditorSheetOverrides>({});
  const [drawerTab, setDrawerTab] = useState<'padrao' | 'salvos' | 'estilos'>('padrao');
  const [editorHtml, setEditorHtml] = useState<string>('');
  const [editorDomHtml, setEditorDomHtml] = useState<string>('');
  const [isModelsDrawerOpen, setIsModelsDrawerOpen] = useState(false);
  const [isSheetConfigOpen, setIsSheetConfigOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<EditorConfirmDialogState | null>(null);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 767.98px)').matches
      : false
  );
  const [mobileViewMode, setMobileViewMode] = useState<'write' | 'preview'>('write');

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 767.98px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobileViewport(e.matches);
    setIsMobileViewport(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const sheetRef = useRef<HTMLDivElement>(null);
  const isDraftRestoredRef = useRef(false);
  const saveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lgpdCancelledRef = useRef(false);
  const isMountedRef = useRef(false);
  const activeContextRef = useRef(activeContext);
  activeContextRef.current = activeContext;
  const activeEncounterIdRef = useRef(useOptionalPatientsWorkspace()?.activeEncounterId ?? null);
  activeEncounterIdRef.current = useOptionalPatientsWorkspace()?.activeEncounterId ?? null;
  const patientIdRef = useRef(patient?.id || '');
  patientIdRef.current = patient?.id || '';
  const editorRef = useRef<{ isDestroyed?: boolean; getJSON?: () => Record<string, unknown> | null; getHTML?: () => string } | null>(null);

  const buildDefaultHeader = useCallback(
    (): DocumentHeaderConfig => buildDefaultHeaderConfig(doctor, activeContext),
    [doctor, activeContext]
  );

  const [headerConfig, setHeaderConfig] = useState<DocumentHeaderConfig>(buildDefaultHeader);
  const lastDefaultHeaderRef = useRef<DocumentHeaderConfig>(headerConfig);

  useEffect(() => {
    const fresh = buildDefaultHeader();
    const prevDefault = lastDefaultHeaderRef.current;
    lastDefaultHeaderRef.current = fresh;
    setHeaderConfig((prev) => mergeHeaderConfigWithDoctorProfile(prev, fresh, prevDefault));
  }, [buildDefaultHeader]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  }, []);

  const effectiveTarget = useMemo(
    () => resolveDraftRecipeType(headerConfig.badgeText) ?? 'editor',
    [headerConfig.badgeText]
  );

  const effectiveSheet = useMemo(
    () => resolveEffectiveSheetConfig(activeContext, effectiveTarget, sheetOverrides),
    [activeContext, effectiveTarget, sheetOverrides]
  );

  const fontFamilyId = effectiveSheet.fontFamilyId;
  const baseFontSize = effectiveSheet.effectiveFontSizePt;
  const pageOrientation = effectiveSheet.orientation;
  const viaLayout = effectiveSheet.viaLayout;
  const docWatermark = effectiveSheet.watermarkType;
  const hasLocalOverrides = Object.keys(sheetOverrides).length > 0;

  const selectedFont = useMemo(
    () => FONT_OPTIONS.find((f) => f.id === fontFamilyId) || FONT_OPTIONS[0],
    [fontFamilyId]
  );

  const handleWatermarkChange = useCallback((newType: WatermarkType) => {
    setSheetOverrides((prev) => ({ ...prev, watermarkType: newType }));
  }, []);

  const draftMetaRef = useRef<{
    headerConfig: DocumentHeaderConfig; logoConfig: DocumentLogoConfig; fontFamilyId: string;
    baseFontSize: number; pageOrientation: DocumentOrientation; viaLayout: DocumentViaLayout;
    sheetOverrides: EditorSheetOverrides; title: string;
  }>({
    headerConfig,
    logoConfig: {
      dataUrl: activeContext?.logoDataUrl || undefined, position: 'top-left',
      x: 4, y: 3, size: 'md', visible: Boolean(activeContext?.logoDataUrl),
    },
    fontFamilyId, baseFontSize, pageOrientation, viaLayout, sheetOverrides,
    title: 'Documento Livre (Rascunho)',
  });

  const triggerAutoSave = useCallback(
    (
      editorInstance: { getJSON?: () => Record<string, unknown> | null; getHTML?: () => string } | null | undefined,
      updatedHeader?: DocumentHeaderConfig,
      updatedLogo?: DocumentLogoConfig,
      overrides?: Partial<{
        title: string; fontSize: number; orientation: DocumentOrientation;
        viaLayout: DocumentViaLayout; sheetOverrides: EditorSheetOverrides;
      }>
    ) => {
      if (!isDraftRestoredRef.current) return;
      setSaveStatus('saving');
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

      if (updatedHeader) draftMetaRef.current.headerConfig = updatedHeader;
      if (updatedLogo) draftMetaRef.current.logoConfig = updatedLogo;
      if (overrides) {
        const m = draftMetaRef.current;
        if (overrides.title !== undefined) m.title = overrides.title;
        if (overrides.fontSize !== undefined) m.baseFontSize = overrides.fontSize;
        if (overrides.orientation !== undefined) m.pageOrientation = overrides.orientation;
        if (overrides.viaLayout !== undefined) m.viaLayout = overrides.viaLayout;
        if (overrides.sheetOverrides !== undefined) m.sheetOverrides = overrides.sheetOverrides;
      }

      saveTimerRef.current = setTimeout(async () => {
        saveTimerRef.current = null;
        try {
          const now = await flushEditorDraftToDexie({
            editorInstance, meta: draftMetaRef.current, activeContext: activeContextRef.current,
            encounterId: activeEncounterIdRef.current, patientId: patientIdRef.current,
          });
          if (now === null) return;
          setSaveStatus('saved');
          setLastSavedTime(new Date(now).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
        } catch (err) {
          console.error('Falha no auto-save do rascunho:', err);
          setSaveStatus('idle');
        }
      }, 600);
    },
    []
  );

  const clinicalSessionActions = useOptionalClinicalSessionActions();
  const sessionActionsRef = useRef(clinicalSessionActions);
  sessionActionsRef.current = clinicalSessionActions;

  const syncEditorSnapshot = useCallback(
    (
      ed: { isDestroyed?: boolean; schema?: unknown; getText?: () => string; getHTML?: () => string } | null | undefined,
      titleOverride?: string,
    ) => {
      const actions = sessionActionsRef.current;
      if (!actions || !isEditorReady(ed)) return;
      const rawText =
        typeof ed.getText === 'function'
          ? ed.getText()
          : (ed.getHTML?.() || '').replace(/<[^>]+>/g, ' ');
      const title = (titleOverride ?? draftMetaRef.current.title ?? 'Documento Livre').trim();
      actions.setActiveEditorSnapshot({
        title: title || 'Documento Livre',
        plainText: rawText.replace(/\s+/g, ' ').trim(),
        updatedAt: Date.now(),
      });
    },
    []
  );

  useEffect(() => {
    isMountedRef.current = true;
    lgpdCancelledRef.current = false;
    const cancelAutosaves = () => {
      lgpdCancelledRef.current = true;
      if (saveTimerRef.current) { clearTimeout(saveTimerRef.current); saveTimerRef.current = null; }
      isDraftRestoredRef.current = false;
      setSaveStatus('idle');
    };
    window.addEventListener(LGPD_CANCEL_AUTOSAVE_EVENT, cancelAutosaves);
    return () => {
      isMountedRef.current = false;
      window.removeEventListener(LGPD_CANCEL_AUTOSAVE_EVENT, cancelAutosaves);
      if (!lgpdCancelledRef.current && saveTimerRef.current && isDraftRestoredRef.current) {
        clearTimeout(saveTimerRef.current); saveTimerRef.current = null;
        void flushEditorDraftToDexie({ editorInstance: editorRef.current, meta: draftMetaRef.current, activeContext: activeContextRef.current, encounterId: activeEncounterIdRef.current, patientId: patientIdRef.current });
      } else if (saveTimerRef.current) { clearTimeout(saveTimerRef.current); saveTimerRef.current = null; }
      sessionActionsRef.current?.setActiveEditorSnapshot(null);
    };
  }, []);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: EDITOR_EXTENSIONS,
    content: '',
    editorProps: { attributes: { class: 'min-h-48 leading-relaxed text-inherit selection:bg-teal-200/70' } },
    onCreate: ({ editor: ed }) => {
      queueMicrotask(() => {
        if (!isMountedRef.current || !isEditorReady(ed)) return;
        const html = htmlDoEditorMontado(ed);
        if (html !== null) setEditorDomHtml(html);
        syncEditorSnapshot(ed);
      });
    },
    onUpdate: ({ editor: ed }) => {
      if (!isEditorReady(ed)) return;
      setEditorHtml(ed.getHTML());
      const html = htmlDoEditorMontado(ed);
      if (html !== null) setEditorDomHtml(html);
      syncEditorSnapshot(ed);
      triggerAutoSave(ed);
    },
  });
  editorRef.current = editor;

  const {
    logoConfig, setLogoConfig, logoSelected, setLogoSelected, handleChangeLogoPosition,
    handleChangeLogoSize, handleChangeSecondaryLogoSize, handleLogoPointerDown,
    handleLogoPointerMove, handleLogoPointerUp,
  } = useDocumentLogoManager({ activeContext, headerConfig, sheetRef, editor, triggerAutoSave, showToast });

  const {
    currentModel, setCurrentModel, drawerScopeProps, isEditingModelTitle, setIsEditingModelTitle, tempModelTitle, setTempModelTitle,
    isSaveModelModalOpen, setIsSaveModelModalOpen, newModelTitle, setNewModelTitle,
    savedTemplates, filteredSavedTemplates, templateSearch, setTemplateSearch,
    editingTemplateId, setEditingTemplateId, editingTemplateTitle, setEditingTemplateTitle,
    activeLoadedRecipeType, handleApplyStyle, handleLoadActivePrescription, handleLoadActiveReferral,
    handleLoadActiveCertificate, syncWithActivePrescription, handleSaveModelDirectly,
    handleSaveAsTemplate, handleApplyTemplate, handleStartNewDocument, handleDeleteTemplate,
    handleStartRename, handleSaveRename, handleSaveCurrentModelTitle, applyPresetTemplate,
  } = useDocumentTemplatesAndStyles({
    editor, doctor, patient, prescriptionItems, onUpdatePrescriptionItems, referral, certificate,
    initialDocumentToLoad, activeContext, editorInitialSyncTrigger, fontFamilyId, baseFontSize,
    pageOrientation, viaLayout, sheetOverrides, setSheetOverrides, headerConfig, setHeaderConfig,
    logoConfig, setLogoConfig, handleWatermarkChange, setEditorHtml, buildDefaultHeader,
    isDraftRestoredRef, saveTimerRef, draftMetaRef, triggerAutoSave, setSaveStatus,
    setLastSavedTime, showToast, setConfirmDialog, setIsModelsDrawerOpen,
  });

  draftMetaRef.current = {
    headerConfig, logoConfig, fontFamilyId, baseFontSize, pageOrientation, viaLayout, sheetOverrides,
    title: currentModel.title,
  };

  const editorSyncArgs = {
    editor, activeContextRef, activeEncounterIdRef, patientIdRef, draftMetaRef, isDraftRestoredRef, saveTimerRef,
    initialContent: '<p></p>', buildDefaultHeader, setEditorHtml, setHeaderConfig, setSheetOverrides,
    setCurrentModel, setSaveStatus, setLastSavedTime,
  };
  useEditorPatientSwitchSync(editorSyncArgs);

  useEffect(() => {
    void editorHtml;
    const html = htmlDoEditorMontado(editor);
    if (html !== null) setEditorDomHtml(html);
    syncEditorSnapshot(editor, currentModel.title);
  }, [editorHtml, editor, currentModel.title, syncEditorSnapshot]);

  useEffect(() => {
    if (!logoSelected || typeof document === 'undefined') return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (!shouldDeselectFreeLogoOnClick(event.target)) return;
      setLogoSelected(false);
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, [logoSelected, setLogoSelected]);

  const itensPorRegime = useMemo(() => separarPorRegime(prescriptionItems || []), [prescriptionItems]);
  const regimesNaConsulta = REGIMES_RECEITA.filter((regime) => itensPorRegime[regime].length > 0);

  // Detecta substâncias sob Notificação de Receita (.no-print) mesmo em texto digitado livremente
  const itensComNotificacaoNoEditor = useMemo(() => {
    const parsed = parsePrescriptionHtmlToItems(editorHtml || '', prescriptionItems);
    if (parsed.length > 0) {
      return parsed.filter((it) => notificacaoExigida(it) !== null);
    }
    const plain = (editorHtml || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const candidates: PrescriptionItem[] = [...prescriptionItems];
    if (plain) {
      candidates.push({
        id: 'editor-free-text', name: plain, presentation: '', route: 'Oral',
        quantity: '', doseCalculatedText: '', frequencyText: '', scheduleInterval: '',
        scheduleTimes: [], instructions: '', isContinuous: false,
      });
    }
    return candidates.filter((it) => notificacaoExigida(it) !== null);
  }, [editorHtml, prescriptionItems]);

  const handleHeaderFieldChange = <K extends keyof DocumentHeaderConfig>(field: K, value: DocumentHeaderConfig[K]) => {
    if (field === 'showHeader' || field === 'showFooter') setSheetOverrides((prev) => ({ ...prev, [field]: Boolean(value) }));
    setHeaderConfig((prev) => { const next = { ...prev, [field]: value }; if (editor) triggerAutoSave(editor, next, logoConfig); return next; });
  };
  const handleResetHeaderFromProfile = () => {
    const fresh = buildDefaultHeader(); setHeaderConfig(fresh);
    if (editor) triggerAutoSave(editor, fresh, logoConfig);
    showToast('Cabeçalho sincronizado com o local e perfil médico ativos!');
  };
  const handleResetOverridesToContext = () => {
    setSheetOverrides({}); const fresh = buildDefaultHeader(); setHeaderConfig(fresh);
    if (editor) triggerAutoSave(editor, fresh, logoConfig, { sheetOverrides: {} });
    showToast('Ajustes pontuais removidos: folha restaurada para o padrão do local.');
  };

  const effectiveOrientation: DocumentOrientation =
    viaLayout === '2-vias' ? 'landscape' : pageOrientation;
  const isMobileWriteMode = isMobileViewport && mobileViewMode === 'write';
  const regimeDuasVias =
    activeLoadedRecipeType === 'controle_especial' ||
    /controle especial/i.test(headerConfig.badgeText || '')
      ? 'controle_especial'
      : activeLoadedRecipeType === 'antimicrobiano' ||
          /antimicrobiano/i.test(headerConfig.badgeText || '')
        ? 'antimicrobiano'
        : 'simples';

  const handlePrint = () => {
    prepararRaizDeImpressao(sheetRef.current, effectiveOrientation);
    window.print();
  };

  const handleDownloadPdf = async () => {
    if (!sheetRef.current) { handlePrint(); return; }
    try {
      setIsExportingPdf(true);
      showToast('Renderizando PDF com tipografia e alta fidelidade...');
      const cleanDocTitle = (currentModel.title || 'Documento_PresCMed').replace(/[^a-zA-Z0-9À-ÿ_-]/g, '_');
      const cleanPatient = (patient?.name || 'Paciente').replace(/[^a-zA-Z0-9À-ÿ_-]/g, '_');
      await exportarFolhaPdf(sheetRef.current, `${cleanDocTitle}_${cleanPatient}.pdf`, { orientation: effectiveOrientation });
      showToast('PDF de alta fidelidade baixado com sucesso!');
    } catch (err) {
      console.error('Erro ao gerar PDF no editor:', err);
      showToast('Não foi possível gerar o PDF. Tente novamente ou use Imprimir.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="w-full min-w-0 max-w-7xl mx-auto flex flex-col gap-3 sm:gap-4 pb-16 transition-colors duration-150">
      {toastMessage && (
        <AiToastSlot
          role="status"
          ariaLive="polite"
          dataState="idle"
          ariaBusy={false}
          className="bg-[var(--sidebar-surface-elevated)] text-[var(--sidebar-text-primary)] px-4 py-2.5 rounded-xl shadow-[var(--elevation-high)] text-xs font-semibold flex items-center gap-2 border border-[var(--surface-panel-border)] animate-tab-fade"
        >
          <Icon name="check" size={16} className="text-[var(--status-dot-clinical)]" />
          <span>{toastMessage}</span>
        </AiToastSlot>
      )}

      <EditorTopActionsBar
        doctor={doctor} currentModel={currentModel} isEditingModelTitle={isEditingModelTitle}
        setIsEditingModelTitle={setIsEditingModelTitle} tempModelTitle={tempModelTitle}
        setTempModelTitle={setTempModelTitle} handleSaveCurrentModelTitle={handleSaveCurrentModelTitle}
        saveStatus={saveStatus} lastSavedTime={lastSavedTime} isExportingPdf={isExportingPdf}
        savedTemplates={savedTemplates} returnTabLabel={returnTabLabel} onNavigateBack={onNavigateBack}
        syncWithActivePrescription={syncWithActivePrescription} handlePrint={handlePrint}
        handleDownloadPdf={handleDownloadPdf} handleLoadActivePrescription={handleLoadActivePrescription}
        handleLoadActiveReferral={handleLoadActiveReferral} handleLoadActiveCertificate={handleLoadActiveCertificate}
        handleStartNewDocument={handleStartNewDocument} handleSaveModelDirectly={handleSaveModelDirectly}
        setNewModelTitle={setNewModelTitle} setIsSaveModelModalOpen={setIsSaveModelModalOpen}
        setIsModelsDrawerOpen={setIsModelsDrawerOpen}
      />

      {isMobileViewport && (
        <div
          role="tablist"
          aria-label="Modo do editor"
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') {
              e.preventDefault();
              if (e.key === 'Home') setMobileViewMode('write');
              else if (e.key === 'End') setMobileViewMode('preview');
              else setMobileViewMode((prev) => (prev === 'write' ? 'preview' : 'write'));
            }
          }}
          className="no-print md:hidden grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[var(--surface-card)] border border-[var(--hairline)] shadow-[var(--elevation-low)]"
        >
          <button
            type="button"
            role="tab"
            id="tab-editor-mobile-write"
            aria-selected={mobileViewMode === 'write'}
            onClick={() => setMobileViewMode('write')}
            className={`touch-target min-h-[44px] px-3 rounded-xl text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-[background-color,color,border-color] duration-150 border-b-2 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
              mobileViewMode === 'write'
                ? 'bg-[var(--primary)] text-white border-white/40 font-bold shadow-[var(--shadow-control)]'
                : 'border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Icon name="edit_document" size={16} />
            <span>Escrever</span>
          </button>
          <button
            type="button"
            role="tab"
            id="tab-editor-mobile-preview"
            aria-selected={mobileViewMode === 'preview'}
            onClick={() => setMobileViewMode('preview')}
            className={`touch-target min-h-[44px] px-3 rounded-xl text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-[background-color,color,border-color] duration-150 border-b-2 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
              mobileViewMode === 'preview'
                ? 'bg-[var(--primary)] text-white border-white/40 font-bold shadow-[var(--shadow-control)]'
                : 'border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Icon name="description" size={16} />
            <span>Folha A4</span>
          </button>
        </div>
      )}

      <EditorTextFormattingToolbar
        editor={editor} baseFontSize={baseFontSize}
        setBaseFontSize={(val) => {
          const normalized = normalizeBaseFontSize(typeof val === 'function' ? val(baseFontSize) : val);
          setSheetOverrides((prev) => ({ ...prev, baseFontSize: normalized }));
          if (editor) triggerAutoSave(editor, undefined, undefined, { fontSize: normalized });
        }}
        regimesNaConsulta={regimesNaConsulta} activeLoadedRecipeType={activeLoadedRecipeType}
        itensPorRegime={itensPorRegime} handleLoadActivePrescription={handleLoadActivePrescription}
        viaLayout={viaLayout} isSheetConfigOpen={isSheetConfigOpen}
        onToggleSheetConfig={() => setIsSheetConfigOpen((prev) => !prev)}
        compactPreviewOnly={isMobileViewport && mobileViewMode === 'preview'}
      />

      {isSheetConfigOpen && (
        <EditorSheetConfigBar
          handleApplyStyle={handleApplyStyle} fontFamilyId={fontFamilyId}
          onChangeFontFamily={(id) => {
            setSheetOverrides((prev) => ({ ...prev, fontFamilyId: normalizeFontFamilyId(id) }));
            if (editor) triggerAutoSave(editor);
          }}
          pageOrientation={pageOrientation}
          onChangeOrientation={(orientation) => {
            setSheetOverrides((prev) => ({ ...prev, orientation }));
            if (editor) triggerAutoSave(editor, undefined, undefined, { orientation });
          }}
          viaLayout={viaLayout}
          onChangeViaLayout={(nextVia) => {
            const nextOrientation: DocumentOrientation = nextVia === '2-vias' ? 'landscape' : pageOrientation;
            setSheetOverrides((prev) => ({ ...prev, viaLayout: nextVia, orientation: nextOrientation }));
            if (editor) triggerAutoSave(editor, undefined, undefined, { viaLayout: nextVia, orientation: nextOrientation });
          }}
          hasLocalOverrides={hasLocalOverrides} onResetToContextDefaults={handleResetOverridesToContext}
          onOpenConfigModal={onOpenConfigModal} headerConfig={headerConfig}
          handleHeaderFieldChange={handleHeaderFieldChange} handleLoadActivePrescription={handleLoadActivePrescription}
          prescriptionItems={prescriptionItems} docWatermark={docWatermark}
          handleWatermarkChange={handleWatermarkChange}
          isLayoutLockedByRegulation={effectiveSheet.isLayoutLockedByRegulation}
          onClose={() => setIsSheetConfigOpen(false)}
        />
      )}

      {itensComNotificacaoNoEditor.length > 0 && <AvisoNotificacaoReceita items={itensComNotificacaoNoEditor} />}

      {isMobileWriteMode && (
        <EditorMobileWritingCanvas
          editor={editor}
          viaLayout={viaLayout}
          headerConfig={headerConfig}
          patient={patient}
          regimeDuasVias={regimeDuasVias}
          handleHeaderFieldChange={handleHeaderFieldChange}
          handleResetHeaderFromProfile={handleResetHeaderFromProfile}
          onSwitchToPreview={() => setMobileViewMode('preview')}
        />
      )}

      <EditorSheetViewport
        sheetRef={sheetRef} editor={editor} doctor={doctor} activeContext={activeContext}
        pageOrientation={pageOrientation} viaLayout={viaLayout} selectedFont={selectedFont}
        baseFontSize={baseFontSize} headerSpacerMm={effectiveSheet.headerSpacerMm}
        docWatermark={docWatermark} watermarkOpacity={effectiveSheet.watermarkOpacity}
        headerConfig={headerConfig} logoConfig={logoConfig} logoSelected={logoSelected}
        setLogoSelected={setLogoSelected} patient={patient} editorDomHtml={editorDomHtml}
        editorHtml={editorHtml} activeLoadedRecipeType={activeLoadedRecipeType}
        handleLogoPointerDown={handleLogoPointerDown} handleLogoPointerMove={handleLogoPointerMove}
        handleLogoPointerUp={handleLogoPointerUp} handleChangeLogoPosition={handleChangeLogoPosition}
        handleChangeLogoSize={handleChangeLogoSize} handleChangeSecondaryLogoSize={handleChangeSecondaryLogoSize}
        handleHeaderFieldChange={handleHeaderFieldChange} handleResetHeaderFromProfile={handleResetHeaderFromProfile}
        readOnlyMirror={isMobileWriteMode}
        offscreenForExport={isMobileWriteMode}
      />

      <EditorModelsAndStylesDrawer
        isModelsDrawerOpen={isModelsDrawerOpen} setIsModelsDrawerOpen={setIsModelsDrawerOpen}
        drawerTab={drawerTab} setDrawerTab={setDrawerTab} savedTemplates={savedTemplates}
        filteredSavedTemplates={filteredSavedTemplates} templateSearch={templateSearch}
        setTemplateSearch={setTemplateSearch} applyPresetTemplate={applyPresetTemplate}
        currentModel={currentModel} setNewModelTitle={setNewModelTitle}
        setIsSaveModelModalOpen={setIsSaveModelModalOpen} editingTemplateId={editingTemplateId}
        setEditingTemplateId={setEditingTemplateId} editingTemplateTitle={editingTemplateTitle}
        setEditingTemplateTitle={setEditingTemplateTitle} handleSaveRename={handleSaveRename}
        handleStartRename={handleStartRename} handleDeleteTemplate={handleDeleteTemplate}
        handleApplyTemplate={handleApplyTemplate} handleApplyStyle={handleApplyStyle}
        isSaveModelModalOpen={isSaveModelModalOpen} handleSaveAsTemplate={handleSaveAsTemplate}
        newModelTitle={newModelTitle} onOpenConfigModal={onOpenConfigModal}
        drawerScopeProps={drawerScopeProps}
      />

      {confirmDialog && (
        <ConfirmationModal
          isOpen={true} title={confirmDialog.title} description={confirmDialog.description}
          confirmLabel={confirmDialog.confirmLabel} variant={confirmDialog.variant || 'danger'}
          darkMode={darkMode} onConfirm={confirmDialog.onConfirm} onCancel={() => setConfirmDialog(null)}
        />
      )}
    </div>
  );
};

export default DocumentEditorView;
