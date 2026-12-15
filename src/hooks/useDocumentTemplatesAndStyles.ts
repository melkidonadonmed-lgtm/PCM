import type { Editor } from "@tiptap/react";
import type React from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  buildPresetQuickTemplatePayload,
  interpolateMedicalTags,
  type PresetQuickTemplateType,
} from "../components/editor/editorConfigAndFormatters";
import { useOptionalPatientsWorkspace } from "../contexts/PatientsWorkspaceContext";
import {
  filterTemplatesByClinicScope,
  resolveDefaultTemplateScope,
  resolveTemplateContextIdForSave,
  type TemplateScopeFilter,
} from "../core/domain/templateScopeHelpers";
import { PRESCRIPTION_MODELS_SYNCED_EVENT } from "../services/cloud/cloudSyncManager";
import { ensureBootMigration } from "../services/configMigrationService";
import { db } from "../services/db";
import type {
  DoctorProfile,
  DocumentHeaderConfig,
  DocumentLogoConfig,
  DocumentOrientation,
  DocumentViaLayout,
  EditorSheetOverrides,
  MedicalCertificate,
  MedicalReferral,
  Patient,
  PrescriptionItem,
  SavedDocument,
  WatermarkType,
  WorkContext,
} from "../types";
import { parsePrescriptionHtmlToItems } from "../utils/parsePrescriptionHtml";
import {
  inferSavedDocumentKind,
  normalizeBaseFontSize,
  normalizeFontFamilyId,
} from "../utils/prescriptionConfig";
import {
  type ActiveEditorModelMeta,
  hasEmbeddedInstitutionalHeader,
  type InitialDocumentToLoadPayload,
  isEditorReady,
  resolveDraftRecipeType,
  resolveLegacyTypographyId,
  useDocumentActiveLoadersAndDraft,
} from "./useDocumentActiveLoadersAndDraft";
import type { EditorConfirmDialogState } from "./useDocumentLogoManager";

export type { ActiveEditorModelMeta, InitialDocumentToLoadPayload };
export {
  hasEmbeddedInstitutionalHeader,
  resolveDraftRecipeType,
  resolveLegacyTypographyId,
  useDocumentActiveLoadersAndDraft,
};

export interface UseDocumentTemplatesAndStylesParams {
  editor: Editor | null;
  doctor: DoctorProfile;
  patient: Patient;
  prescriptionItems: PrescriptionItem[];
  onUpdatePrescriptionItems?: (items: PrescriptionItem[]) => void;
  referral?: MedicalReferral;
  certificate?: MedicalCertificate;
  initialDocumentToLoad?: InitialDocumentToLoadPayload | null;
  activeContext: WorkContext | null;
  editorInitialSyncTrigger: number;
  fontFamilyId: string;
  baseFontSize: number;
  pageOrientation: DocumentOrientation;
  viaLayout: DocumentViaLayout;
  sheetOverrides: EditorSheetOverrides;
  setSheetOverrides: React.Dispatch<React.SetStateAction<EditorSheetOverrides>>;
  headerConfig: DocumentHeaderConfig;
  setHeaderConfig: React.Dispatch<React.SetStateAction<DocumentHeaderConfig>>;
  logoConfig: DocumentLogoConfig;
  setLogoConfig: React.Dispatch<React.SetStateAction<DocumentLogoConfig>>;
  handleWatermarkChange: (newType: WatermarkType) => void;
  setEditorHtml: React.Dispatch<React.SetStateAction<string>>;
  buildDefaultHeader: () => DocumentHeaderConfig;
  isDraftRestoredRef: React.MutableRefObject<boolean>;
  saveTimerRef: React.MutableRefObject<NodeJS.Timeout | null>;
  draftMetaRef: React.MutableRefObject<{
    headerConfig: DocumentHeaderConfig;
    logoConfig: DocumentLogoConfig;
    fontFamilyId: string;
    baseFontSize: number;
    pageOrientation: DocumentOrientation;
    viaLayout: DocumentViaLayout;
    sheetOverrides: EditorSheetOverrides;
    title: string;
  }>;
  triggerAutoSave: (
    editorInstance:
      | { getJSON?: () => Record<string, unknown> | null; getHTML?: () => string }
      | null
      | undefined,
    updatedHeader?: DocumentHeaderConfig,
    updatedLogo?: DocumentLogoConfig,
    overrides?: Partial<{
      title: string;
      fontSize: number;
      orientation: DocumentOrientation;
      viaLayout: DocumentViaLayout;
      sheetOverrides: EditorSheetOverrides;
    }>,
  ) => void;
  setSaveStatus: React.Dispatch<React.SetStateAction<"idle" | "saving" | "saved">>;
  setLastSavedTime: React.Dispatch<React.SetStateAction<string | null>>;
  showToast: (msg: string) => void;
  setConfirmDialog: React.Dispatch<React.SetStateAction<EditorConfirmDialogState | null>>;
  setIsModelsDrawerOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

export function useDocumentTemplatesAndStyles({
  editor,
  doctor,
  patient,
  prescriptionItems,
  onUpdatePrescriptionItems,
  referral,
  certificate,
  initialDocumentToLoad,
  activeContext,
  editorInitialSyncTrigger,
  fontFamilyId,
  baseFontSize,
  pageOrientation,
  viaLayout,
  sheetOverrides,
  setSheetOverrides,
  headerConfig,
  setHeaderConfig,
  logoConfig,
  setLogoConfig,
  handleWatermarkChange,
  setEditorHtml,
  buildDefaultHeader,
  isDraftRestoredRef,
  saveTimerRef,
  draftMetaRef,
  triggerAutoSave,
  setSaveStatus,
  setLastSavedTime,
  showToast,
  setConfirmDialog,
  setIsModelsDrawerOpen,
}: UseDocumentTemplatesAndStylesParams) {
  const [currentModel, setCurrentModel] = useState<ActiveEditorModelMeta>({
    id: null,
    title: "Documento Livre (Rascunho)",
    isPreset: false,
  });
  const [isEditingModelTitle, setIsEditingModelTitle] = useState(false);
  const [tempModelTitle, setTempModelTitle] = useState("");

  const [isSaveModelModalOpen, setIsSaveModelModalOpen] = useState(false);
  const [newModelTitle, setNewModelTitle] = useState("");
  const [newModelScope, setNewModelScope] = useState<"global" | "clinic">(() =>
    resolveDefaultTemplateScope(activeContext),
  );
  const [templateScopeFilter, setTemplateScopeFilter] = useState<TemplateScopeFilter>("all");
  const [savedTemplates, setSavedTemplates] = useState<SavedDocument[]>([]);
  const [fallbackContexts, setFallbackContexts] = useState<WorkContext[]>([]);
  const patientsWorkspace = useOptionalPatientsWorkspace();
  const workContexts = patientsWorkspace?.workContexts ?? fallbackContexts;

  useEffect(() => {
    setNewModelScope(resolveDefaultTemplateScope(activeContext));
  }, [activeContext]);
  const [templateSearch, setTemplateSearch] = useState("");
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [editingTemplateTitle, setEditingTemplateTitle] = useState("");

  const {
    activeLoadedRecipeType,
    handleApplyStyle,
    handleLoadActivePrescription,
    handleLoadActiveReferral,
    handleLoadActiveCertificate,
  } = useDocumentActiveLoadersAndDraft({
    editor,
    patient,
    activeContext,
    prescriptionItems,
    referral,
    certificate,
    initialDocumentToLoad,
    editorInitialSyncTrigger,
    setSheetOverrides,
    headerConfig,
    setHeaderConfig,
    setLogoConfig,
    handleWatermarkChange,
    setEditorHtml,
    setCurrentModel,
    buildDefaultHeader,
    isDraftRestoredRef,
    saveTimerRef,
    draftMetaRef,
    triggerAutoSave,
    setSaveStatus,
    setLastSavedTime,
    showToast,
  });

  const loadSavedTemplates = useCallback(async () => {
    try {
      await ensureBootMigration();
      const [allDocs, contexts] = await Promise.all([
        db.savedDocuments.toArray(),
        patientsWorkspace?.workContexts ? Promise.resolve(null) : db.workContexts.toArray(),
      ]);
      if (contexts) setFallbackContexts(contexts);
      const templates = allDocs
        .filter((doc) => doc.isTemplate && inferSavedDocumentKind(doc) === "editor_template")
        .sort((a, b) => b.updatedAt - a.updatedAt);
      setSavedTemplates(templates);
    } catch (err) {
      console.error("Erro ao carregar modelos do Dexie:", err);
    }
  }, [patientsWorkspace?.workContexts]);

  useEffect(() => {
    loadSavedTemplates();
    if (typeof window === "undefined") return undefined;
    const handleRemoteSync = () => {
      void loadSavedTemplates();
    };
    window.addEventListener(PRESCRIPTION_MODELS_SYNCED_EVENT, handleRemoteSync);
    return () => window.removeEventListener(PRESCRIPTION_MODELS_SYNCED_EVENT, handleRemoteSync);
  }, [loadSavedTemplates]);

  const syncWithActivePrescription = useCallback(() => {
    if (!isEditorReady(editor) || !onUpdatePrescriptionItems) return;
    try {
      const currentHtml = editor.getHTML();
      if (!currentHtml || !currentHtml.trim()) return;
      const parsedItems = parsePrescriptionHtmlToItems(currentHtml, prescriptionItems);
      if (parsedItems && parsedItems.length > 0) {
        onUpdatePrescriptionItems(parsedItems);
      }
    } catch (err) {
      console.warn("[PresCMed] Falha ao sincronizar HTML do editor com a receita ativa:", err);
    }
  }, [editor, onUpdatePrescriptionItems, prescriptionItems]);

  const handleSaveModelDirectly = async () => {
    if (!isEditorReady(editor)) return;

    syncWithActivePrescription();
    triggerAutoSave(editor);

    if (currentModel.id && !currentModel.isPreset) {
      try {
        const now = Date.now();
        const existingDoc = await db.savedDocuments.get(currentModel.id);
        const updatedDoc: SavedDocument = {
          id: currentModel.id,
          title: currentModel.title,
          contentJson: editor.getJSON(),
          contentHtml: editor.getHTML(),
          contextId: existingDoc?.contextId || "global",
          isTemplate: true,
          documentKind: "editor_template",
          headerConfig,
          logoConfig,
          typography: fontFamilyId,
          fontSize: baseFontSize,
          orientation: pageOrientation,
          viaLayout,
          sheetOverrides,
          createdAt: existingDoc?.createdAt ?? now,
          updatedAt: now,
        };
        await db.savedDocuments.put(updatedDoc);
        await loadSavedTemplates();
        setSaveStatus("saved");
        setLastSavedTime(
          new Date(now).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
        );
        showToast(`Modelo "${currentModel.title}" atualizado!`);
      } catch (err) {
        console.error("Erro ao atualizar modelo ativo:", err);
        showToast("Falha ao atualizar o modelo.");
      }
    } else {
      setSaveStatus("saved");
      setLastSavedTime(
        new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
      );
      showToast("Documento salvo e sincronizado!");
    }
  };

  const handleSaveAsTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditorReady(editor) || !newModelTitle.trim()) return;

    try {
      const now = Date.now();
      const tplId = `tpl-${now}`;

      const templateDoc: SavedDocument = {
        id: tplId,
        title: newModelTitle.trim(),
        contentJson: editor.getJSON(),
        contentHtml: editor.getHTML(),
        contextId: resolveTemplateContextIdForSave(newModelScope, activeContext),
        isTemplate: true,
        documentKind: "editor_template",
        headerConfig,
        logoConfig,
        typography: fontFamilyId,
        fontSize: baseFontSize,
        orientation: pageOrientation,
        viaLayout,
        sheetOverrides,
        createdAt: now,
        updatedAt: now,
      };

      await db.savedDocuments.put(templateDoc);
      await loadSavedTemplates();
      setCurrentModel({
        id: tplId,
        title: templateDoc.title,
        isPreset: false,
      });
      setIsSaveModelModalOpen(false);
      setNewModelTitle("");
      showToast(`Modelo "${templateDoc.title}" salvo com sucesso!`);
    } catch (err) {
      console.error("Erro ao salvar modelo:", err);
      showToast("Falha ao salvar modelo no banco local.");
    }
  };

  const handleApplyTemplate = (tpl: SavedDocument) => {
    if (!isEditorReady(editor)) return;

    if (tpl.contentHtml) {
      const interpolated = interpolateMedicalTags(
        tpl.contentHtml,
        patient,
        prescriptionItems,
        doctor,
        activeContext,
      );
      editor.commands.setContent(interpolated);
      setEditorHtml(interpolated);
    } else if (tpl.contentJson) {
      editor.commands.setContent(tpl.contentJson);
      setEditorHtml(tpl.contentHtml || "");
    }

    if (tpl.headerConfig) {
      setHeaderConfig({
        ...buildDefaultHeader(),
        ...tpl.headerConfig,
        dateText: new Date().toLocaleDateString("pt-BR", {
          day: "2-digit",
          month: "long",
          year: "numeric",
        }),
      });
    } else if (hasEmbeddedInstitutionalHeader(tpl.contentHtml)) {
      setHeaderConfig({
        ...buildDefaultHeader(),
        showHeader: false,
        showFooter: false,
        showPatientBanner: false,
        dateText: new Date().toLocaleDateString("pt-BR", {
          day: "2-digit",
          month: "long",
          year: "numeric",
        }),
      });
    } else {
      setHeaderConfig((prev) => ({
        ...prev,
        badgeText: tpl.title.toUpperCase().slice(0, 32),
      }));
    }

    if (tpl.logoConfig) {
      setLogoConfig(tpl.logoConfig);
    }

    if (tpl.sheetOverrides) {
      setSheetOverrides(tpl.sheetOverrides);
    } else {
      const nextOverrides: EditorSheetOverrides = {};
      if (tpl.typography) nextOverrides.fontFamilyId = normalizeFontFamilyId(tpl.typography);
      if (tpl.fontSize) nextOverrides.baseFontSize = normalizeBaseFontSize(tpl.fontSize);
      if (tpl.orientation) nextOverrides.orientation = tpl.orientation;
      if (tpl.viaLayout) nextOverrides.viaLayout = tpl.viaLayout;
      setSheetOverrides(nextOverrides);
    }

    setCurrentModel({
      id: tpl.id,
      title: tpl.title,
      isPreset: false,
    });

    triggerAutoSave(editor);
    setIsModelsDrawerOpen(false);
    showToast(`Modelo "${tpl.title}" carregado na folha A4.`);
  };

  const handleStartNewDocument = () => {
    if (!isEditorReady(editor)) return;
    setConfirmDialog({
      title: "Novo Documento em Branco",
      description: "Deseja iniciar um novo documento em branco na folha A4?",
      confirmLabel: "Iniciar em Branco",
      variant: "warning",
      onConfirm: () => {
        if (!isEditorReady(editor)) return;
        editor.commands.setContent("<p></p>");
        setEditorHtml("<p></p>");
        setSheetOverrides({});
        setCurrentModel({
          id: null,
          title: "Novo Documento Livre",
          isPreset: false,
        });
        setHeaderConfig(buildDefaultHeader());
        triggerAutoSave(editor);
        setConfirmDialog(null);
        showToast("Folha A4 pronta para novo documento.");
      },
    });
  };

  const handleDeleteTemplate = (id: string, title: string) => {
    setConfirmDialog({
      title: "Excluir Modelo",
      description: `Deseja realmente excluir o modelo "${title}"?`,
      confirmLabel: "Excluir Modelo",
      variant: "danger",
      onConfirm: async () => {
        try {
          await db.savedDocuments.delete(id);
          await loadSavedTemplates();
          if (currentModel.id === id) {
            setCurrentModel({
              id: null,
              title: "Documento Livre (Rascunho)",
              isPreset: false,
            });
          }
          showToast("Modelo excluído.");
        } catch (err) {
          console.error("Erro ao excluir modelo:", err);
        } finally {
          setConfirmDialog(null);
        }
      },
    });
  };

  const handleStartRename = (tpl: SavedDocument) => {
    setEditingTemplateId(tpl.id);
    setEditingTemplateTitle(tpl.title);
  };

  const handleSaveRename = async (id: string) => {
    if (!editingTemplateTitle.trim()) return;
    try {
      const existing = await db.savedDocuments.get(id);
      if (existing) {
        await db.savedDocuments.put({
          ...existing,
          title: editingTemplateTitle.trim(),
          updatedAt: Date.now(),
        });
        await loadSavedTemplates();
        if (currentModel.id === id) {
          setCurrentModel((prev) => ({ ...prev, title: editingTemplateTitle.trim() }));
        }
      }
      setEditingTemplateId(null);
      setEditingTemplateTitle("");
      showToast("Modelo renomeado com sucesso.");
    } catch (err) {
      console.error("Erro ao renomear modelo:", err);
    }
  };

  const handleSaveCurrentModelTitle = () => {
    if (tempModelTitle.trim()) {
      setCurrentModel((prev) => ({ ...prev, title: tempModelTitle.trim() }));
      setIsEditingModelTitle(false);
      if (isEditorReady(editor)) triggerAutoSave(editor);
      showToast("Nome do modelo atualizado.");
    }
  };

  const applyPresetTemplate = (type: PresetQuickTemplateType) => {
    if (!isEditorReady(editor)) return;
    const {
      templateHtml,
      presetTitle,
      badge,
      viaLayout: nextVia,
      pageOrientation: nextOrient,
      baseFontSize: nextSize,
    } = buildPresetQuickTemplatePayload(type, patient, prescriptionItems);

    const nextOverrides: EditorSheetOverrides = {};
    if (nextVia) nextOverrides.viaLayout = nextVia;
    if (nextOrient) nextOverrides.orientation = nextOrient;
    if (nextSize) nextOverrides.baseFontSize = normalizeBaseFontSize(nextSize);
    setSheetOverrides(nextOverrides);

    const interpolated = interpolateMedicalTags(
      templateHtml,
      patient,
      prescriptionItems,
      doctor,
      activeContext,
    );
    editor.commands.setContent(interpolated);
    setEditorHtml(interpolated);
    setHeaderConfig((prev) => ({
      ...prev,
      badgeText: badge,
    }));

    setCurrentModel({
      id: null,
      title: presetTitle,
      isPreset: true,
    });

    triggerAutoSave(editor, undefined, undefined, { sheetOverrides: nextOverrides });
    setIsModelsDrawerOpen(false);
    showToast(`Modelo "${presetTitle}" carregado.`);
  };

  const filteredSavedTemplates = useMemo(
    () =>
      filterTemplatesByClinicScope(savedTemplates, activeContext?.id, templateScopeFilter).filter(
        (tpl) => tpl.title.toLowerCase().includes(templateSearch.toLowerCase()),
      ),
    [savedTemplates, activeContext?.id, templateScopeFilter, templateSearch],
  );

  const drawerScopeProps = {
    activeContext,
    workContexts,
    templateScopeFilter,
    setTemplateScopeFilter,
    newModelScope,
    setNewModelScope,
  };

  return {
    currentModel,
    drawerScopeProps,
    setCurrentModel,
    isEditingModelTitle,
    setIsEditingModelTitle,
    tempModelTitle,
    setTempModelTitle,
    isSaveModelModalOpen,
    setIsSaveModelModalOpen,
    newModelTitle,
    setNewModelTitle,
    savedTemplates,
    filteredSavedTemplates,
    templateSearch,
    setTemplateSearch,
    editingTemplateId,
    setEditingTemplateId,
    editingTemplateTitle,
    setEditingTemplateTitle,
    activeLoadedRecipeType,
    handleApplyStyle,
    handleLoadActivePrescription,
    handleLoadActiveReferral,
    handleLoadActiveCertificate,
    syncWithActivePrescription,
    handleSaveModelDirectly,
    handleSaveAsTemplate,
    handleApplyTemplate,
    handleStartNewDocument,
    handleDeleteTemplate,
    handleStartRename,
    handleSaveRename,
    handleSaveCurrentModelTitle,
    applyPresetTemplate,
  };
}
