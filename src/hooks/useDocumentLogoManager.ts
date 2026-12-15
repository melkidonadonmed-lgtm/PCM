import type React from "react";
import { useEffect, useState } from "react";
import { LOGO_DO_SUS } from "../data/presetAssets";
import type { DocumentHeaderConfig, DocumentLogoConfig, LogoPosition, WorkContext } from "../types";

export interface EditorConfirmDialogState {
  title: string;
  description: string;
  confirmLabel: string;
  variant?: "danger" | "warning";
  onConfirm: () => void;
}

interface UseDocumentLogoManagerParams {
  activeContext: WorkContext | null;
  headerConfig: DocumentHeaderConfig;
  sheetRef: React.RefObject<HTMLDivElement | null>;
  editor: { getJSON?: () => Record<string, unknown> | null; getHTML?: () => string } | null;
  triggerAutoSave: (
    editorInstance:
      | { getJSON?: () => Record<string, unknown> | null; getHTML?: () => string }
      | null
      | undefined,
    updatedHeader?: DocumentHeaderConfig,
    updatedLogo?: DocumentLogoConfig,
  ) => void;
  showToast: (msg: string) => void;
}

function buildLogoConfigFromContext(activeContext: WorkContext | null): DocumentLogoConfig {
  const logo = activeContext?.logoDataUrl || undefined;
  const localPublico = Boolean(activeContext) && activeContext!.sphere !== "private";
  const secondary =
    activeContext?.secondaryLogoDataUrl === null
      ? undefined
      : activeContext?.secondaryLogoDataUrl ||
        (localPublico && logo && logo !== LOGO_DO_SUS ? LOGO_DO_SUS : undefined);

  return {
    dataUrl: logo,
    position:
      activeContext?.logoAlignment === "center"
        ? "top-center"
        : activeContext?.logoAlignment === "right"
          ? "top-right"
          : "top-left",
    x: 4,
    y: 3,
    size: "md",
    visible: Boolean(logo),
    secondaryDataUrl: secondary,
    secondaryPosition: "header-right",
    secondarySize: "md",
    secondaryVisible: Boolean(secondary),
  };
}

/**
 * Gerencia posicionamento/tamanho de logotipos apenas no documento aberto no Editor A4.
 * Nunca muta o `WorkContext` silenciosamente — alterações permanentes de timbre vivem no modal de Locais & Timbre.
 */
export function useDocumentLogoManager({
  activeContext,
  headerConfig,
  sheetRef,
  editor,
  triggerAutoSave,
  showToast,
}: UseDocumentLogoManagerParams) {
  const [logoConfig, setLogoConfig] = useState<DocumentLogoConfig>(() =>
    buildLogoConfigFromContext(activeContext),
  );
  const [isDraggingLogo, setIsDraggingLogo] = useState(false);
  const [logoSelected, setLogoSelected] = useState(false);

  const ctxId = activeContext?.id;
  const ctxLogoDataUrl = activeContext?.logoDataUrl;
  const ctxSecondaryLogoDataUrl = activeContext?.secondaryLogoDataUrl;
  const ctxLogoAlignment = activeContext?.logoAlignment;
  const ctxSphere = activeContext?.sphere;
  const hasContext = Boolean(activeContext);

  // Atualiza automaticamente quando o médico troca de Local de Atuação ou edita o timbre no modal
  useEffect(() => {
    void ctxId;
    setLogoConfig(
      buildLogoConfigFromContext(
        hasContext
          ? ({
              logoDataUrl: ctxLogoDataUrl,
              secondaryLogoDataUrl: ctxSecondaryLogoDataUrl,
              logoAlignment: ctxLogoAlignment,
              sphere: ctxSphere,
            } as WorkContext)
          : null,
      ),
    );
  }, [ctxId, hasContext, ctxLogoDataUrl, ctxSecondaryLogoDataUrl, ctxLogoAlignment, ctxSphere]);

  const handleChangeLogoPosition = (position: LogoPosition) => {
    const updated: DocumentLogoConfig = {
      ...logoConfig,
      position,
      visible: true,
    };
    setLogoConfig(updated);
    if (editor) triggerAutoSave(editor, headerConfig, updated);
    showToast(
      position === "free"
        ? "Modo Livre ativado: clique e arraste o logotipo neste documento."
        : "Posição do logotipo ajustada neste documento.",
    );
  };

  const handleChangeLogoSize = (size: DocumentLogoConfig["size"]) => {
    const updated: DocumentLogoConfig = { ...logoConfig, size };
    setLogoConfig(updated);
    if (editor) triggerAutoSave(editor, headerConfig, updated);
  };

  const handleChangeSecondaryLogoSize = (secondarySize: DocumentLogoConfig["size"]) => {
    const updated: DocumentLogoConfig = { ...logoConfig, secondarySize };
    setLogoConfig(updated);
    if (editor) triggerAutoSave(editor, headerConfig, updated);
  };

  const handleLogoPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingLogo(true);
    setLogoSelected(true);
    try {
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Ignora browsers sem suporte
    }
  };

  const handleLogoPointerMove = (e: React.PointerEvent) => {
    if (!isDraggingLogo || !sheetRef.current) return;
    const rect = sheetRef.current.getBoundingClientRect();
    const x = Math.max(1, Math.min(85, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(1, Math.min(90, ((e.clientY - rect.top) / rect.height) * 100));

    setLogoConfig((prev) => ({
      ...prev,
      position: "free",
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
    }));
  };

  const handleLogoPointerUp = (e: React.PointerEvent) => {
    if (isDraggingLogo) {
      setIsDraggingLogo(false);
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // Ignora
      }
      if (editor) triggerAutoSave(editor);
    }
  };

  return {
    logoConfig,
    setLogoConfig,
    logoSelected,
    setLogoSelected,
    handleChangeLogoPosition,
    handleChangeLogoSize,
    handleChangeSecondaryLogoSize,
    handleLogoPointerDown,
    handleLogoPointerMove,
    handleLogoPointerUp,
  };
}
