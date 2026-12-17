import type React from "react";
import { useRef } from "react";
import {
  resolveTemplateScopeBadge,
  type TemplateScopeFilter,
} from "../../core/domain/templateScopeHelpers";
import { useModalAccessibility } from "../../hooks/useModalAccessibility";
import type { PrescriptionStyle, SavedDocument, WorkContext } from "../../types";
import {
  BookmarkPlus,
  Check,
  FileText,
  FolderOpen,
  LayoutTemplate,
  Pencil,
  Save,
  Search,
  Trash2,
  X,
} from "../Icon";
import { Badge } from "../ui/Badge";
import {
  EditorSaveModelAndStyleModals,
  EditorStylesDrawerTab,
  PRESET_STANDARD_MODELS,
} from "./EditorStylesTabAndSaveModals";
import {
  DEFAULT_PRESCRIPTION_STYLES,
  type PresetQuickTemplateType,
} from "./editorConfigAndFormatters";

export interface EditorModelsAndStylesDrawerProps {
  isModelsDrawerOpen: boolean;
  setIsModelsDrawerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  drawerTab: "padrao" | "salvos" | "estilos";
  setDrawerTab: React.Dispatch<React.SetStateAction<"padrao" | "salvos" | "estilos">>;
  savedTemplates: SavedDocument[];
  filteredSavedTemplates: SavedDocument[];
  templateSearch: string;
  setTemplateSearch: React.Dispatch<React.SetStateAction<string>>;
  applyPresetTemplate: (type: PresetQuickTemplateType) => void;
  currentModel: {
    id: string | null;
    title: string;
    isPreset: boolean;
  };
  setNewModelTitle: React.Dispatch<React.SetStateAction<string>>;
  setIsSaveModelModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  editingTemplateId: string | null;
  setEditingTemplateId: React.Dispatch<React.SetStateAction<string | null>>;
  editingTemplateTitle: string;
  setEditingTemplateTitle: React.Dispatch<React.SetStateAction<string>>;
  handleSaveRename: (id: string) => void;
  handleStartRename: (tpl: SavedDocument) => void;
  handleDeleteTemplate: (id: string, title: string) => void;
  handleApplyTemplate: (tpl: SavedDocument) => void;
  handleApplyStyle: (style: PrescriptionStyle) => void;
  isSaveModelModalOpen: boolean;
  handleSaveAsTemplate: (e: React.FormEvent) => void;
  newModelTitle: string;
  onOpenConfigModal?: (tab?: "doctor" | "contexts" | "sheet") => void;
  drawerScopeProps?: {
    activeContext: WorkContext | null;
    workContexts: WorkContext[];
    templateScopeFilter: TemplateScopeFilter;
    setTemplateScopeFilter: React.Dispatch<React.SetStateAction<TemplateScopeFilter>>;
    newModelScope: "global" | "clinic";
    setNewModelScope: React.Dispatch<React.SetStateAction<"global" | "clinic">>;
  };
}

export const EditorModelsAndStylesDrawer: React.FC<EditorModelsAndStylesDrawerProps> = ({
  isModelsDrawerOpen,
  setIsModelsDrawerOpen,
  drawerTab,
  setDrawerTab,
  savedTemplates,
  filteredSavedTemplates,
  templateSearch,
  setTemplateSearch,
  applyPresetTemplate,
  currentModel,
  setNewModelTitle,
  setIsSaveModelModalOpen,
  editingTemplateId,
  setEditingTemplateId,
  editingTemplateTitle,
  setEditingTemplateTitle,
  handleSaveRename,
  handleStartRename,
  handleDeleteTemplate,
  handleApplyTemplate,
  handleApplyStyle,
  isSaveModelModalOpen,
  handleSaveAsTemplate,
  newModelTitle,
  onOpenConfigModal,
  drawerScopeProps,
}) => {
  const drawerRef = useRef<HTMLDivElement>(null);

  useModalAccessibility({
    isOpen: isModelsDrawerOpen,
    onClose: () => setIsModelsDrawerOpen(false),
    containerRef: drawerRef,
  });

  return (
    <>
      {isModelsDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="editor-models-drawer-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsModelsDrawerOpen(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setIsModelsDrawerOpen(false);
          }}
          className="fixed inset-0 z-[60] overflow-hidden flex justify-end no-print cursor-pointer"
        >
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-[oklch(0.14_0.02_252/0.56)] transition-opacity pointer-events-none"
          />

          <div
            ref={drawerRef}
            className="relative w-full max-w-md bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-[var(--elevation-high)] border-l border-[var(--hairline)] flex flex-col h-full z-10 animate-tab-fade cursor-default"
          >
            <div className="p-3.5 sm:p-4 border-b border-[var(--hairline)] flex items-center justify-between">
              <div>
                <h2
                  id="editor-models-drawer-title"
                  className="text-sm font-semibold flex items-center gap-2"
                >
                  <FolderOpen size={18} className="text-[var(--accent-amber)]" />
                  <span>Modelos & Estilos</span>
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  Modelos de referência, templates salvos e formatos rápidos
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModelsDrawerOpen(false)}
                aria-label="Fechar modelos e estilos"
                className="touch-target w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--surface-hover)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              role="tablist"
              aria-label="Categorias de modelos e estilos"
              onKeyDown={(e) => {
                const order: Array<"padrao" | "salvos" | "estilos"> = [
                  "padrao",
                  "salvos",
                  "estilos",
                ];
                const currentIdx = order.indexOf(drawerTab);
                let nextIdx = -1;
                if (e.key === "ArrowRight") nextIdx = (currentIdx + 1) % order.length;
                else if (e.key === "ArrowLeft")
                  nextIdx = (currentIdx - 1 + order.length) % order.length;
                else if (e.key === "Home") nextIdx = 0;
                else if (e.key === "End") nextIdx = order.length - 1;
                if (nextIdx >= 0) {
                  e.preventDefault();
                  setDrawerTab(order[nextIdx]);
                  const tabs = e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
                  tabs[nextIdx]?.focus();
                }
              }}
              className="grid grid-cols-3 p-1.5 bg-[var(--surface-canvas)] border-b border-[var(--hairline)] gap-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === "padrao"}
                tabIndex={drawerTab === "padrao" ? 0 : -1}
                onClick={() => setDrawerTab("padrao")}
                className={`min-h-[44px] py-2 px-1 text-center text-xs font-bold rounded-xl transition-[background-color,color,border-color] duration-150 cursor-pointer flex items-center justify-center gap-1 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none border-b-2 ${
                  drawerTab === "padrao"
                    ? "bg-[var(--primary)] text-white border-white/40 shadow-[var(--shadow-control)]"
                    : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-hover)]"
                }`}
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">Padrão</span>
                <span className="hidden sm:inline truncate">Modelos Padrão</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === "salvos"}
                tabIndex={drawerTab === "salvos" ? 0 : -1}
                onClick={() => setDrawerTab("salvos")}
                className={`min-h-[44px] py-2 px-1 text-center text-xs font-bold rounded-xl transition-[background-color,color,border-color] duration-150 cursor-pointer flex items-center justify-center gap-1 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none border-b-2 ${
                  drawerTab === "salvos"
                    ? "bg-[var(--primary)] text-white border-white/40 shadow-[var(--shadow-control)]"
                    : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-hover)]"
                }`}
              >
                <Save className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden clinical-tabular-nums">
                  Salvos ({filteredSavedTemplates.length})
                </span>
                <span className="hidden sm:inline truncate clinical-tabular-nums">
                  Meus Modelos ({filteredSavedTemplates.length})
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === "estilos"}
                tabIndex={drawerTab === "estilos" ? 0 : -1}
                onClick={() => setDrawerTab("estilos")}
                className={`min-h-[44px] py-2 px-1 text-center text-xs font-bold rounded-xl transition-[background-color,color,border-color] duration-150 cursor-pointer flex items-center justify-center gap-1 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none border-b-2 ${
                  drawerTab === "estilos"
                    ? "bg-[var(--primary)] text-white border-white/40 shadow-[var(--shadow-control)]"
                    : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-hover)]"
                }`}
              >
                <LayoutTemplate className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Estilos ({DEFAULT_PRESCRIPTION_STYLES.length})</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-4 custom-scrollbar">
              {drawerTab === "padrao" && (
                <div className="space-y-3">
                  <div className="relative mb-2">
                    <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      name="presetTemplateSearch"
                      type="text"
                      value={templateSearch}
                      onChange={(e) => setTemplateSearch(e.target.value)}
                      placeholder="Ex.: Relatório médico, atestado, encaminhamento..."
                      aria-label="Buscar modelo padrão"
                      className="w-full min-h-[44px] pl-9 pr-3 py-2 text-xs rounded-xl border border-[var(--border-control)] bg-[var(--surface-card-lit)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] transition"
                    />
                  </div>

                  {PRESET_STANDARD_MODELS.filter(
                    (m) =>
                      !templateSearch ||
                      m.title.toLowerCase().includes(templateSearch.toLowerCase()) ||
                      m.desc.toLowerCase().includes(templateSearch.toLowerCase()),
                  ).map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl border border-[var(--hairline)] bg-[var(--surface-card)] hover:border-[var(--border-control)] transition flex flex-col gap-1.5 shadow-[var(--elevation-low)]"
                    >
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge tone={item.badgeTone}>{item.badge}</Badge>
                        <h4 className="text-xs font-bold text-[var(--ink-primary)]">
                          {item.title}
                        </h4>
                      </div>
                      <p className="text-xs text-[var(--ink-muted)] leading-relaxed">{item.desc}</p>
                      <div className="pt-1.5 border-t border-[var(--hairline)] flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => applyPresetTemplate(item.id)}
                          className="min-h-[44px] text-xs font-bold text-[var(--ink-clinical)] hover:underline flex items-center gap-1 cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none rounded-md px-1 py-0.5"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Carregar e Personalizar</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {drawerTab === "salvos" && (
                <div className="space-y-3">
                  <div className="flex flex-col gap-2">
                    <div className="relative">
                      <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        name="savedTemplateSearch"
                        type="text"
                        value={templateSearch}
                        onChange={(e) => setTemplateSearch(e.target.value)}
                        placeholder="Ex.: Laudo cardiológico, parecer padrão..."
                        aria-label="Buscar em meus modelos salvos"
                        className="w-full min-h-[44px] pl-9 pr-3 py-2 text-xs rounded-xl border border-[var(--border-control)] bg-[var(--surface-card-lit)] text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] transition"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setIsModelsDrawerOpen(false);
                        setNewModelTitle(
                          currentModel.title !== "Documento Livre (Rascunho)"
                            ? currentModel.title
                            : "",
                        );
                        setIsSaveModelModalOpen(true);
                      }}
                      className="btn-tactile-primary w-full min-h-[44px] py-2 px-3 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
                    >
                      <BookmarkPlus className="w-4 h-4" />
                      <span>Salvar Documento Atual como Modelo</span>
                    </button>

                    {drawerScopeProps && (
                      <fieldset
                        className="border-0 p-0 m-0 flex flex-wrap items-center gap-1.5"
                        aria-label="Filtrar modelos do editor por local"
                      >
                        {(
                          [
                            { id: "all", label: "Todos" },
                            {
                              id: "clinic",
                              label: drawerScopeProps.activeContext
                                ? `Clínica (${drawerScopeProps.activeContext.clinicName || drawerScopeProps.activeContext.name})`
                                : "Da clínica",
                            },
                            { id: "global", label: "Globais" },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={drawerScopeProps.templateScopeFilter === opt.id}
                            disabled={opt.id === "clinic" && !drawerScopeProps.activeContext}
                            onClick={() => drawerScopeProps.setTemplateScopeFilter(opt.id)}
                            className={`min-h-[44px] px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40 ${drawerScopeProps.templateScopeFilter === opt.id ? "nav-segmented-pill-active font-bold" : "btn-tactile-secondary"}`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </fieldset>
                    )}
                  </div>

                  {filteredSavedTemplates.length === 0 ? (
                    <div className="p-4 rounded-xl bg-[var(--surface-card-lit)] border border-[var(--hairline)] text-center text-xs text-[var(--ink-muted)]">
                      {templateSearch ? (
                        "Nenhum modelo encontrado para esta busca."
                      ) : (
                        <>
                          <BookmarkPlus className="w-6 h-6 mx-auto mb-1.5 text-[var(--ink-muted)] opacity-60" />
                          <p className="font-medium">Nenhum modelo personalizado salvo ainda.</p>
                          <p className="text-xs mt-1 opacity-80">
                            Clique no botão acima para salvar a folha atual como um modelo
                            reutilizável.
                          </p>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredSavedTemplates.map((tpl) => (
                        <div
                          key={tpl.id}
                          className="p-3 rounded-xl border border-[var(--hairline)] bg-[var(--surface-card)] hover:border-[var(--border-control)] transition flex flex-col gap-2 group shadow-[var(--elevation-low)]"
                        >
                          {editingTemplateId === tpl.id ? (
                            <div className="flex items-center gap-2">
                              <input
                                name="renameTemplateTitle"
                                type="text"
                                value={editingTemplateTitle}
                                onChange={(e) => setEditingTemplateTitle(e.target.value)}
                                aria-label="Editar título do modelo"
                                className="flex-1 min-h-[44px] px-2.5 py-1 text-xs rounded-lg border border-[var(--border-control)] bg-[var(--surface-card-lit)] text-[var(--ink-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveRename(tpl.id)}
                                aria-label="Salvar novo título"
                                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-[var(--clinical)] text-white text-xs hover:bg-[var(--clinical-hover)] cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none transition"
                                title="Salvar novo título"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingTemplateId(null)}
                                aria-label="Cancelar edição do título"
                                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[var(--border-control)] text-xs hover:bg-[var(--surface-hover)] cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none transition"
                                title="Cancelar"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <h4 className="text-xs font-bold text-[var(--ink-primary)] group-hover:text-[var(--ink-clinical)] transition-colors">
                                    {tpl.title}
                                  </h4>
                                  {drawerScopeProps && (
                                    <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[var(--surface-inset)] text-[var(--ink-secondary)] border border-[var(--hairline)]">
                                      {
                                        resolveTemplateScopeBadge(
                                          tpl,
                                          drawerScopeProps.workContexts,
                                          drawerScopeProps.activeContext?.id,
                                        ).label
                                      }
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)] mt-0.5">
                                  <span>
                                    {new Date(tpl.updatedAt).toLocaleDateString("pt-BR")} às{" "}
                                    {new Date(tpl.updatedAt).toLocaleTimeString("pt-BR", {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleStartRename(tpl)}
                                  aria-label="Renomear modelo"
                                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-[var(--surface-hover)] text-[var(--ink-muted)] hover:text-[var(--ink-clinical)] cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none transition"
                                  title="Renomear modelo"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTemplate(tpl.id, tpl.title)}
                                  aria-label="Excluir modelo"
                                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-[var(--surface-hover)] text-[var(--ink-muted)] hover:text-[var(--status-danger)] cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--status-danger)] outline-none transition"
                                  title="Excluir modelo"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          )}

                          <div className="pt-2 border-t border-[var(--hairline)] flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => handleApplyTemplate(tpl)}
                              className="min-h-[44px] text-xs font-bold text-[var(--ink-clinical)] hover:underline flex items-center gap-1 cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none rounded-md px-1 py-0.5"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Carregar e Editar na Folha</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {drawerTab === "estilos" && (
                <EditorStylesDrawerTab
                  setIsModelsDrawerOpen={setIsModelsDrawerOpen}
                  handleApplyStyle={handleApplyStyle}
                  onOpenConfigModal={onOpenConfigModal}
                />
              )}
            </div>
          </div>
        </div>
      )}

      <EditorSaveModelAndStyleModals
        isSaveModelModalOpen={isSaveModelModalOpen}
        setIsSaveModelModalOpen={setIsSaveModelModalOpen}
        handleSaveAsTemplate={handleSaveAsTemplate}
        newModelTitle={newModelTitle}
        setNewModelTitle={setNewModelTitle}
        activeContext={drawerScopeProps?.activeContext}
        newModelScope={drawerScopeProps?.newModelScope}
        setNewModelScope={drawerScopeProps?.setNewModelScope}
      />
    </>
  );
};
