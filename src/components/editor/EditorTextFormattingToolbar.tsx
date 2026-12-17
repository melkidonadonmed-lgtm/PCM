import type { Editor } from "@tiptap/react";
import type React from "react";
import { useEffect, useRef } from "react";
import type { DocumentViaLayout, PrescriptionItem } from "../../types";
import type { RegimeReceita } from "../../utils/isSpecialControlOrAntibiotic";
import { AvisoNotificacaoReceita } from "../AvisoNotificacaoReceita";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Icon,
  Italic,
  List,
  ListOrdered,
  Redo,
  ShieldCheck,
  Underline as UnderlineIcon,
  Undo,
} from "../Icon";
import { isEditorReady, RECEITA_NO_EDITOR } from "./editorConfigAndFormatters";

export interface EditorTextFormattingToolbarProps {
  editor: Editor | null;
  baseFontSize: number;
  setBaseFontSize: React.Dispatch<React.SetStateAction<number>>;
  regimesNaConsulta: RegimeReceita[];
  activeLoadedRecipeType: RegimeReceita | null;
  itensPorRegime: Record<RegimeReceita, PrescriptionItem[]>;
  handleLoadActivePrescription: (
    showToastMsg?: boolean,
    targetMode?: "auto" | RegimeReceita,
  ) => void;
  viaLayout?: DocumentViaLayout;
  isSheetConfigOpen?: boolean;
  onToggleSheetConfig?: () => void;
  compactPreviewOnly?: boolean;
}

export const EditorTextFormattingToolbar: React.FC<EditorTextFormattingToolbarProps> = ({
  editor,
  baseFontSize,
  setBaseFontSize,
  regimesNaConsulta,
  activeLoadedRecipeType,
  itensPorRegime,
  handleLoadActivePrescription,
  viaLayout = "1-via",
  isSheetConfigOpen = false,
  onToggleSheetConfig,
  compactPreviewOnly = false,
}) => {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const startSentinelRef = useRef<HTMLSpanElement>(null);
  const endSentinelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || compactPreviewOnly) return;

    const cleanups: Array<() => void> = [];

    // 1. Scrollability affordance fallback when scroll-driven animations are unsupported
    const supportsScrollTimeline =
      typeof CSS !== "undefined" && CSS.supports?.("animation-timeline", "scroll()");
    if (!supportsScrollTimeline && typeof IntersectionObserver !== "undefined") {
      const startEl = startSentinelRef.current;
      const endEl = endSentinelRef.current;
      if (startEl && endEl) {
        const observer = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.target === startEl) {
                scroller.classList.toggle("more-start", !entry.isIntersecting);
              } else if (entry.target === endEl) {
                scroller.classList.toggle("more-end", !entry.isIntersecting);
              }
            }
          },
          { root: scroller, threshold: 0.99 },
        );
        observer.observe(startEl);
        observer.observe(endEl);
        cleanups.push(() => observer.disconnect());
      }
    }

    // 2. Roving tabindex fallback when native focusgroup is unsupported
    const supportsFocusGroup =
      typeof HTMLElement !== "undefined" && Object.hasOwn(HTMLElement.prototype, "focusGroup");
    if (!supportsFocusGroup) {
      const getItems = () =>
        Array.from(scroller.querySelectorAll<HTMLElement>("button, select")).filter(
          (el) => el.offsetParent !== null,
        );
      const items = getItems();
      const currentTabIndex = items.find((el) => el.tabIndex === 0);
      items.forEach((el, idx) => {
        el.tabIndex = currentTabIndex ? (el === currentTabIndex ? 0 : -1) : idx === 0 ? 0 : -1;
      });

      const handleFocusIn = (event: FocusEvent) => {
        const target = event.target as HTMLElement | null;
        if (!target) return;
        const currentItems = getItems();
        if (!currentItems.includes(target)) return;
        for (const item of currentItems) {
          item.tabIndex = item === target ? 0 : -1;
        }
      };

      const handleKeyDown = (event: KeyboardEvent) => {
        if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
        const activeEl = document.activeElement as HTMLElement | null;
        if (
          activeEl?.tagName === "SELECT" &&
          (event.key === "ArrowLeft" || event.key === "ArrowRight")
        ) {
          // Allow left/right arrow navigation across toolbar items when not inside native select popup
        }
        const currentItems = getItems();
        const currentIdx = activeEl ? currentItems.indexOf(activeEl) : -1;
        if (currentIdx < 0) return;

        const isRtl =
          typeof getComputedStyle === "function" && getComputedStyle(scroller).direction === "rtl";
        let nextIdx = currentIdx;
        if (event.key === "Home") {
          nextIdx = 0;
        } else if (event.key === "End") {
          nextIdx = currentItems.length - 1;
        } else {
          const step = event.key === "ArrowRight" ? (isRtl ? -1 : 1) : isRtl ? 1 : -1;
          nextIdx = (currentIdx + step + currentItems.length) % currentItems.length;
        }
        event.preventDefault();
        const nextItem = currentItems[nextIdx];
        if (nextItem) {
          for (const item of currentItems) {
            item.tabIndex = item === nextItem ? 0 : -1;
          }
          nextItem.focus();
        }
      };

      scroller.addEventListener("focusin", handleFocusIn);
      scroller.addEventListener("keydown", handleKeyDown);
      cleanups.push(() => {
        scroller.removeEventListener("focusin", handleFocusIn);
        scroller.removeEventListener("keydown", handleKeyDown);
      });
    }

    return () => {
      for (const cleanup of cleanups) cleanup();
    };
  }, [compactPreviewOnly]);

  const readyEditor = isEditorReady(editor) ? editor : null;
  const canUndo = Boolean(readyEditor?.can().undo());
  const canRedo = Boolean(readyEditor?.can().redo());

  return (
    <>
      {/* BARRA UNIFICADA ESTILO GOOGLE DOCS: gatilho fixo + trilha rolável com fade no mobile */}
      <div className="no-print sticky top-16 sm:top-18 z-30 min-w-0 max-w-full overflow-hidden rounded-2xl px-2 py-1.5 sm:px-3 sm:py-2 border shadow-[var(--elevation-low)] bg-[var(--surface-card)] border-[var(--hairline)] text-[var(--ink-primary)] flex items-center gap-1.5 lg:flex-wrap">
        {/* Gatilho Retrátil de Configuração da Folha & Timbrado (sempre visível) */}
        {onToggleSheetConfig && (
          <>
            <button
              id="btn-toggle-sheet-config"
              type="button"
              aria-expanded={isSheetConfigOpen}
              onClick={onToggleSheetConfig}
              className={`touch-target min-h-[44px] px-2.5 text-xs flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
                isSheetConfigOpen ? "nav-segmented-pill-active font-bold" : "btn-tactile-secondary"
              }`}
              title="Abrir ou recolher ajustes de página, orientação, 1/2 vias, cabeçalho, logotipos e marca d'água"
            >
              <Icon
                name="tune"
                size={15}
                className={`shrink-0 ${isSheetConfigOpen ? "text-[var(--ink-clinical)]" : "text-[var(--ink-muted)]"}`}
              />
              <span className="sm:hidden">Folha</span>
              <span className="hidden sm:inline">Folha &amp; Timbrado</span>
              <span
                className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-[6px] clinical-tabular-nums border border-[var(--hairline)] ${
                  isSheetConfigOpen
                    ? "bg-[var(--surface-chip-muted)] text-[var(--ink-primary)]"
                    : "bg-[var(--surface-chip-muted)] text-[var(--ink-secondary)]"
                }`}
              >
                {viaLayout === "2-vias" ? "2 Vias" : "1 Via"}
              </span>
              <Icon
                name="expand_more"
                size={15}
                className={`transition-transform duration-150 ${isSheetConfigOpen ? "rotate-180" : ""}`}
              />
            </button>
            {!compactPreviewOnly && (
              <hr
                aria-orientation="vertical"
                className="border-0 m-0 h-5 w-px bg-[var(--hairline)] shrink-0"
              />
            )}
          </>
        )}

        {compactPreviewOnly ? (
          <span className="text-[13px] text-[var(--ink-secondary)] truncate">
            Visualização da folha física A4 para conferência, impressão e PDF.
          </span>
        ) : (
          <div
            ref={scrollerRef}
            role="toolbar"
            aria-label="Formatação de texto"
            {...({ focusgroup: "toolbar wrap" } as React.HTMLAttributes<HTMLDivElement>)}
            className="editor-toolbar editor-toolbar-scroller flex-1 min-w-0 flex items-center gap-1 flex-nowrap lg:flex-wrap lg:overflow-visible touch-pan-x"
          >
            <span
              ref={startSentinelRef}
              aria-hidden="true"
              className="w-px h-4 shrink-0 pointer-events-none lg:hidden"
            />

            {/* Desfazer / Refazer logo no início */}
            <fieldset
              aria-label="Histórico"
              className="border-0 p-0 m-0 flex items-center gap-1 shrink-0"
            >
              <button
                type="button"
                aria-disabled={!canUndo}
                onClick={() => {
                  if (!canUndo) return;
                  readyEditor?.chain().focus().undo().run();
                }}
                className="touch-target btn-tactile-toolbar min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-1.5 aria-disabled:opacity-30 aria-disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none shrink-0"
                title="Desfazer (Ctrl+Z)"
                aria-label="Desfazer"
              >
                <Undo className="w-4 h-4" />
              </button>

              <button
                type="button"
                aria-disabled={!canRedo}
                onClick={() => {
                  if (!canRedo) return;
                  readyEditor?.chain().focus().redo().run();
                }}
                className="touch-target btn-tactile-toolbar min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-1.5 aria-disabled:opacity-30 aria-disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none shrink-0"
                title="Refazer (Ctrl+Y)"
                aria-label="Refazer"
              >
                <Redo className="w-4 h-4" />
              </button>
            </fieldset>

            <hr
              aria-orientation="vertical"
              className="border-0 m-0 h-5 w-px bg-[var(--hairline)] mx-0.5 shrink-0"
            />

            {/* Formatação básica logo em seguida (Negrito, Itálico, Sublinhado acessíveis no mobile) */}
            <fieldset
              aria-label="Ênfase"
              className="border-0 p-0 m-0 flex items-center gap-1 shrink-0"
            >
              <button
                type="button"
                aria-pressed={Boolean(readyEditor?.isActive("bold"))}
                aria-disabled={!readyEditor}
                onClick={() => readyEditor?.chain().focus().toggleBold().run()}
                className="touch-target btn-tactile-toolbar min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-1.5 shrink-0 aria-disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
                title="Negrito (Ctrl+B)"
                aria-label="Negrito"
              >
                <Bold className="w-4 h-4" />
              </button>

              <button
                type="button"
                aria-pressed={Boolean(readyEditor?.isActive("italic"))}
                aria-disabled={!readyEditor}
                onClick={() => readyEditor?.chain().focus().toggleItalic().run()}
                className="touch-target btn-tactile-toolbar min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-1.5 shrink-0 aria-disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
                title="Itálico (Ctrl+I)"
                aria-label="Itálico"
              >
                <Italic className="w-4 h-4" />
              </button>

              <button
                type="button"
                aria-pressed={Boolean(readyEditor?.isActive("underline"))}
                aria-disabled={!readyEditor}
                onClick={() => readyEditor?.chain().focus().toggleMark("underline").run()}
                className="touch-target btn-tactile-toolbar min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-1.5 shrink-0 aria-disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
                title="Sublinhado (Ctrl+U)"
                aria-label="Sublinhado"
              >
                <UnderlineIcon className="w-4 h-4" />
              </button>
            </fieldset>

            <hr
              aria-orientation="vertical"
              className="border-0 m-0 h-5 w-px bg-[var(--hairline)] mx-0.5 shrink-0"
            />

            {/* Estilo do Parágrafo / Título + Tamanho da Fonte */}
            <fieldset
              aria-label="Estilo e tamanho"
              className="border-0 p-0 m-0 flex items-center gap-1 shrink-0"
            >
              <div className="relative inline-flex items-center shrink-0">
                <select
                  value={
                    readyEditor?.isActive("heading", { level: 1 })
                      ? "h1"
                      : readyEditor?.isActive("heading", { level: 2 })
                        ? "h2"
                        : readyEditor?.isActive("heading", { level: 3 })
                          ? "h3"
                          : "p"
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "p") readyEditor?.chain().focus().setParagraph().run();
                    else if (val === "h1")
                      readyEditor?.chain().focus().toggleHeading({ level: 1 }).run();
                    else if (val === "h2")
                      readyEditor?.chain().focus().toggleHeading({ level: 2 }).run();
                    else if (val === "h3")
                      readyEditor?.chain().focus().toggleHeading({ level: 3 }).run();
                  }}
                  className="tactile-input pcm-select appearance-none h-11 min-h-[44px] min-w-[44px] pl-3 pr-7 rounded-[10px] border border-[var(--border-control)] text-xs font-semibold text-[var(--ink-primary)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] leading-none"
                  title="Estilo de texto (Parágrafo ou Título)"
                  id="editor-block-style-select"
                  name="editorBlockStyle"
                  aria-label="Estilo de texto"
                >
                  <option className="bg-[var(--surface-card)] text-[var(--ink-primary)]" value="p">
                    Normal
                  </option>
                  <option className="bg-[var(--surface-card)] text-[var(--ink-primary)]" value="h1">
                    Título 1
                  </option>
                  <option className="bg-[var(--surface-card)] text-[var(--ink-primary)]" value="h2">
                    Título 2
                  </option>
                  <option className="bg-[var(--surface-card)] text-[var(--ink-primary)]" value="h3">
                    Título 3
                  </option>
                </select>
                <Icon
                  name="expand_more"
                  size={15}
                  className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]"
                />
              </div>

              <div className="flex items-center h-11 rounded-[10px] bg-[var(--surface-card-lit)] border border-[var(--border-control)] px-0.5 text-xs shrink-0">
                <button
                  type="button"
                  onClick={() => setBaseFontSize((prev) => Math.max(8, prev - 1))}
                  className="touch-target btn-tactile-toolbar h-10 min-h-[44px] min-w-[44px] flex items-center justify-center font-bold text-sm focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none text-[var(--ink-primary)]"
                  title="Diminuir tamanho da fonte da folha (A-)"
                  aria-label="Diminuir fonte"
                >
                  −
                </button>
                <select
                  value={baseFontSize}
                  onChange={(e) => setBaseFontSize(Number(e.target.value))}
                  className="pcm-select appearance-none bg-transparent text-[var(--ink-primary)] px-2 h-11 min-h-[44px] min-w-[44px] leading-none font-bold text-center text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] rounded-[8px] cursor-pointer clinical-tabular-nums"
                  title="Tamanho da fonte em pontos (pt)"
                  id="editor-font-size-select"
                  name="editorFontSize"
                  aria-label="Tamanho da fonte em pontos (pt)"
                >
                  {Array.from(new Set([8, 9, 10, 11, 12, 13, 14, 16, 18, 20, 24, 28, baseFontSize]))
                    .sort((a, b) => a - b)
                    .map((sz) => (
                      <option
                        className="bg-[var(--surface-card)] text-[var(--ink-primary)]"
                        key={sz}
                        value={sz}
                      >
                        {sz} pt
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  onClick={() => setBaseFontSize((prev) => Math.min(32, prev + 1))}
                  className="touch-target btn-tactile-toolbar min-h-[44px] min-w-[44px] flex items-center justify-center font-bold text-sm focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none text-[var(--ink-primary)]"
                  title="Aumentar tamanho da fonte da folha (A+)"
                  aria-label="Aumentar fonte"
                >
                  <Icon name="add" size={14} />
                </button>
              </div>
            </fieldset>

            <hr
              aria-orientation="vertical"
              className="border-0 m-0 h-5 w-px bg-[var(--hairline)] mx-0.5 shrink-0"
            />

            {/* Alinhamento de Texto */}
            <fieldset
              aria-label="Alinhamento"
              className="border-0 p-0 m-0 flex items-center gap-1 shrink-0"
            >
              <button
                type="button"
                aria-pressed={Boolean(readyEditor?.isActive({ textAlign: "left" }))}
                onClick={() => readyEditor?.chain().focus().setTextAlign("left").run()}
                className="touch-target btn-tactile-toolbar min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-1.5 shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
                title="Alinhar à Esquerda"
                aria-label="Alinhar à Esquerda"
              >
                <AlignLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                aria-pressed={Boolean(readyEditor?.isActive({ textAlign: "center" }))}
                onClick={() => readyEditor?.chain().focus().setTextAlign("center").run()}
                className="touch-target btn-tactile-toolbar min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-1.5 shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
                title="Centralizar"
                aria-label="Centralizar"
              >
                <AlignCenter className="w-4 h-4" />
              </button>

              <button
                type="button"
                aria-pressed={Boolean(readyEditor?.isActive({ textAlign: "right" }))}
                onClick={() => readyEditor?.chain().focus().setTextAlign("right").run()}
                className="touch-target btn-tactile-toolbar min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-1.5 shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
                title="Alinhar à Direita"
                aria-label="Alinhar à Direita"
              >
                <AlignRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                aria-pressed={Boolean(readyEditor?.isActive({ textAlign: "justify" }))}
                onClick={() => readyEditor?.chain().focus().setTextAlign("justify").run()}
                className="touch-target btn-tactile-toolbar min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-1.5 shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
                title="Justificar"
                aria-label="Justificar"
              >
                <AlignJustify className="w-4 h-4" />
              </button>
            </fieldset>

            <hr
              aria-orientation="vertical"
              className="border-0 m-0 h-5 w-px bg-[var(--hairline)] mx-0.5 shrink-0"
            />

            {/* Listas */}
            <fieldset
              aria-label="Listas"
              className="border-0 p-0 m-0 flex items-center gap-1 shrink-0"
            >
              <button
                type="button"
                aria-pressed={Boolean(readyEditor?.isActive("bulletList"))}
                onClick={() => readyEditor?.chain().focus().toggleBulletList().run()}
                className="touch-target btn-tactile-toolbar min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-1.5 shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
                title="Lista com Marcadores"
                aria-label="Lista com Marcadores"
              >
                <List className="w-4 h-4" />
              </button>

              <button
                type="button"
                aria-pressed={Boolean(readyEditor?.isActive("orderedList"))}
                onClick={() => readyEditor?.chain().focus().toggleOrderedList().run()}
                className="touch-target btn-tactile-toolbar min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-1.5 shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
                title="Lista Numerada"
                aria-label="Lista Numerada"
              >
                <ListOrdered className="w-4 h-4" />
              </button>
            </fieldset>

            <span
              ref={endSentinelRef}
              aria-hidden="true"
              className="w-px h-4 shrink-0 pointer-events-none lg:hidden"
            />
          </div>
        )}
      </div>

      {/* SELETOR RÁPIDO ENTRE RECEITAS QUANDO HOUVER ITENS SIMPLES E ESPECIAIS NA MESMA CONSULTA */}
      {regimesNaConsulta.length > 1 && (
        <div className="no-print px-3.5 py-2.5 rounded-[12px] bg-[var(--surface-card)] border border-[var(--hairline)] border-l-[3px] border-l-[var(--accent-amber)] flex flex-col sm:flex-row items-center justify-between gap-3 shadow-[var(--elevation-low)]">
          <div className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
            <ShieldCheck className="w-4 h-4 text-[var(--accent-amber)] shrink-0" />
            <div>
              <span className="font-semibold text-[var(--ink-primary)]">Receitas separadas:</span>
              <span className="ml-1 text-xs">
                esta consulta gera {regimesNaConsulta.length} receitas. Escolha a folha:
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            {regimesNaConsulta.map((regime) => (
              <button
                key={regime}
                type="button"
                onClick={() => handleLoadActivePrescription(true, regime)}
                aria-pressed={activeLoadedRecipeType === regime}
                className={`touch-target flex-1 sm:flex-initial min-h-[44px] px-3 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  activeLoadedRecipeType === regime
                    ? "nav-segmented-pill-active font-bold"
                    : "btn-tactile-secondary"
                }`}
              >
                <span>
                  {RECEITA_NO_EDITOR[regime].botao} ({itensPorRegime[regime].length})
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Controlados que exigem Notificação de Receita em talonário específico (aviso de tela, fora da folha) */}
      {activeLoadedRecipeType === "controle_especial" && (
        <AvisoNotificacaoReceita items={itensPorRegime.controle_especial} />
      )}
    </>
  );
};
