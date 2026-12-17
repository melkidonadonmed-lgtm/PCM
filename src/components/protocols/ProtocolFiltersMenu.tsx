import type React from "react";
import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "../Icon";

export type ProtocolSanitaryFilter = "todos" | "simples" | "antimicrobiano" | "controle_especial";

export const SANITARY_FILTER_OPTIONS: ReadonlyArray<{
  id: ProtocolSanitaryFilter;
  label: string;
}> = [
  { id: "todos", label: "Todos os regimes" },
  { id: "simples", label: "Receita simples" },
  { id: "antimicrobiano", label: "Antimicrobiano · RDC 471" },
  { id: "controle_especial", label: "Controle Especial · Port. 344" },
];

export interface ProtocolFiltersMenuProps {
  categories: readonly string[];
  categoryCounts: Record<string, number>;
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  pediatricOnly: boolean;
  pediatricCount: number;
  onTogglePediatricOnly: () => void;
  selectedRegime: ProtocolSanitaryFilter;
  regimeCounts: Record<ProtocolSanitaryFilter, number>;
  onSelectRegime: (regime: ProtocolSanitaryFilter) => void;
  activeFilterCount: number;
  onClearAll: () => void;
}

/**
 * Menu estruturado com lista completa de filtros aplicáveis aos protocolos clínicos
 * (Especialidade, Regime Sanitário e Público Pediátrico), substituindo o carrossel horizontal cortado.
 */
export const ProtocolFiltersMenu: React.FC<ProtocolFiltersMenuProps> = ({
  categories,
  categoryCounts,
  selectedCategory,
  onSelectCategory,
  pediatricOnly,
  pediatricCount,
  onTogglePediatricOnly,
  selectedRegime,
  regimeCounts,
  onSelectRegime,
  activeFilterCount,
  onClearAll,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const panelId = useId();

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`touch-target min-h-[44px] px-3 py-1.5 rounded-[10px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] ${
          activeFilterCount > 0 ? "pill-tactile-active" : "btn-tactile-secondary"
        }`}
      >
        <Icon name="filter_list" size={16} />
        <span>Filtros</span>
        {activeFilterCount > 0 && (
          <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold bg-white/20 text-white clinical-tabular-nums">
            {activeFilterCount}
          </span>
        )}
        <Icon
          name="expand_more"
          size={16}
          className={`transition-transform duration-150 ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      <section
        id={panelId}
        hidden={!isOpen}
        aria-label="Lista de filtros aplicáveis"
        className={
          isOpen
            ? "tactile-dropdown absolute left-0 sm:left-auto sm:right-0 top-full mt-2 z-50 w-[min(calc(100vw-2.5rem),30rem)] max-h-[72dvh] overflow-y-auto custom-scrollbar p-3.5 space-y-3.5"
            : "hidden"
        }
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--hairline)]">
          <div className="flex items-center gap-1.5">
            <Icon name="tune" size={15} className="text-[var(--ink-clinical)]" />
            <span className="text-xs font-semibold text-[var(--ink-primary)]">
              Filtros aplicáveis
            </span>
          </div>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="touch-target chip-neutral min-h-[44px] px-3 py-1 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Icon name="close" size={13} />
              <span>Limpar</span>
            </button>
          )}
        </div>

        {/* 1. Público clínico */}
        <fieldset aria-label="Filtrar por público clínico" className="border-0 p-0 m-0 space-y-1.5">
          <legend className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)] mb-1">
            Público clínico
          </legend>
          <button
            type="button"
            aria-pressed={pediatricOnly}
            onClick={onTogglePediatricOnly}
            className={`w-full min-h-[44px] px-3 py-2 rounded-[10px] text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] ${
              pediatricOnly
                ? "pill-tactile-active"
                : "satin-soft text-[var(--ink-primary)] hover:bg-[var(--surface-hover)]"
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Icon name="child_care" size={15} />
              <span>Conduta pediátrica (cálculo por peso)</span>
            </span>
            <span className="text-[11px] opacity-80 clinical-tabular-nums">{pediatricCount}</span>
          </button>
        </fieldset>

        {/* 2. Regime sanitário */}
        <fieldset
          aria-label="Filtrar por regime sanitário"
          className="border-0 p-0 m-0 space-y-1.5"
        >
          <legend className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)] mb-1">
            Regime sanitário
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {SANITARY_FILTER_OPTIONS.map((option) => {
              const isSelected = selectedRegime === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectRegime(option.id)}
                  className={`touch-target min-h-[44px] px-2.5 py-1.5 rounded-[10px] text-xs font-semibold flex items-center justify-between gap-2 text-left cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] ${
                    isSelected
                      ? "pill-tactile-active"
                      : "satin-soft text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  <span className="truncate">{option.label}</span>
                  <span className="text-[11px] opacity-80 clinical-tabular-nums shrink-0">
                    {regimeCounts[option.id] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* 3. Lista completa de especialidades */}
        <fieldset aria-label="Filtrar por especialidade" className="border-0 p-0 m-0 space-y-1.5">
          <legend className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)] mb-1">
            Especialidade
          </legend>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1">
            {categories.map((category) => {
              const isSelected = selectedCategory === category;
              return (
                <li key={category}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      onSelectCategory(category);
                      setIsOpen(false);
                    }}
                    className={`touch-target w-full min-h-[44px] px-2.5 py-1.5 rounded-[10px] text-xs font-semibold flex items-center justify-between gap-2 text-left cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] ${
                      isSelected
                        ? "pill-tactile-active"
                        : "bg-transparent hover:bg-[var(--surface-hover)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    <span className="truncate">{category}</span>
                    <span className="text-[11px] opacity-75 clinical-tabular-nums shrink-0">
                      {categoryCounts[category] ?? 0}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </fieldset>

        <div className="pt-2 border-t border-[var(--hairline)] flex justify-end">
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="touch-target btn-tactile-primary min-h-[44px] px-3.5 py-1.5 text-xs font-semibold rounded-[10px] cursor-pointer"
          >
            Fechar filtros
          </button>
        </div>
      </section>
    </div>
  );
};

export interface ProtocolActiveFilterChipsProps {
  selectedCategory: string;
  pediatricOnly: boolean;
  selectedRegime: ProtocolSanitaryFilter;
  selectedLetter: string;
  onClearCategory: () => void;
  onClearPediatric: () => void;
  onClearRegime: () => void;
  onClearLetter: () => void;
  onClearAll: () => void;
}

export const ProtocolActiveFilterChips: React.FC<ProtocolActiveFilterChipsProps> = ({
  selectedCategory,
  pediatricOnly,
  selectedRegime,
  selectedLetter,
  onClearCategory,
  onClearPediatric,
  onClearRegime,
  onClearLetter,
  onClearAll,
}) => {
  const selectedRegimeLabel =
    SANITARY_FILTER_OPTIONS.find((opt) => opt.id === selectedRegime)?.label ?? "";

  return (
    <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-[var(--hairline)]">
      {selectedCategory !== "Todas" && (
        <button
          type="button"
          onClick={onClearCategory}
          className="touch-target chip-neutral min-h-[44px] px-3 py-1 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <span>{selectedCategory}</span>
          <Icon name="close" size={13} />
        </button>
      )}
      {pediatricOnly && (
        <button
          type="button"
          onClick={onClearPediatric}
          className="touch-target chip-neutral min-h-[44px] px-3 py-1 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Icon name="child_care" size={13} />
          <span>Pediátrico</span>
          <Icon name="close" size={13} />
        </button>
      )}
      {selectedRegime !== "todos" && (
        <button
          type="button"
          onClick={onClearRegime}
          className="touch-target chip-neutral min-h-[44px] px-3 py-1 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <span>{selectedRegimeLabel}</span>
          <Icon name="close" size={13} />
        </button>
      )}
      {selectedLetter !== "Todas" && (
        <button
          type="button"
          onClick={onClearLetter}
          className="touch-target chip-neutral min-h-[44px] px-3 py-1 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <span>Letra {selectedLetter}</span>
          <Icon name="close" size={13} />
        </button>
      )}
      <button
        type="button"
        onClick={onClearAll}
        className="touch-target chip-neutral min-h-[44px] px-3 py-1 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
      >
        <Icon name="close" size={13} />
        <span>Limpar filtros</span>
      </button>
    </div>
  );
};
