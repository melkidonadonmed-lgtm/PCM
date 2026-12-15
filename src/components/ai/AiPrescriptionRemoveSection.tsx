import type React from "react";
import type { PrescriptionItem } from "../../types";
import { Icon } from "../Icon";

export const AiPrescriptionRemoveSection: React.FC<{
  removeItemIds: readonly string[];
  prescriptionItems: readonly PrescriptionItem[];
  selectedRemoveMap: Record<string, boolean>;
  hasUnmatchedRemoveBlock: boolean;
  onToggleRemoveId: (id: string, checked: boolean) => void;
}> = ({
  removeItemIds,
  prescriptionItems,
  selectedRemoveMap,
  hasUnmatchedRemoveBlock,
  onToggleRemoveId,
}) => (
  <>
    <div className="rounded-lg border border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] px-2.5 py-2 text-xs text-[var(--status-danger)] flex items-center gap-1.5 font-medium">
      <Icon name="delete" size={14} />
      <span>Remoção de itens da receita (sem cálculo de dose).</span>
    </div>
    {hasUnmatchedRemoveBlock && (
      <div
        role="alert"
        className="rounded-lg border border-[var(--accent-amber-border)] bg-[var(--accent-amber-subtle)] px-2.5 py-2 text-xs text-[var(--ink-primary)] font-medium"
      >
        Nenhum item selecionado corresponde a um medicamento ativo na receita atual.
      </div>
    )}
    <ul className="space-y-1.5">
      {removeItemIds.map((id) => {
        const existing = prescriptionItems.find((it) => it.id === id);
        return (
          <li
            key={id}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-2.5 text-xs"
          >
            <label className="min-h-[44px] flex items-center gap-2 cursor-pointer text-[var(--ink-primary)]">
              <input
                type="checkbox"
                checked={selectedRemoveMap[id] ?? true}
                onChange={(e) => onToggleRemoveId(id, e.target.checked)}
                className="h-4 w-4 accent-[var(--status-danger)]"
              />
              <span className="font-semibold">{existing?.name ?? id}</span>
            </label>
          </li>
        );
      })}
    </ul>
  </>
);
