import type React from "react";
import type { SusDocumentId, SusDocumentItem } from "../../types";
import { Icon } from "../Icon";

interface SusCatalogListViewProps {
  darkMode: boolean;
  selectedCategory: string;
  searchTerm: string;
  selectedDocIds: SusDocumentId[];
  filteredCatalog: SusDocumentItem[];
  onSelectCategory: (category: string) => void;
  onSearchTermChange: (term: string) => void;
  onToggleDocSelection: (id: SusDocumentId) => void;
  onStartFillingSingle: (id: SusDocumentId) => void;
  onStartFillingMultiple: () => void;
}

export const SusCatalogListView: React.FC<SusCatalogListViewProps> = ({
  selectedCategory,
  searchTerm,
  selectedDocIds,
  filteredCatalog,
  onSelectCategory,
  onSearchTermChange,
  onToggleDocSelection,
  onStartFillingSingle,
  onStartFillingMultiple,
}) => {
  return (
    <div className="flex flex-col gap-3">
      {/* Barra Compacta de Filtros, Busca e Ações SUS */}
      <div className="cq-card card-surface surface-card-minimal p-3.5 sm:p-4 rounded-2xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          {/* Categorias em Pílulas Compactas */}
          <div className="flex items-center gap-1.5 overflow-x-auto lg:flex-wrap lg:overflow-visible scrollbar-none py-0.5">
            {[
              { id: "todos", label: "Todos (9)" },
              { id: "apac", label: "APAC (2)" },
              { id: "sisreg", label: "SISREG (1)" },
              { id: "lme", label: "LME Alto Custo (1)" },
              { id: "siscan", label: "SISCAN (3)" },
              { id: "gal", label: "GAL / LACEN (2)" },
            ].map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectCategory(cat.id)}
                  className={`touch-target text-xs px-3 py-1.5 min-h-[44px] inline-flex items-center rounded-[10px] shrink-0 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none clinical-tabular-nums ${
                    isSelected ? "pill-tactile-active" : "chip-neutral"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Busca + Central A4 Vetorial + Ação em Lote */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="relative flex-1 min-w-[200px] sm:w-56">
              <Icon
                name="search"
                size={14}
                className="text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                type="text"
                id="sus-catalog-search"
                name="susCatalogSearch"
                aria-label="Buscar exame ou documento SUS"
                placeholder="Ex.: APAC, LME, Tomografia, Mamografia, Dengue..."
                value={searchTerm}
                onChange={(e) => onSearchTermChange(e.target.value)}
                className="w-full pl-8 pr-3 py-2 min-h-[44px] text-xs rounded-xl bg-[var(--surface-inset)] border border-[var(--border-control)] text-[var(--text-main)] placeholder:text-[var(--text-placeholder)] focus:border-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none transition"
              />
            </div>

            <a
              href="/formularios-sus-offline.html"
              target="_blank"
              rel="noopener noreferrer"
              className="touch-target btn-tactile-secondary text-xs font-semibold px-3 min-h-[44px] flex items-center gap-1.5 clinical-tabular-nums shrink-0"
              title="Abrir Central Regulatória SUS em folha A4 vetorial"
            >
              <Icon name="print" size={14} />
              <span>Central A4 Vetorial</span>
            </a>

            {selectedDocIds.length > 0 && (
              <button
                type="button"
                onClick={onStartFillingMultiple}
                className="btn-tactile-primary touch-target text-xs font-semibold px-3 min-h-[44px] rounded-lg flex items-center gap-1.5 cursor-pointer shrink-0 clinical-tabular-nums"
              >
                <Icon name="layers" size={14} />
                <span>Preencher ({selectedDocIds.length})</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Grid Compacto de Documentos Oficiais do SUS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
        {filteredCatalog.map((doc) => {
          const isSelected = selectedDocIds.includes(doc.id);
          return (
            <article
              key={doc.id}
              className={`cq-card tactile-card-interactive rounded-2xl p-3.5 sm:p-4 flex items-start gap-3 border relative group transition ${
                isSelected
                  ? "bg-[var(--surface-card-lit)] border-[var(--border-control)] ring-1 ring-[var(--accent-focus)]/30 shadow-elevation-medium"
                  : "border-[var(--hairline)] hover:border-[var(--border-control)]"
              }`}
            >
              {/* Checkbox de Seleção Múltipla (controle irmão independente) */}
              <button
                type="button"
                aria-label={`Selecionar ${doc.shortTitle}`}
                aria-pressed={isSelected}
                onClick={() => onToggleDocSelection(doc.id)}
                className="relative z-10 touch-target w-11 h-11 min-w-[44px] min-h-[44px] -ml-2 -mt-2 mr-0 flex items-center justify-center shrink-0 cursor-pointer rounded-xl focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
              >
                <span
                  className={`w-5 h-5 rounded-md flex items-center justify-center transition border ${
                    isSelected
                      ? "pill-tactile-active"
                      : "border-[var(--border-control)] bg-[var(--surface-chip-muted)] text-transparent"
                  }`}
                >
                  <Icon name="check" size={12} />
                </span>
              </button>

              {/* Conteúdo Enxuto sem Truncamento Agressivo */}
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h3
                    title={doc.title}
                    className="text-xs sm:text-[13px] font-bold text-[var(--ink-primary)] group-hover:text-[var(--ink-clinical)] transition-colors leading-snug line-clamp-2 min-w-0"
                  >
                    {doc.shortTitle}
                  </h3>
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-muted)] shrink-0 pt-0.5">
                    {doc.system.split(" ")[0].replace(",", "")}
                  </span>
                </div>

                <p
                  className="text-[11px] text-[var(--ink-muted)] line-clamp-2 leading-snug"
                  title={doc.description}
                >
                  {doc.description}
                </p>

                <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
                  <span className="font-mono text-[11px] text-[var(--ink-muted)] clinical-tabular-nums truncate">
                    SIGTAP {doc.defaultSigtap || "Diversos"}
                  </span>
                  <button
                    type="button"
                    aria-label={`Preencher ${doc.shortTitle}`}
                    onClick={() => onStartFillingSingle(doc.id)}
                    className="touch-target min-h-[44px] -my-2 -mr-2 px-2.5 rounded-xl text-[11px] font-bold text-[var(--ink-clinical)] group-hover:underline inline-flex items-center gap-0.5 shrink-0 cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none before:content-[''] before:absolute before:inset-0 before:rounded-2xl"
                  >
                    <span>Preencher</span>
                    <Icon name="chevron_right" size={13} />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
