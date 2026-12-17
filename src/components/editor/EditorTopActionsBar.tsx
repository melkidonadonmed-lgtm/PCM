import type React from "react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { getInternalNavDepth } from "../../hooks/useNavigationSync";
import type { DoctorProfile, SavedDocument } from "../../types";
import { medicoConfigurado } from "../../utils/medicoConfigurado";
import {
  Award,
  BookmarkPlus,
  Check,
  ChevronLeft,
  Clock,
  Download,
  FileText,
  FolderOpen,
  Icon,
  LayoutTemplate,
  Loader2,
  Pencil,
  Pill,
  Plus,
  Printer,
  Save,
  Stethoscope,
  X,
} from "../Icon";

export interface EditorTopActionsBarProps {
  doctor: DoctorProfile;
  currentModel: {
    id: string | null;
    title: string;
    isPreset: boolean;
  };
  isEditingModelTitle: boolean;
  setIsEditingModelTitle: React.Dispatch<React.SetStateAction<boolean>>;
  tempModelTitle: string;
  setTempModelTitle: React.Dispatch<React.SetStateAction<string>>;
  handleSaveCurrentModelTitle: () => void;
  saveStatus: "idle" | "saving" | "saved";
  lastSavedTime: string | null;
  isExportingPdf: boolean;
  savedTemplates: SavedDocument[];
  returnTabLabel?: string;
  onNavigateBack?: () => void;
  syncWithActivePrescription: () => void;
  handlePrint: () => void;
  handleDownloadPdf: () => void;
  handleLoadActivePrescription: (showToastMsg?: boolean) => void;
  handleLoadActiveReferral: (showToastMsg?: boolean) => void;
  handleLoadActiveCertificate: (showToastMsg?: boolean) => void;
  handleStartNewDocument: () => void;
  handleSaveModelDirectly: () => void;
  setNewModelTitle: React.Dispatch<React.SetStateAction<string>>;
  setIsSaveModelModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsModelsDrawerOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

export const EditorTopActionsBar: React.FC<EditorTopActionsBarProps> = ({
  doctor,
  currentModel,
  isEditingModelTitle,
  setIsEditingModelTitle,
  tempModelTitle,
  setTempModelTitle,
  handleSaveCurrentModelTitle,
  saveStatus,
  lastSavedTime,
  isExportingPdf,
  savedTemplates,
  returnTabLabel = "Receitas",
  onNavigateBack,
  syncWithActivePrescription,
  handlePrint,
  handleDownloadPdf,
  handleLoadActivePrescription,
  handleLoadActiveReferral,
  handleLoadActiveCertificate,
  handleStartNewDocument,
  handleSaveModelDirectly,
  setNewModelTitle,
  setIsSaveModelModalOpen,
  setIsModelsDrawerOpen,
}) => {
  const [isActionsMenuOpen, setIsActionsMenuOpen] = useState(false);
  const rawMenuId = useId();
  const actionsMenuId = `editor-actions-menu-${rawMenuId.replace(/:/g, "")}`;
  const actionsTriggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const menuGroupRef = useRef<HTMLDivElement>(null);
  const enterMenuOnOpenRef = useRef(false);

  const supportsNativePopover =
    typeof HTMLElement !== "undefined" && Object.hasOwn(HTMLElement.prototype, "popover");

  const getMenuButtons = useCallback((): HTMLButtonElement[] => {
    const group = menuGroupRef.current;
    if (!group) return [];
    return Array.from(group.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
  }, []);

  const positionPopoverFallback = useCallback(() => {
    const el = popoverRef.current;
    const trigger = actionsTriggerRef.current;
    if (!el || !trigger || typeof window === "undefined") return;
    if (typeof CSS !== "undefined" && CSS.supports?.("position-area", "block-end")) return;

    const triggerRect = trigger.getBoundingClientRect();
    const menuRect = el.getBoundingClientRect();
    const menuWidth = menuRect.width || 248;
    const menuHeight = menuRect.height || 320;
    const fitsBelow = triggerRect.bottom + 6 + menuHeight <= window.innerHeight - 12;
    const top = fitsBelow ? triggerRect.bottom + 6 : Math.max(12, triggerRect.top - menuHeight - 6);
    const preferredLeft =
      window.innerWidth < 640 ? triggerRect.left : triggerRect.right - menuWidth;
    const left = Math.max(12, Math.min(preferredLeft, window.innerWidth - menuWidth - 12));
    el.style.top = `${Math.round(top)}px`;
    el.style.left = `${Math.round(left)}px`;
  }, []);

  const closeActionsMenu = useCallback(
    (restoreFocus = false) => {
      const el = popoverRef.current as
        | (HTMLDivElement & { hidePopover?: () => void; matches?: (sel: string) => boolean })
        | null;
      if (supportsNativePopover && el && typeof el.hidePopover === "function") {
        if (el.matches?.(":popover-open")) {
          el.hidePopover();
        }
      } else {
        setIsActionsMenuOpen(false);
      }
      if (restoreFocus) {
        actionsTriggerRef.current?.focus();
      }
    },
    [supportsNativePopover],
  );

  const openActionsMenu = useCallback(
    (enterFirstItem: boolean) => {
      enterMenuOnOpenRef.current = enterFirstItem;
      const el = popoverRef.current as
        | (HTMLDivElement & {
            showPopover?: (opts?: { source?: HTMLElement }) => void;
            hidePopover?: () => void;
            matches?: (sel: string) => boolean;
          })
        | null;
      if (supportsNativePopover && el && typeof el.showPopover === "function") {
        if (el.matches?.(":popover-open")) {
          if (enterFirstItem) getMenuButtons()[0]?.focus();
          return;
        }
        try {
          el.showPopover({ source: actionsTriggerRef.current ?? undefined });
        } catch {
          el.showPopover();
        }
        return;
      }
      setIsActionsMenuOpen(true);
    },
    [getMenuButtons, supportsNativePopover],
  );

  const toggleActionsMenu = useCallback(() => {
    const el = popoverRef.current as
      | (HTMLDivElement & { matches?: (sel: string) => boolean })
      | null;
    if (supportsNativePopover && el?.matches?.(":popover-open")) {
      closeActionsMenu(false);
    } else if (!supportsNativePopover && isActionsMenuOpen) {
      closeActionsMenu(false);
    } else {
      openActionsMenu(false);
    }
  }, [closeActionsMenu, isActionsMenuOpen, openActionsMenu, supportsNativePopover]);

  useEffect(() => {
    const el = popoverRef.current;
    if (!el || !supportsNativePopover) return;
    const handleToggle = (event: Event) => {
      const toggleEvent = event as Event & { newState?: string };
      const isOpen = toggleEvent.newState === "open";
      setIsActionsMenuOpen(isOpen);
      if (isOpen) {
        positionPopoverFallback();
        if (enterMenuOnOpenRef.current) {
          enterMenuOnOpenRef.current = false;
          getMenuButtons()[0]?.focus();
        }
      }
    };
    el.addEventListener("toggle", handleToggle);
    return () => el.removeEventListener("toggle", handleToggle);
  }, [getMenuButtons, positionPopoverFallback, supportsNativePopover]);

  useEffect(() => {
    void isActionsMenuOpen;
    const group = menuGroupRef.current;
    if (!group) return;
    const hasNativeFocusGroup =
      typeof HTMLElement !== "undefined" && Object.hasOwn(HTMLElement.prototype, "focusGroup");
    if (!hasNativeFocusGroup) {
      group.setAttribute("role", "menu");
      for (const btn of getMenuButtons()) {
        btn.setAttribute("role", "menuitem");
      }
    }
  }, [getMenuButtons, isActionsMenuOpen]);

  useEffect(() => {
    if (!isActionsMenuOpen || supportsNativePopover) return;
    positionPopoverFallback();
    if (enterMenuOnOpenRef.current) {
      enterMenuOnOpenRef.current = false;
      getMenuButtons()[0]?.focus();
    }
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        !actionsTriggerRef.current?.contains(target)
      ) {
        closeActionsMenu(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeActionsMenu(true);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    closeActionsMenu,
    getMenuButtons,
    isActionsMenuOpen,
    positionPopoverFallback,
    supportsNativePopover,
  ]);

  const handleMenuGroupKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeActionsMenu(true);
      return;
    }
    const hasNativeFocusGroup =
      typeof HTMLElement !== "undefined" && Object.hasOwn(HTMLElement.prototype, "focusGroup");
    if (hasNativeFocusGroup) return;
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const items = getMenuButtons();
    if (items.length === 0) return;
    const currentIndex = items.indexOf(document.activeElement as HTMLButtonElement);
    const nextIndex =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? items.length - 1
          : currentIndex < 0
            ? 0
            : (currentIndex + (event.key === "ArrowUp" ? -1 : 1) + items.length) % items.length;
    event.preventDefault();
    items[nextIndex]?.focus();
  };

  return (
    <div className="no-print bg-[var(--surface-card)] border border-[var(--hairline)] rounded-2xl px-2.5 py-2 sm:px-3.5 sm:py-2.5 shadow-[var(--elevation-low)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
      {/* Linha 1 (Mobile) / Esquerda (Desktop): Voltar + Título legível + Status */}
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 w-full sm:flex-1">
        {onNavigateBack && (
          <button
            type="button"
            onClick={() => {
              syncWithActivePrescription();
              if (getInternalNavDepth() >= 1 && typeof window !== "undefined" && window.history) {
                window.history.back();
                return;
              }
              onNavigateBack();
            }}
            className="touch-target btn-tactile-secondary min-h-[44px] min-w-[44px] px-2 sm:px-2.5 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
            title={`Sincronizar e voltar para ${returnTabLabel}`}
            aria-label={`Voltar para ${returnTabLabel}`}
          >
            <ChevronLeft className="w-4 h-4 text-[var(--ink-muted)]" />
            <span className="hidden md:inline">{returnTabLabel}</span>
          </button>
        )}

        {/* Título do Documento sem gaiola aninhada */}
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-[var(--surface-canvas)]/70 min-w-0 flex-1 sm:flex-initial sm:max-w-md">
          <LayoutTemplate className="w-3.5 h-3.5 text-[var(--ink-clinical)] shrink-0 hidden sm:inline" />
          {isEditingModelTitle ? (
            <div className="flex items-center gap-1 min-w-0 flex-1">
              <input
                id="editor-model-title-input"
                name="editorModelTitle"
                type="text"
                value={tempModelTitle}
                onChange={(e) => setTempModelTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSaveCurrentModelTitle();
                  if (e.key === "Escape") setIsEditingModelTitle(false);
                }}
                placeholder="Ex.: Receituário Clínico..."
                className="px-2 min-h-[44px] text-[13px] font-semibold rounded border border-[var(--border-control)] bg-[var(--surface-card)] text-[var(--ink-primary)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] flex-1 min-w-0 sm:w-48"
              />
              <button
                type="button"
                onClick={handleSaveCurrentModelTitle}
                className="touch-target btn-tactile-primary min-h-[44px] min-w-[44px] flex items-center justify-center p-0 shrink-0"
                title="Salvar título"
                aria-label="Salvar título do documento"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsEditingModelTitle(false)}
                className="touch-target btn-tactile-icon shrink-0"
                title="Cancelar"
                aria-label="Cancelar edição do título"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <h1 className="flex-1 min-w-0 m-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setTempModelTitle(currentModel.title);
                  setIsEditingModelTitle(true);
                }}
                className="touch-target min-h-[44px] w-full flex items-center gap-1.5 min-w-0 text-left cursor-pointer group focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none rounded px-1"
                title={`Documento: ${currentModel.title} (clique para renomear)`}
              >
                <span className="text-[14px] sm:text-[13px] font-semibold text-[var(--ink-primary)] truncate flex-1 min-w-0">
                  {currentModel.title}
                </span>
                <Pencil className="w-3.5 h-3.5 text-[var(--ink-muted)] group-hover:text-[var(--ink-primary)] shrink-0" />
              </button>
            </h1>
          )}

          {/* Status de Salvamento Compacto Integrado */}
          <span
            className="pl-1.5 border-l border-[var(--hairline)] flex items-center gap-1 text-xs text-[var(--ink-muted)] shrink-0"
            title={
              saveStatus === "saving"
                ? "Salvando alterações..."
                : saveStatus === "saved"
                  ? `Salvo localmente${lastSavedTime ? ` às ${lastSavedTime}` : ""}`
                  : "Edição em tempo real"
            }
          >
            {saveStatus === "saving" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--ink-muted)]" />
            ) : saveStatus === "saved" ? (
              <Check className="w-3.5 h-3.5 text-[var(--ink-clinical)]" />
            ) : (
              <Clock className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
            )}
            <span className="hidden xl:inline">
              {saveStatus === "saving"
                ? "Salvando..."
                : saveStatus === "saved"
                  ? `Salvo ${lastSavedTime ? `(${lastSavedTime})` : ""}`
                  : "Salvo"}
            </span>
          </span>
        </div>
      </div>

      {/* Linha 2 (Mobile) / Direita (Desktop): 4 ações proporcionais sem esmagar o título */}
      <div className="grid grid-cols-4 sm:flex sm:items-center gap-1.5 w-full sm:w-auto pt-2 border-t border-[var(--hairline)] sm:pt-0 sm:border-t-0 shrink-0">
        {/* Menu Unificado de Arquivo & Consulta (Popover viewport-aware) */}
        <button
          ref={actionsTriggerRef}
          id="btn-editor-actions-menu"
          type="button"
          aria-haspopup="menu"
          aria-expanded={isActionsMenuOpen}
          onClick={toggleActionsMenu}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              openActionsMenu(true);
            }
          }}
          className="editor-actions-trigger touch-target btn-tactile-secondary min-h-[44px] px-1.5 sm:px-2.5 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer shrink-0 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
          title="Carregar dados da consulta, salvar modelo ou criar documento em branco"
        >
          <FileText className="w-3.5 h-3.5 text-[var(--ink-clinical)] shrink-0" />
          <span className="sm:hidden">Arquivo</span>
          <span className="hidden sm:inline">Arquivo / Consulta</span>
          <Icon
            name="expand_more"
            size={14}
            className={`hidden sm:inline text-[var(--ink-muted)] transition-transform duration-150 ${isActionsMenuOpen ? "rotate-180" : ""}`}
          />
        </button>

        <div
          id={actionsMenuId}
          ref={popoverRef}
          {...(supportsNativePopover
            ? ({ popover: "auto" } as React.HTMLAttributes<HTMLDivElement>)
            : {})}
          className={`editor-actions-popover z-50 ${!supportsNativePopover && !isActionsMenuOpen ? "hidden" : ""}`}
        >
          <div
            ref={menuGroupRef}
            role="menu"
            {...({ focusgroup: "menu nomemory" } as React.HTMLAttributes<HTMLDivElement>)}
            aria-labelledby="btn-editor-actions-menu"
            onKeyDown={handleMenuGroupKeyDown}
            className="flex flex-col gap-0.5"
          >
            <div className="px-2.5 py-1 text-xs font-semibold text-[var(--ink-muted)]">
              Importar da consulta ativa
            </div>
            <button
              type="button"
              onClick={() => {
                handleLoadActivePrescription(true);
                closeActionsMenu(true);
              }}
              className="w-full min-h-[44px] text-left px-2.5 py-2 text-[13px] font-semibold rounded-xl hover:bg-[var(--surface-hover)] flex items-center gap-2 text-[var(--ink-primary)] cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
            >
              <Pill className="w-3.5 h-3.5 text-[var(--ink-clinical)] shrink-0" />
              <span>Carregar receita ativa</span>
            </button>
            <button
              type="button"
              onClick={() => {
                handleLoadActiveReferral(true);
                closeActionsMenu(true);
              }}
              className="w-full min-h-[44px] text-left px-2.5 py-2 text-[13px] font-semibold rounded-xl hover:bg-[var(--surface-hover)] flex items-center gap-2 text-[var(--ink-primary)] cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
            >
              <Stethoscope className="w-3.5 h-3.5 text-[var(--ink-clinical)] shrink-0" />
              <span>Carregar encaminhamento</span>
            </button>
            <button
              type="button"
              onClick={() => {
                handleLoadActiveCertificate(true);
                closeActionsMenu(true);
              }}
              className="w-full min-h-[44px] text-left px-2.5 py-2 text-[13px] font-semibold rounded-xl hover:bg-[var(--surface-hover)] flex items-center gap-2 text-[var(--ink-primary)] cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
            >
              <Award className="w-3.5 h-3.5 text-[var(--accent-amber)] shrink-0" />
              <span>Carregar atestado médico</span>
            </button>

            <hr className="border-t border-[var(--hairline)] my-1" />
            <div className="px-2.5 py-1 text-xs font-semibold text-[var(--ink-muted)]">
              Salvar e modelos
            </div>

            <button
              type="button"
              onClick={() => {
                handleSaveModelDirectly();
                closeActionsMenu(true);
              }}
              className="w-full min-h-[44px] text-left px-2.5 py-2 text-[13px] font-semibold rounded-xl hover:bg-[var(--surface-hover)] flex items-center gap-2 text-[var(--ink-primary)] cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
            >
              <Save className="w-3.5 h-3.5 text-[var(--ink-clinical)] shrink-0" />
              <span>Salvar na receita ativa</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setNewModelTitle(
                  currentModel.title !== "Documento Livre (Rascunho)"
                    ? `${currentModel.title} (Cópia)`
                    : "",
                );
                setIsSaveModelModalOpen(true);
                closeActionsMenu(false);
              }}
              className="w-full min-h-[44px] text-left px-2.5 py-2 text-[13px] font-semibold rounded-xl hover:bg-[var(--surface-hover)] flex items-center gap-2 text-[var(--ink-primary)] cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
            >
              <BookmarkPlus className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" />
              <span>Salvar como novo modelo...</span>
            </button>

            <hr className="border-t border-[var(--hairline)] my-1" />
            <button
              type="button"
              onClick={() => {
                handleStartNewDocument();
                closeActionsMenu(true);
              }}
              className="w-full min-h-[44px] text-left px-2.5 py-2 text-[13px] font-semibold rounded-xl hover:bg-[var(--surface-hover)] flex items-center gap-2 text-[var(--ink-secondary)] hover:text-[var(--status-danger)] cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--status-danger)] outline-none"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Novo documento em branco</span>
            </button>
          </div>
        </div>

        {/* Botão Biblioteca de Modelos */}
        <button
          type="button"
          onClick={() => setIsModelsDrawerOpen(true)}
          className="touch-target btn-tactile-secondary min-h-[44px] px-1.5 sm:px-2.5 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer shrink-0 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
          title="Abrir biblioteca de modelos clínicos e laudos salvos"
          aria-label="Abrir biblioteca de modelos"
        >
          <FolderOpen className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" />
          <span>Modelos</span>
          {savedTemplates.length > 0 && (
            <span className="hidden sm:inline-flex px-1.5 py-0.5 rounded-full bg-[var(--primary)] text-white text-[11px] font-bold leading-none clinical-tabular-nums">
              {savedTemplates.length}
            </span>
          )}
        </button>

        {/* Botão Baixar PDF */}
        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={isExportingPdf}
          aria-label="Baixar PDF"
          className="touch-target btn-tactile-secondary min-h-[44px] px-1.5 sm:px-3 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
          title="Baixar documento em PDF preservando rigorosamente a tipografia e o layout visual do editor"
        >
          {isExportingPdf ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--ink-muted)] shrink-0" />
          ) : (
            <Download className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" />
          )}
          <span>{isExportingPdf ? "..." : "PDF"}</span>
        </button>

        {/* Botão Primário Imprimir Folha A4 */}
        <button
          type="button"
          onClick={handlePrint}
          aria-label="Imprimir folha A4"
          className={`touch-target btn-tactile-primary min-h-[44px] px-1.5 sm:px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-[var(--shadow-control)] transition-transform duration-150 shrink-0 whitespace-nowrap ${
            !medicoConfigurado(doctor) ? "ring-1 ring-amber-400/50" : ""
          }`}
          title={
            medicoConfigurado(doctor)
              ? "Imprimir folha A4 milimétrica (Ctrl+P)"
              : "Clique para configurar o médico emitente e imprimir"
          }
        >
          <Printer className="w-3.5 h-3.5 shrink-0" />
          <span>Imprimir</span>
        </button>
      </div>
    </div>
  );
};
