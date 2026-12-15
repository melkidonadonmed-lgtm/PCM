import type { Editor } from "@tiptap/react";
import { useEffect } from "react";
import {
  PATIENT_CONTEXT_SWITCH_EVENT,
  registerEditorDraftFlusher,
} from "../../hooks/patientEncounterEventBus";
import { db } from "../../services/db";
import type {
  DocumentHeaderConfig,
  DocumentLogoConfig,
  DocumentOrientation,
  DocumentViaLayout,
  EditorSheetOverrides,
  WorkContext,
} from "../../types";
import type { RegimeReceita } from "../isSpecialControlOrAntibiotic";
import { normalizeFontFamilyId } from "../prescriptionConfig";

export function resolveDraftRecipeType(badgeText?: string | null): RegimeReceita | null {
  if (!badgeText?.trim()) return null;
  if (/controle especial/i.test(badgeText)) return "controle_especial";
  if (/antimicrobiano/i.test(badgeText)) return "antimicrobiano";
  if (/receitu[áa]rio/i.test(badgeText)) return "simples";
  return null;
}

export function resolveLegacyTypographyId(typography?: string | null): string | null {
  if (!typography?.trim()) return null;
  return normalizeFontFamilyId(typography);
}

export function hasEmbeddedInstitutionalHeader(html?: string | null): boolean {
  if (!html?.trim()) return false;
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

export interface EditorDraftMetaSnapshot {
  headerConfig: DocumentHeaderConfig;
  logoConfig: DocumentLogoConfig;
  fontFamilyId: string;
  baseFontSize: number;
  pageOrientation: DocumentOrientation;
  viaLayout: DocumentViaLayout;
  sheetOverrides: EditorSheetOverrides;
  title: string;
}

export interface SavedDocumentWithEncounterMeta {
  encounterId?: string;
  patientId?: string;
}

export function isDraftMismatchedForContext(
  draft: SavedDocumentWithEncounterMeta | null | undefined,
  activeEncounterId: string | null | undefined,
  currentPatientId?: string | null,
): boolean {
  if (!draft) return false;
  const draftEnc = draft.encounterId?.trim() || null;
  const activeEnc = activeEncounterId?.trim() || null;
  if ((draftEnc || activeEnc) && draftEnc !== activeEnc) {
    return true;
  }
  if (draft.patientId !== undefined) {
    const draftPat = draft.patientId.trim();
    const curPat = (currentPatientId ?? "").trim();
    if (draftPat !== curPat) {
      return true;
    }
  }
  return false;
}

export async function flushEditorDraftToDexie(params: {
  editorInstance:
    | {
        isDestroyed?: boolean;
        getJSON?: () => Record<string, unknown> | null;
        getHTML?: () => string;
      }
    | null
    | undefined;
  meta: EditorDraftMetaSnapshot;
  activeContext: WorkContext | null;
  encounterId?: string | null;
  patientId?: string | null;
}): Promise<number | null> {
  const { editorInstance, meta, activeContext, encounterId, patientId } = params;
  if (!editorInstance || editorInstance.isDestroyed) return null;

  const now = Date.now();
  await db.savedDocuments.put({
    id: "draft-current",
    title: meta.title || "Rascunho Automático",
    contentJson: editorInstance.getJSON?.() || null,
    contentHtml: editorInstance.getHTML?.() || "",
    contextId: activeContext?.id || "global",
    isTemplate: false,
    documentKind: "draft",
    headerConfig: meta.headerConfig,
    logoConfig: meta.logoConfig,
    typography: meta.fontFamilyId,
    fontSize: meta.baseFontSize,
    orientation: meta.pageOrientation,
    viaLayout: meta.viaLayout,
    sheetOverrides: meta.sheetOverrides,
    createdAt: now,
    updatedAt: now,
    ...(encounterId ? { encounterId } : {}),
    ...(patientId !== undefined ? { patientId: patientId ?? "" } : {}),
  } as Parameters<typeof db.savedDocuments.put>[0]);

  return now;
}

export function resetEditorForPatientSwitch(params: {
  editor: Editor | null;
  initialContent: string;
  buildDefaultHeader: () => DocumentHeaderConfig;
  setEditorHtml: (html: string) => void;
  setHeaderConfig: (cfg: DocumentHeaderConfig) => void;
  setSheetOverrides: (overrides: EditorSheetOverrides) => void;
  setCurrentModel: (model: { id: string | null; title: string; isPreset: boolean }) => void;
  setSaveStatus: (status: "idle" | "saving" | "saved") => void;
  setLastSavedTime: (time: string | null) => void;
  isDraftRestoredRef: { current: boolean };
  saveTimerRef: { current: ReturnType<typeof setTimeout> | null };
}): void {
  const {
    editor,
    initialContent,
    buildDefaultHeader,
    setEditorHtml,
    setHeaderConfig,
    setSheetOverrides,
    setCurrentModel,
    setSaveStatus,
    setLastSavedTime,
    isDraftRestoredRef,
    saveTimerRef,
  } = params;

  if (saveTimerRef.current) {
    clearTimeout(saveTimerRef.current);
    saveTimerRef.current = null;
  }

  // Suspende auto-save durante setContent para não gravar "<p></p>" vazio 600ms após troca de paciente
  isDraftRestoredRef.current = false;
  setSheetOverrides({});
  setHeaderConfig(buildDefaultHeader());
  setCurrentModel({ id: null, title: "Documento Livre (Rascunho)", isPreset: false });
  setSaveStatus("idle");
  setLastSavedTime(null);

  if (editor && !editor.isDestroyed) {
    editor.commands.setContent(initialContent);
  }
  setEditorHtml(initialContent);
  if (saveTimerRef.current) {
    clearTimeout(saveTimerRef.current);
    saveTimerRef.current = null;
  }
  isDraftRestoredRef.current = true;
}

export function useEditorPatientSwitchSync(params: {
  editor: Editor | null;
  activeContextRef: { current: WorkContext | null | undefined };
  activeEncounterIdRef: { current: string | null };
  patientIdRef?: { current: string };
  draftMetaRef: { current: EditorDraftMetaSnapshot };
  isDraftRestoredRef: { current: boolean };
  saveTimerRef: { current: ReturnType<typeof setTimeout> | null };
  initialContent: string;
  buildDefaultHeader: () => DocumentHeaderConfig;
  setEditorHtml: (html: string) => void;
  setHeaderConfig: (cfg: DocumentHeaderConfig) => void;
  setSheetOverrides: (overrides: EditorSheetOverrides) => void;
  setCurrentModel: (model: { id: string | null; title: string; isPreset: boolean }) => void;
  setSaveStatus: (status: "idle" | "saving" | "saved") => void;
  setLastSavedTime: (time: string | null) => void;
}): void {
  const {
    editor,
    activeContextRef,
    activeEncounterIdRef,
    patientIdRef,
    draftMetaRef,
    isDraftRestoredRef,
    saveTimerRef,
    initialContent,
    buildDefaultHeader,
    setEditorHtml,
    setHeaderConfig,
    setSheetOverrides,
    setCurrentModel,
    setSaveStatus,
    setLastSavedTime,
  } = params;

  useEffect(() => {
    const unregister = registerEditorDraftFlusher(async () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (!isDraftRestoredRef.current) return;
      await flushEditorDraftToDexie({
        editorInstance: editor,
        meta: draftMetaRef.current,
        activeContext: activeContextRef.current ?? null,
        encounterId: activeEncounterIdRef.current,
        patientId: patientIdRef?.current,
      });
    });

    const onPatientSwitch = () => {
      resetEditorForPatientSwitch({
        editor,
        initialContent,
        buildDefaultHeader,
        setEditorHtml,
        setHeaderConfig,
        setSheetOverrides,
        setCurrentModel,
        setSaveStatus,
        setLastSavedTime,
        isDraftRestoredRef,
        saveTimerRef,
      });
    };

    if (typeof window !== "undefined") {
      window.addEventListener(PATIENT_CONTEXT_SWITCH_EVENT, onPatientSwitch);
    }
    return () => {
      unregister();
      if (typeof window !== "undefined") {
        window.removeEventListener(PATIENT_CONTEXT_SWITCH_EVENT, onPatientSwitch);
      }
    };
  }, [
    editor,
    activeContextRef,
    activeEncounterIdRef,
    patientIdRef,
    draftMetaRef,
    isDraftRestoredRef,
    saveTimerRef,
    initialContent,
    buildDefaultHeader,
    setEditorHtml,
    setHeaderConfig,
    setSheetOverrides,
    setCurrentModel,
    setSaveStatus,
    setLastSavedTime,
  ]);
}
