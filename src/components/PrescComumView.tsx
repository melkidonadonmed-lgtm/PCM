import type React from "react";
import { useMemo, useState } from "react";
import { CLINICAL_KITS, type ClinicalKit } from "../data/clinicalKits";
import type { Patient } from "../types";
import { Icon } from "./Icon";

export interface PrescComumViewProps {
  patient: Patient;
  onAplicarKit: (kit: ClinicalKit) => void;
  onNavigateToPrescription: () => void;
}

export function chaveItemKit(kitId: string, idx: number): string {
  return `${kitId}::${idx}`;
}

export function filtrarItensSelecionadosDoKit(
  kit: ClinicalKit,
  deselectedItems: Record<string, boolean>,
): ClinicalKit["items"] {
  return kit.items.filter((_, idx) => !deselectedItems[chaveItemKit(kit.id, idx)]);
}

/**
 * Tela dedicada de Prescrições Comuns por Patologia ("Presc comum").
 * Substitui a lista compacta da sidebar para permitir expansão de medicações por patologia sem truncamento.
 */
export const PrescComumView: React.FC<PrescComumViewProps> = ({
  patient,
  onAplicarKit,
  onNavigateToPrescription,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [deselectedItems, setDeselectedItems] = useState<Record<string, boolean>>({});
  const patientWeight = patient?.weightKg && patient.weightKg > 0 ? patient.weightKg : 0;

  const toggleKitItem = (kitId: string, idx: number) => {
    const key = chaveItemKit(kitId, idx);
    setDeselectedItems((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const filteredKits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return CLINICAL_KITS;
    return CLINICAL_KITS.filter(
      (kit) =>
        kit.name.toLowerCase().includes(q) ||
        kit.badge.toLowerCase().includes(q) ||
        kit.description.toLowerCase().includes(q) ||
        kit.items.some((item) => item.name.toLowerCase().includes(q)),
    );
  }, [searchQuery]);

  return (
    <section
      id="presc-comum-view"
      aria-label="Presc comum"
      className="w-full max-w-6xl mx-auto space-y-3"
    >
      {/* Cabeçalho compacto Mineral Matte */}
      <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-card)] p-3.5 sm:p-4 shadow-tactile-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-[10px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] flex items-center justify-center shrink-0 text-[var(--ink-clinical)]">
              <Icon name="medication" size={18} />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-semibold text-[var(--ink-primary)] tracking-[-0.01em] truncate">
                Presc comum
              </h1>
              <p className="text-xs text-[var(--ink-muted)] truncate">
                Prescrições rápidas por patologia para aplicação direta na receita
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {patientWeight > 0 && (
              <span className="text-[11px] font-semibold px-2 py-1 rounded-[8px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-[var(--ink-clinical)] clinical-tabular-nums">
                Ajuste pediátrico ativo: {patientWeight.toLocaleString("pt-BR")} kg
              </span>
            )}
            <button
              type="button"
              onClick={onNavigateToPrescription}
              className="btn-tactile-secondary touch-target min-h-[44px] px-3.5 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Icon name="receita" size={15} />
              <span>Ir para Receita</span>
            </button>
          </div>
        </div>

        {/* Barra de busca por patologia ou medicação */}
        <div className="mt-3 relative flex items-center">
          <Icon
            name="search"
            size={16}
            className="absolute left-3 text-[var(--ink-muted)] pointer-events-none"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filtrar por patologia ou medicação (ex.: amigdalite, dipirona, asma)..."
            aria-label="Filtrar prescrições comuns por patologia ou medicação"
            className="tactile-input w-full min-h-[44px] pl-9 pr-20 py-2 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--clinical)]/40"
          />
          {searchQuery.trim().length > 0 && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="chip-neutral absolute right-1.5 px-2.5 py-1 text-[11px] font-medium cursor-pointer"
            >
              Limpar
            </button>
          )}
        </div>
      </div>

      {/* Lista de patologias */}
      {filteredKits.length === 0 ? (
        <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-card)] p-6 text-center space-y-2">
          <Icon name="search" size={24} className="mx-auto text-[var(--ink-muted)]" />
          <p className="text-sm font-medium text-[var(--ink-primary)]">
            Nenhuma prescrição comum encontrada
          </p>
          <p className="text-xs text-[var(--ink-muted)]">
            Tente outro termo de patologia ou medicação.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filteredKits.map((kit) => {
            const selectedItems = filtrarItensSelecionadosDoKit(kit, deselectedItems);
            const totalCount = kit.items.length;
            const selectedCount = selectedItems.length;
            const allSelected = selectedCount === totalCount;

            return (
              <article
                key={kit.id}
                className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-card)] p-3.5 sm:p-4 shadow-tactile-sm flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-sm font-semibold text-[var(--ink-primary)] leading-snug">
                      {kit.name}
                    </h2>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-[var(--ink-secondary)] shrink-0">
                      {kit.badge}
                    </span>
                  </div>

                  <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                    {kit.description}
                  </p>

                  <ul className="space-y-1.5 pt-1 border-t border-[var(--hairline)]">
                    {kit.items.map((item, idx) => {
                      const itemKey = chaveItemKit(kit.id, idx);
                      const isSelected = !deselectedItems[itemKey];

                      return (
                        <li key={`${kit.id}-item-${idx}`}>
                          <label
                            className={`block rounded-[10px] border px-3 py-2.5 text-xs transition-colors duration-150 cursor-pointer select-none focus-within:ring-2 focus-within:ring-[var(--accent-focus)] ${
                              isSelected
                                ? "bg-[var(--surface-recessed)] border-[var(--hairline)]"
                                : "bg-[var(--surface-recessed)]/55 border-[var(--hairline)]"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2.5">
                              <span
                                className={
                                  isSelected
                                    ? "min-w-0 flex-1 font-semibold text-[var(--ink-primary)] leading-snug block"
                                    : "min-w-0 flex-1 font-medium text-[var(--ink-muted)] leading-snug block"
                                }
                              >
                                {item.name}
                              </span>
                              <span className="shrink-0 relative flex items-center justify-center">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleKitItem(kit.id, idx)}
                                  aria-label={`Selecionar ${item.name}`}
                                  className="sr-only peer"
                                />
                                <span
                                  aria-hidden="true"
                                  className={`w-[22px] h-[22px] rounded-[6px] border flex items-center justify-center transition-colors duration-150 ${
                                    isSelected
                                      ? "bg-[var(--clinical)] border-[var(--clinical)] text-white shadow-[inset_0_1px_0_oklch(1_0_0_/_0.22)]"
                                      : "bg-[var(--surface-input-recessed)] border-[var(--border-control)] text-transparent"
                                  }`}
                                >
                                  <Icon name="check" size={14} />
                                </span>
                              </span>
                            </div>

                            <div className={`mt-1 space-y-1 ${isSelected ? "" : "opacity-55"}`}>
                              <p className="text-[11px] text-[var(--ink-secondary)] leading-snug">
                                {item.instructions}
                              </p>
                              <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
                                <span className="text-[11px] font-medium text-[var(--ink-muted)]">
                                  Qtd: {item.quantity} • {item.route}
                                </span>
                                {patientWeight > 0 && item.pediaDrugKey && (
                                  <span className="text-[10px] font-semibold text-[var(--ink-clinical)]">
                                    Dose ajustada pelo peso
                                  </span>
                                )}
                              </div>
                            </div>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={selectedCount === 0}
                  onClick={() => {
                    if (selectedCount > 0) {
                      onAplicarKit({ ...kit, items: selectedItems });
                    }
                  }}
                  className="btn-tactile-clinical touch-target w-full min-h-[44px] px-3.5 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Icon name="add_circle" size={16} />
                  <span>
                    {selectedCount === 0
                      ? "Selecione ao menos 1 medicamento"
                      : allSelected
                        ? "Aplicar na Receita"
                        : `Aplicar na Receita (${selectedCount}/${totalCount})`}
                  </span>
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
