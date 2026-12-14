import type React from "react";
import { useMemo, useState } from "react";
import type { PrescriptionDraftCardPayload } from "../../../shared/contracts/ai";
import { AI_BRAND } from "../../config/aiBrand";
import {
  type PrescriptionItemUpdate,
  useClinicalSessionActions,
  useClinicalSessionState,
} from "../../contexts/ClinicalSessionContext";
import {
  detectAllergyConflicts,
  type PrescriptionInlineEdit,
  resolveCardGroundingLabel,
  validatePrescriptionDraftCard,
} from "../../utils/ai/a2uiClinicalValidator";
import { Icon } from "../Icon";
import {
  AI_CARD_FOCUS_RING,
  AiAllergyConflictAlert,
  AiGroundingBadge,
  AiMissingWeightAlert,
  AiPrescriptionInlineEditor,
  AiSanitaryRegimeBadges,
  AiUnmappedPediatricAckCheckbox,
  AiUnmappedPediatricInput,
} from "./AiPrescriptionSafetyBanners";

export const AiPrescriptionCard: React.FC<{ card: PrescriptionDraftCardPayload }> = ({ card }) => {
  const { patient, prescriptionItems } = useClinicalSessionState();
  const actions = useClinicalSessionActions();
  const [manualDoses, setManualDoses] = useState<Record<number, string>>({});
  const [inlineEdits, setInlineEdits] = useState<Record<number, PrescriptionInlineEdit>>({});
  const [selectedMap, setSelectedMap] = useState<Record<number, boolean>>({});
  const [selectedRemoveMap, setSelectedRemoveMap] = useState<Record<string, boolean>>({});
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [applyMode, setApplyMode] = useState<"append" | "replace">(
    card.mode === "replace" ? "replace" : "append",
  );
  const [allergyAck, setAllergyAck] = useState(false);
  const [unmappedAck, setUnmappedAck] = useState(false);
  const [applied, setApplied] = useState(false);

  const validation = useMemo(
    () => validatePrescriptionDraftCard(card, patient, manualDoses, inlineEdits),
    [card, patient, manualDoses, inlineEdits],
  );
  const grounding = useMemo(() => resolveCardGroundingLabel(card), [card]);

  const selectedEntries = useMemo(
    () => validation.entries.filter((_, idx) => selectedMap[idx] ?? true),
    [validation.entries, selectedMap],
  );
  const activeRemoveIds = useMemo(
    () => validation.removeItemIds.filter((id) => selectedRemoveMap[id] ?? true),
    [validation.removeItemIds, selectedRemoveMap],
  );
  const selectedAllergyConflicts = useMemo(
    () =>
      detectAllergyConflicts(
        selectedEntries.map((e) => ({
          name: e.item.name,
          activeIngredient: e.draft.activeIngredient,
        })),
        patient.allergies ?? [],
      ),
    [selectedEntries, patient.allergies],
  );

  const isRemoveMode = validation.mode === "remove_items";
  const isUpdateMode = validation.mode === "update_items";
  const showAppendReplaceToggle = !isRemoveMode && !isUpdateMode && prescriptionItems.length > 0;
  const hasSelectedUnmapped = selectedEntries.some((e) => e.unmappedPediatricItem);
  const missingSelectedManual = selectedEntries.some((e) => e.requiresManualDoseEntry);

  const canConfirmApply = isRemoveMode
    ? !applied && validation.canApply && activeRemoveIds.length > 0
    : !applied &&
      !validation.missingWeightBlock &&
      selectedEntries.length > 0 &&
      !missingSelectedManual &&
      (selectedAllergyConflicts.length === 0 || allergyAck) &&
      (!hasSelectedUnmapped || unmappedAck);

  const updateInlineField = <K extends keyof PrescriptionInlineEdit>(
    idx: number,
    field: K,
    value: PrescriptionInlineEdit[K],
  ) => {
    setInlineEdits((prev) => ({ ...prev, [idx]: { ...prev[idx], [field]: value } }));
  };

  const handleApply = (openA4: boolean) => {
    if (!canConfirmApply) return;
    if (isRemoveMode) {
      actions.removePrescriptionItems(activeRemoveIds, AI_BRAND.name);
    } else if (isUpdateMode) {
      const existingIds = new Set(prescriptionItems.map((it) => it.id));
      const updates: PrescriptionItemUpdate[] = [];
      const fallbackAdds = [];
      for (const entry of selectedEntries) {
        const tid = entry.draft.targetItemId?.trim();
        if (tid && existingIds.has(tid)) updates.push({ ...entry.item, id: tid });
        else fallbackAdds.push(entry.item);
      }
      if (updates.length > 0) actions.updatePrescriptionItems(updates, AI_BRAND.name);
      if (fallbackAdds.length > 0) actions.addPrescriptionItems(fallbackAdds, AI_BRAND.name);
    } else if (applyMode === "replace") {
      actions.replacePrescriptionItems(
        selectedEntries.map((e) => e.item),
        AI_BRAND.name,
      );
    } else {
      actions.addPrescriptionItems(
        selectedEntries.map((e) => e.item),
        AI_BRAND.name,
      );
    }
    setApplied(true);
    if (openA4) actions.navigateToPrint("prescription");
  };

  return (
    <div className="rounded-xl border border-[var(--border-medium)] bg-[var(--surface-card)] p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
          <Icon name="prescriptions" size={18} className="text-[var(--ink-clinical)]" />
          <span>Rascunho de Prescrição</span>
        </div>
        <AiGroundingBadge kind={grounding.kind} label={grounding.label} />
      </div>

      {isUpdateMode && (
        <div className="rounded-lg border border-[var(--accent-emerald-border)] bg-[var(--accent-emerald-subtle)] px-2.5 py-2 text-xs text-[var(--ink-clinical)] flex items-center gap-1.5 font-medium">
          <Icon name="sync" size={14} />
          <span>Atualização de itens existentes na receita atual.</span>
        </div>
      )}

      {isRemoveMode && (
        <div className="rounded-lg border border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] px-2.5 py-2 text-xs text-[var(--status-danger)] flex items-center gap-1.5 font-medium">
          <Icon name="delete" size={14} />
          <span>Remoção de itens da receita (sem cálculo de dose).</span>
        </div>
      )}

      {showAppendReplaceToggle && (
        <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[var(--surface-sunken)] p-1 border border-[var(--border-subtle)]">
          {(["append", "replace"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={applyMode === m}
              onClick={() => setApplyMode(m)}
              className={`min-h-[44px] rounded-md px-2.5 text-xs font-semibold transition-colors ${AI_CARD_FOCUS_RING} ${
                applyMode === m
                  ? "bg-[var(--surface-card)] text-[var(--ink-primary)] border border-[var(--border-medium)]"
                  : "text-[var(--ink-secondary)]"
              }`}
            >
              {m === "append" ? "Adicionar" : "Substituir"}
            </button>
          ))}
        </div>
      )}

      <AiSanitaryRegimeBadges
        hasControleEspecial={validation.hasControleEspecial}
        hasAntimicrobiano={validation.hasAntimicrobiano}
      />
      <AiMissingWeightAlert
        show={validation.missingWeightBlock}
        message={validation.missingWeightMessage}
      />
      <AiAllergyConflictAlert
        conflicts={selectedAllergyConflicts}
        acknowledged={allergyAck}
        onAcknowledgeChange={setAllergyAck}
      />

      {isRemoveMode ? (
        <ul className="space-y-1.5">
          {validation.removeItemIds.map((id) => {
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
                    onChange={(e) =>
                      setSelectedRemoveMap((prev) => ({ ...prev, [id]: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[var(--status-danger)]"
                  />
                  <span className="font-semibold">{existing?.name ?? id}</span>
                </label>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="space-y-2">
          {validation.entries.map((entry, idx) => {
            const isEditing = editingIndex === idx;
            const itemKey = `${entry.draft.targetItemId ?? entry.draft.name}:${entry.draft.presentation}:${entry.draft.frequencyText}:${entry.draft.route}`;
            return (
              <li
                key={itemKey}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-2.5 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="min-h-[44px] flex items-center gap-2 font-semibold text-[var(--ink-primary)] cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={selectedMap[idx] ?? true}
                      onChange={(e) =>
                        setSelectedMap((prev) => ({ ...prev, [idx]: e.target.checked }))
                      }
                      className="h-4 w-4 accent-[var(--accent-clinical)]"
                    />
                    <span>{entry.item.name}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setEditingIndex(isEditing ? null : idx)}
                    aria-label={`Editar ${entry.item.name}`}
                    className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)] ${AI_CARD_FOCUS_RING}`}
                  >
                    <Icon name="edit" size={14} />
                  </button>
                </div>
                <p className="text-[var(--ink-secondary)]">
                  {entry.item.doseCalculatedText || "Dose não preenchida"} —{" "}
                  {entry.item.instructions}
                </p>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-muted)]">
                  <span>Qtd: {entry.item.quantity}</span>
                  {entry.item.durationDays ? <span>• {entry.item.durationDays} dia(s)</span> : null}
                  {entry.isPediatricMatched && (
                    <span className="inline-flex items-center gap-1 text-[var(--ink-clinical)] font-medium">
                      <Icon name="lock" size={14} /> Dose pediátrica travada pelo motor PresCMed
                    </span>
                  )}
                </div>
                {isEditing && (
                  <AiPrescriptionInlineEditor
                    entry={entry}
                    edit={inlineEdits[idx] ?? {}}
                    onUpdate={(field, value) => updateInlineField(idx, field, value)}
                  />
                )}
                {entry.unmappedPediatricItem && (
                  <AiUnmappedPediatricInput
                    itemName={entry.item.name}
                    value={manualDoses[idx] ?? ""}
                    onChange={(val) => setManualDoses((prev) => ({ ...prev, [idx]: val }))}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}

      <AiUnmappedPediatricAckCheckbox
        show={hasSelectedUnmapped}
        checked={unmappedAck}
        onChange={setUnmappedAck}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          disabled={!canConfirmApply}
          onClick={() => handleApply(false)}
          className={`w-full min-h-[44px] btn-tactile-primary rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed ${AI_CARD_FOCUS_RING}`}
        >
          <Icon name={applied ? "check_circle" : isRemoveMode ? "delete" : "add"} size={16} />
          <span>{applied ? "Aplicado na Receita" : "Aplicar na Receita"}</span>
        </button>
        <button
          type="button"
          disabled={!canConfirmApply}
          onClick={() => handleApply(true)}
          className={`w-full min-h-[44px] btn-tactile-secondary rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed ${AI_CARD_FOCUS_RING}`}
        >
          <Icon name="print" size={16} />
          <span>Aplicar e abrir A4</span>
        </button>
      </div>
    </div>
  );
};
