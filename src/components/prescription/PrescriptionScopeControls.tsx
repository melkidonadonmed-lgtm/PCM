import type React from "react";
import type { TemplateScopeFilter } from "../../core/domain/templateScopeHelpers";
import type { WorkContext } from "../../types";

export const PrescriptionScopeChoice: React.FC<{
  activeContext: WorkContext | null;
  saveScope: "global" | "clinic";
  onChangeSaveScope: (scope: "global" | "clinic") => void;
  showLabel?: boolean;
}> = ({ activeContext, saveScope, onChangeSaveScope, showLabel = false }) => {
  if (!activeContext) return null;
  const clinicLabel = activeContext.clinicName || activeContext.name;
  return (
    <div className="space-y-1">
      {showLabel && (
        <span className="text-xs font-bold uppercase text-[var(--ink-muted)] block">
          Visibilidade do modelo
        </span>
      )}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          aria-pressed={saveScope === "clinic"}
          onClick={() => onChangeSaveScope("clinic")}
          className={`min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
            saveScope === "clinic" ? "nav-segmented-pill-active font-bold" : "btn-tactile-secondary"
          }`}
        >
          Somente {clinicLabel}
        </button>
        <button
          type="button"
          aria-pressed={saveScope === "global"}
          onClick={() => onChangeSaveScope("global")}
          className={`min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
            saveScope === "global" ? "nav-segmented-pill-active font-bold" : "btn-tactile-secondary"
          }`}
        >
          Global (todos os locais)
        </button>
      </div>
    </div>
  );
};

export const PrescriptionScopeFilterBar: React.FC<{
  activeContext: WorkContext | null;
  scopeFilter: TemplateScopeFilter;
  onChangeScopeFilter: (filter: TemplateScopeFilter) => void;
}> = ({ activeContext, scopeFilter, onChangeScopeFilter }) => (
  <fieldset
    className="border-0 p-0 m-0 flex flex-wrap items-center gap-1.5"
    aria-label="Filtrar modelos por local"
  >
    {(
      [
        { id: "all", label: "Todos" },
        {
          id: "clinic",
          label: activeContext
            ? `Clínica (${activeContext.clinicName || activeContext.name})`
            : "Da clínica",
        },
        { id: "global", label: "Globais" },
      ] as const
    ).map((opt) => (
      <button
        key={opt.id}
        type="button"
        aria-pressed={scopeFilter === opt.id}
        disabled={opt.id === "clinic" && !activeContext}
        onClick={() => onChangeScopeFilter(opt.id)}
        className={`min-h-[44px] px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40 ${
          scopeFilter === opt.id ? "nav-segmented-pill-active font-bold" : "btn-tactile-secondary"
        }`}
      >
        {opt.label}
      </button>
    ))}
  </fieldset>
);
