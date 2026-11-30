import type { Editor } from "@tiptap/react";
import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  buildActiveCertificatePayload,
  buildActivePrescriptionPayload,
  buildActiveReferralPayload,
  INITIAL_EDITOR_CONTENT,
} from "../components/editor/editorConfigAndFormatters";
import { db } from "../services/db";
import type {
  DocumentHeaderConfig,
  DocumentLogoConfig,
  DocumentOrientation,
  DocumentViaLayout,
  EditorSheetOverrides,
  MedicalCertificate,
  MedicalReferral,
  Patient,
  PrescriptionItem,
  PrescriptionStyle,
  WatermarkType,
  WorkContext,
} from "../types";
import type { RegimeReceita } from "../utils/isSpecialControlOrAntibiotic";
import {
  normalizeBaseFontSize,
  normalizeFontFamilyId,
  resolveEffectiveSheetConfig,
} from "../utils/prescriptionConfig";

export interface ActiveEditorModelMeta {
  id: string | null;
  title: string;
  isPreset: boolean;
}

export interface InitialDocumentToLoadPayload {
  html: string;
  title: string;
  type?: "prescription" | "referral" | "certificate" | "sus" | "custom";
}

export function resolveDraftRecipeType(badgeText?: string | null): RegimeReceita | null {
  if (!badgeText || !badgeText.trim()) return null;
  if (/controle especial/i.test(badgeText)) return "controle_especial";
  if (/antimicrobiano/i.test(badgeText)) return "antimicrobiano";
  if (/receitu[áa]rio/i.test(badgeText)) return "simples";
  return null;
}

export function resolveLegacyTypographyId(typography?: string | null): string | null {
  if (!typography || !typography.trim()) return null;
  return normalizeFontFamilyId(typography);
}

export function hasEmbeddedInstitutionalHeader(html?: string | null): boolean {
  if (!html || !html.trim()) return false;
  return (
    html.includes("border-bottom: 2px solid") ||
    html.includes("UNIDADE DE SAÚDE") ||
    html.includes("POLICLÍNICA") ||
    html.includes("RECEITUÁRIO DE CONTROLE ESPECIAL")
  );
}

export function isEditorReady(editor: Editor | null | undefined): editor is Editor {
  return Boolean(
    editor &&
      !editor.isDestroyed &&
      (editor as unknown as { commandManager?: unknown }).commandManager,
  );
}

export interface UseDocumentActiveLoadersAndDraftParams {
  editor: Editor | null;
  patient: Patient;
  activeContext: WorkContext | null;
  prescriptionItems: PrescriptionItem[];
  referral?: MedicalReferral;
  certificate?: MedicalCertificate;
  initialDocumentToLoad?: InitialDocumentToLoadPayload | null;
  editorInitialSyncTrigger: number;
  setSheetOverrides: React.Dispatch<React.SetStateAction<EditorSheetOverrides>>;
  headerConfig: DocumentHeaderConfig;
  setHeaderConfig: React.Dispatch<React.SetStateAction<DocumentHeaderConfig>>;
  setLogoConfig: React.Dispatch<React.SetStateAction<DocumentLogoConfig>>;
  handleWatermarkChange: (newType: WatermarkType) => void;
  setEditorHtml: React.Dispatch<React.SetStateAction<string>>;
  setCurrentModel: React.Dispatch<React.SetStateAction<ActiveEditorModelMeta>>;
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
}

export function useDocumentActiveLoadersAndDraft({
  editor,
  patient,
  activeContext,
  prescriptionItems,
  referral,
  certificate,
  initialDocumentToLoad,
  editorInitialSyncTrigger,
  setSheetOverrides,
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
}: UseDocumentActiveLoadersAndDraftParams) {
  const [activeLoadedRecipeType, setActiveLoadedRecipeType] = useState<RegimeReceita | null>(null);

  const handleApplyStyle = useCallback(
    (st: PrescriptionStyle) => {
      const nextOverrides: EditorSheetOverrides = {
        fontFamilyId: normalizeFontFamilyId(st.fontFamilyId),
        baseFontSize: normalizeBaseFontSize(st.baseFontSize),
        orientation: st.viaLayout === "2-vias" ? "landscape" : st.pageOrientation,
        viaLayout: st.viaLayout,
        showHeader: st.showHeader,
        showFooter: st.showFooter,
        watermarkType: st.watermarkType,
      };
      setSheetOverrides(nextOverrides);
      setHeaderConfig((prev) => ({
        ...prev,
        showHeader: st.showHeader,
        showFooter: st.showFooter,
      }));
      handleWatermarkChange(st.watermarkType);
      if (isEditorReady(editor)) {
        triggerAutoSave(editor, undefined, undefined, {
          fontSize: nextOverrides.baseFontSize,
          orientation: nextOverrides.orientation,
          viaLayout: nextOverrides.viaLayout,
          sheetOverrides: nextOverrides,
        });
      }
      showToast(`Estilo "${st.name}" aplicado a este documento.`);
    },
    [editor, handleWatermarkChange, setHeaderConfig, setSheetOverrides, showToast, triggerAutoSave],
  );

  const handleLoadActivePrescription = useCallback(
    (showToastMsg = true, targetMode: "auto" | RegimeReceita = "auto") => {
      if (!isEditorReady(editor)) return;

      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }

      const { regime, receita, newHtml, nextHeader, nextViaLayout, nextOrientation, nextFontSize } =
        buildActivePrescriptionPayload(
          prescriptionItems || [],
          patient,
          draftMetaRef.current.headerConfig,
          targetMode,
          activeContext,
        );

      setActiveLoadedRecipeType(regime);
      const nextOverrides: EditorSheetOverrides = {
        orientation: nextOrientation,
        viaLayout: nextViaLayout,
        baseFontSize: nextFontSize,
      };
      setSheetOverrides(nextOverrides);

      editor.commands.setContent(newHtml);
      setEditorHtml(newHtml);
      setHeaderConfig(nextHeader);

      setCurrentModel({
        id: null,
        title: receita.modelo,
        isPreset: false,
      });

      isDraftRestoredRef.current = true;
      triggerAutoSave(editor, nextHeader, undefined, {
        title: receita.modelo,
        fontSize: nextFontSize,
        orientation: nextOrientation,
        viaLayout: nextViaLayout,
        sheetOverrides: nextOverrides,
      });
      if (showToastMsg) {
        showToast(receita.aviso);
      }
    },
    [
      activeContext,
      editor,
      prescriptionItems,
      patient,
      triggerAutoSave,
      showToast,
      setSheetOverrides,
      setEditorHtml,
      setHeaderConfig,
      setCurrentModel,
      isDraftRestoredRef,
      saveTimerRef,
      draftMetaRef,
    ],
  );

  const handleLoadActiveReferral = useCallback(
    (showToastMsg = true) => {
      if (!isEditorReady(editor)) return;

      const { specialty, referralHtml, nextHeader } = buildActiveReferralPayload(
        patient,
        referral,
        draftMetaRef.current.headerConfig,
      );

      setActiveLoadedRecipeType(null);
      const nextOverrides: EditorSheetOverrides = {
        orientation: "portrait",
        viaLayout: "1-via",
        baseFontSize: 11,
      };
      setSheetOverrides(nextOverrides);
      editor.commands.setContent(referralHtml);
      setEditorHtml(referralHtml);
      setHeaderConfig(nextHeader);
      setCurrentModel({
        id: null,
        title: `Encaminhamento - ${specialty}`,
        isPreset: false,
      });
      isDraftRestoredRef.current = true;
      triggerAutoSave(editor, nextHeader, undefined, {
        title: `Encaminhamento - ${specialty}`,
        fontSize: 11,
        orientation: "portrait",
        viaLayout: "1-via",
        sheetOverrides: nextOverrides,
      });
      if (showToastMsg) {
        showToast("Encaminhamento carregado no editor com formatação limpa!");
      }
    },
    [
      editor,
      patient,
      referral,
      triggerAutoSave,
      showToast,
      setSheetOverrides,
      setEditorHtml,
      setHeaderConfig,
      setCurrentModel,
      isDraftRestoredRef,
      draftMetaRef,
    ],
  );

  const handleLoadActiveCertificate = useCallback(
    (showToastMsg = true) => {
      if (!isEditorReady(editor)) return;

      const { certHtml, nextHeader } = buildActiveCertificatePayload(
        patient,
        certificate,
        draftMetaRef.current.headerConfig,
      );

      setActiveLoadedRecipeType(null);
      const nextOverrides: EditorSheetOverrides = {
        orientation: "portrait",
        viaLayout: "1-via",
        baseFontSize: 12,
      };
      setSheetOverrides(nextOverrides);
      editor.commands.setContent(certHtml);
      setEditorHtml(certHtml);
      setHeaderConfig(nextHeader);
      setCurrentModel({
        id: null,
        title: "Atestado Médico",
        isPreset: false,
      });
      isDraftRestoredRef.current = true;
      triggerAutoSave(editor, nextHeader, undefined, {
        title: "Atestado Médico",
        fontSize: 12,
        orientation: "portrait",
        viaLayout: "1-via",
        sheetOverrides: nextOverrides,
      });
      if (showToastMsg) {
        showToast("Atestado médico carregado no editor com formatação limpa!");
      }
    },
    [
      editor,
      patient,
      certificate,
      triggerAutoSave,
      showToast,
      setSheetOverrides,
      setEditorHtml,
      setHeaderConfig,
      setCurrentModel,
      isDraftRestoredRef,
      draftMetaRef,
    ],
  );

  const lastTriggerRef = useRef(0);
  useEffect(() => {
    if (
      isEditorReady(editor) &&
      editorInitialSyncTrigger &&
      editorInitialSyncTrigger !== lastTriggerRef.current
    ) {
      lastTriggerRef.current = editorInitialSyncTrigger;
      handleLoadActivePrescription(true);
    }
  }, [editor, editorInitialSyncTrigger, handleLoadActivePrescription]);

  const applyInitialDocumentLayout = useCallback(
    (doc: InitialDocumentToLoadPayload) => {
      if (doc.type !== "prescription") {
        setActiveLoadedRecipeType(null);
        setSheetOverrides({ orientation: "portrait", viaLayout: "1-via" });
      }
      if (doc.type === "sus") {
        setSheetOverrides({
          orientation: "portrait",
          viaLayout: "1-via",
          showHeader: false,
          showFooter: false,
        });
        setHeaderConfig((prev) => ({
          ...prev,
          showHeader: false,
          showFooter: false,
          showPatientBanner: false,
        }));
      } else if (doc.type === "referral") {
        setHeaderConfig((prev) => ({
          ...prev,
          showHeader: true,
          showFooter: true,
          showPatientBanner: false,
          badgeText: "ENCAMINHAMENTO MÉDICO",
        }));
      } else if (doc.type === "certificate") {
        setHeaderConfig((prev) => ({
          ...prev,
          showHeader: true,
          showFooter: true,
          showPatientBanner: false,
          badgeText: "ATESTADO MÉDICO",
        }));
      } else if (doc.type === "prescription") {
        const eff = resolveEffectiveSheetConfig(activeContext, "receita_simples");
        setSheetOverrides({ orientation: eff.orientation, viaLayout: eff.viaLayout });
        setHeaderConfig((prev) => ({
          ...prev,
          showHeader: eff.showHeader,
          showFooter: eff.showFooter,
          showPatientBanner: true,
          badgeText: "RECEITUÁRIO MÉDICO",
        }));
      }
    },
    [activeContext, setSheetOverrides, setHeaderConfig],
  );

  const lastInitialDocRef = useRef<InitialDocumentToLoadPayload | null | undefined>(null);
  useEffect(() => {
    if (
      isEditorReady(editor) &&
      initialDocumentToLoad &&
      initialDocumentToLoad !== lastInitialDocRef.current
    ) {
      lastInitialDocRef.current = initialDocumentToLoad;
      isDraftRestoredRef.current = true;
      editor.commands.setContent(initialDocumentToLoad.html);
      setEditorHtml(initialDocumentToLoad.html);
      applyInitialDocumentLayout(initialDocumentToLoad);
      setCurrentModel({
        id: null,
        title: initialDocumentToLoad.title || "Documento Clínico",
        isPreset: false,
      });
      triggerAutoSave(editor);
      showToast(`Documento "${initialDocumentToLoad.title}" carregado no editor!`);
    }
  }, [
    editor,
    initialDocumentToLoad,
    applyInitialDocumentLayout,
    triggerAutoSave,
    showToast,
    isDraftRestoredRef,
    setEditorHtml,
    setCurrentModel,
  ]);

  useEffect(() => {
    if (!isEditorReady(editor) || isDraftRestoredRef.current) return;

    let isMounted = true;
    const restoreDraft = async () => {
      if (initialDocumentToLoad) {
        lastInitialDocRef.current = initialDocumentToLoad;
        if (isMounted && isEditorReady(editor)) {
          isDraftRestoredRef.current = true;
          editor.commands.setContent(initialDocumentToLoad.html);
          setEditorHtml(initialDocumentToLoad.html);
          applyInitialDocumentLayout(initialDocumentToLoad);
          setCurrentModel({
            id: null,
            title: initialDocumentToLoad.title || "Documento Clínico",
            isPreset: false,
          });
        }
        return;
      }

      if (
        editorInitialSyncTrigger &&
        editorInitialSyncTrigger > 0 &&
        editorInitialSyncTrigger !== lastTriggerRef.current
      ) {
        lastTriggerRef.current = editorInitialSyncTrigger;
        if (isMounted && isEditorReady(editor)) {
          isDraftRestoredRef.current = true;
          handleLoadActivePrescription(false);
        }
        return;
      }

      try {
        const draft = await db.savedDocuments.get("draft-current");
        if (isMounted && isEditorReady(editor)) {
          isDraftRestoredRef.current = true;
          if (draft && (draft.contentJson || draft.contentHtml)) {
            if (draft.contentJson) {
              editor.commands.setContent(draft.contentJson);
              setEditorHtml(draft.contentHtml || "");
            } else {
              editor.commands.setContent(draft.contentHtml);
              setEditorHtml(draft.contentHtml || "");
            }
            if (draft.headerConfig) {
              const freshHeader = buildDefaultHeader();
              setHeaderConfig({
                ...draft.headerConfig,
                doctorName: freshHeader.doctorName || draft.headerConfig.doctorName,
                doctorCrm: freshHeader.doctorCrm || draft.headerConfig.doctorCrm,
                doctorSpecialty: freshHeader.doctorSpecialty || draft.headerConfig.doctorSpecialty,
                footerDocName: freshHeader.footerDocName || draft.headerConfig.footerDocName,
                footerCrm: freshHeader.footerCrm || draft.headerConfig.footerCrm,
                footerSpecialty: freshHeader.footerSpecialty || draft.headerConfig.footerSpecialty,
                clinicName: freshHeader.clinicName || draft.headerConfig.clinicName,
                clinicAddress: freshHeader.clinicAddress || draft.headerConfig.clinicAddress,
              });
              const detectedRegime = resolveDraftRecipeType(draft.headerConfig.badgeText);
              if (detectedRegime) {
                setActiveLoadedRecipeType(detectedRegime);
              }
            }
            if (draft.logoConfig) {
              setLogoConfig(draft.logoConfig);
            }
            if (draft.sheetOverrides) {
              setSheetOverrides(draft.sheetOverrides);
            } else {
              // Compatibilidade com rascunhos legados: restaura apenas deltas se presentes
              const legacyOverrides: EditorSheetOverrides = {};
              if (draft.typography)
                legacyOverrides.fontFamilyId = normalizeFontFamilyId(draft.typography);
              if (draft.fontSize)
                legacyOverrides.baseFontSize = normalizeBaseFontSize(draft.fontSize);
              if (draft.orientation) legacyOverrides.orientation = draft.orientation;
              if (draft.viaLayout) legacyOverrides.viaLayout = draft.viaLayout;
              setSheetOverrides(legacyOverrides);
            }
            if (draft.title && draft.title !== "Rascunho Automático") {
              setCurrentModel({
                id: null,
                title: draft.title,
                isPreset: false,
              });
            }
            setLastSavedTime(
              new Date(draft.updatedAt).toLocaleTimeString("pt-BR", {
                hour: "2-digit",
                minute: "2-digit",
              }),
            );
            setSaveStatus("saved");
          } else {
            if (prescriptionItems && prescriptionItems.length > 0) {
              handleLoadActivePrescription(false);
            } else {
              editor.commands.setContent(INITIAL_EDITOR_CONTENT);
              setEditorHtml(INITIAL_EDITOR_CONTENT);
              setHeaderConfig(buildDefaultHeader());
              setSaveStatus("idle");
            }
          }
        }
      } catch (err) {
        console.error("Erro ao ler rascunho do IndexedDB:", err);
        if (isMounted && isEditorReady(editor)) {
          isDraftRestoredRef.current = true;
          editor.commands.setContent(INITIAL_EDITOR_CONTENT);
          setEditorHtml(INITIAL_EDITOR_CONTENT);
        }
      }
    };

    restoreDraft();

    return () => {
      isMounted = false;
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, [
    editor,
    buildDefaultHeader,
    editorInitialSyncTrigger,
    initialDocumentToLoad,
    handleLoadActivePrescription,
    prescriptionItems,
    applyInitialDocumentLayout,
    setLogoConfig,
    isDraftRestoredRef,
    saveTimerRef,
    setEditorHtml,
    setHeaderConfig,
    setSheetOverrides,
    setCurrentModel,
    setLastSavedTime,
    setSaveStatus,
  ]);

  return {
    activeLoadedRecipeType,
    handleApplyStyle,
    handleLoadActivePrescription,
    handleLoadActiveReferral,
    handleLoadActiveCertificate,
  };
}
