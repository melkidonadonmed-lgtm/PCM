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
      {/* Barra Compacta de Cabeçalho, Busca e Filtros */}
      <div className="cq-card card-surface surface-card-minimal p-3.5 sm:p-4 rounded-2xl border border-subtle dark:border-strong flex flex-col gap-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <Icon name="description" size={18} className="text-[var(--ink-clinical)] shrink-0" />
            <h2 className="text-sm font-semibold tracking-tight text-[var(--text-main)] truncate">
              Documentos & Requisições Oficiais do SUS
            </h2>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] text-[var(--ink-primary)] border border-[var(--hairline)] clinical-tabular-nums shrink-0">
              <span
                className="w-1.5 h-1.5 rounded-full bg-[var(--ink-clinical)] shrink-0"
                aria-hidden="true"
              />
              <span>9 modelos A4 editáveis</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="/formularios-sus-offline.html"
              target="_blank"
              rel="noopener noreferrer"
              className="touch-target btn-tactile-secondary text-xs font-semibold px-3 min-h-[44px] flex items-center gap-1.5 clinical-tabular-nums"
              title="Abrir Central Regulatória SUS A4 Vetorial (9 modelos editáveis diretos na folha)"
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

        {/* Filtros e Barra de Busca na mesma superfície compacta */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)]">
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

          {/* Campo de Busca */}
          <div className="relative min-w-[240px] md:w-64">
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
        </div>
      </div>

      {/* Grid Compacto de Documentos Oficiais do SUS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
        {filteredCatalog.map((doc) => {
          const isSelected = selectedDocIds.includes(doc.id);
          return (
            <div
              key={doc.id}
              role="button"
              tabIndex={0}
              onClick={() => onStartFillingSingle(doc.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onStartFillingSingle(doc.id);
                }
              }}
              className={`cq-card tactile-card-interactive rounded-2xl p-3.5 sm:p-4 flex items-start gap-3 border relative group cursor-pointer transition focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
                isSelected
                  ? "bg-[var(--surface-card-lit)] border-[var(--border-control)] ring-1 ring-[var(--accent-focus)]/30 shadow-elevation-medium"
                  : "border-subtle dark:border-strong hover:border-[var(--border-control)]"
              }`}
            >
              {/* Checkbox de Seleção Múltipla */}
              <button
                type="button"
                aria-label={`Selecionar ${doc.shortTitle}`}
                aria-pressed={isSelected}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleDocSelection(doc.id);
                }}
                className="touch-target w-11 h-11 min-w-[44px] min-h-[44px] -ml-2 -mt-2 mr-0 flex items-center justify-center shrink-0 cursor-pointer rounded-xl focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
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
                <h3
                  title={doc.title}
                  className="text-xs sm:text-[13px] font-bold text-[var(--ink-primary)] group-hover:text-[var(--ink-clinical)] transition-colors leading-snug line-clamp-2"
                >
                  {doc.shortTitle}
                </h3>

                <div className="flex items-center flex-wrap gap-1.5">
                  <span
                    title="Folha A4 vetorial nítida e editável em alta definição"
                    className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase px-2 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] text-[var(--ink-primary)] border border-[var(--hairline)] whitespace-nowrap"
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[var(--ink-clinical)] shrink-0"
                      aria-hidden="true"
                    />
                    <span>A4 Editável</span>
                  </span>
                  <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] text-[var(--ink-accent)] border border-[var(--hairline)] whitespace-nowrap">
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
                  <span className="text-[11px] font-bold text-[var(--ink-clinical)] group-hover:underline inline-flex items-center gap-0.5 shrink-0">
                    <span>Preencher</span>
                    <Icon name="chevron_right" size={13} />
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
