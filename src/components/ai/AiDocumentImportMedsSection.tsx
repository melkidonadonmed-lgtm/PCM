import type React from "react";
import type { ValidatedPrescriptionDraftResult } from "../../utils/ai/a2uiClinicalValidator";
import { Icon } from "../Icon";
import {
  AiAllergyConflictAlert,
  AiMissingWeightAlert,
  AiSanitaryRegimeBadges,
  AiUnmappedPediatricAckCheckbox,
  AiUnmappedPediatricInput,
} from "./AiPrescriptionSafetyBanners";

export interface AiDocumentImportMedsSectionProps {
  medsValidation: ValidatedPrescriptionDraftResult;
  applyMeds: boolean;
  onToggleApplyMeds: (checked: boolean) => void;
  manualDoses: Record<number, string>;
  onManualDoseChange: (idx: number, value: string) => void;
  medsAllergyAck: boolean;
  onMedsAllergyAckChange: (checked: boolean) => void;
  medsUnmappedAck: boolean;
  onMedsUnmappedAckChange: (checked: boolean) => void;
}

export const AiDocumentImportMedsSection: React.FC<AiDocumentImportMedsSectionProps> = ({
  medsValidation,
  applyMeds,
  onToggleApplyMeds,
  manualDoses,
  onManualDoseChange,
  medsAllergyAck,
  onMedsAllergyAckChange,
  medsUnmappedAck,
  onMedsUnmappedAckChange,
}) => (
  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-2.5 space-y-2 text-xs">
    <label className="min-h-[44px] flex items-center gap-2 font-semibold text-[var(--ink-primary)] cursor-pointer">
      <input
        type="checkbox"
        checked={applyMeds}
        onChange={(e) => onToggleApplyMeds(e.target.checked)}
        className="h-4 w-4 accent-[var(--accent-clinical)]"
      />
      <Icon name="medication" size={14} className="text-[var(--ink-clinical)]" />
      <span>Medicamentos Extraídos ({medsValidation.entries.length})</span>
    </label>

    {applyMeds && (
      <div className="space-y-2">
        <AiSanitaryRegimeBadges
          hasControleEspecial={medsValidation.hasControleEspecial}
          hasAntimicrobiano={medsValidation.hasAntimicrobiano}
        />
        <AiMissingWeightAlert
          show={medsValidation.missingWeightBlock}
          message={medsValidation.missingWeightMessage}
        />
        <AiAllergyConflictAlert
          conflicts={medsValidation.allergyConflicts}
          acknowledged={medsAllergyAck}
          onAcknowledgeChange={onMedsAllergyAckChange}
        />

        <ul className="space-y-1.5">
          {medsValidation.entries.map((entry, idx) => (
            <li
              key={`${entry.draft.name}:${entry.draft.presentation}:${entry.draft.frequencyText}:${entry.draft.route}`}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2 space-y-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-1 font-semibold text-[var(--ink-primary)]">
                <span>{entry.item.name}</span>
                <span className="text-[11px] font-normal text-[var(--ink-muted)]">
                  {entry.item.route}
                </span>
              </div>
              <p className="text-[var(--ink-secondary)]">
                {entry.item.doseCalculatedText || "Dose não preenchida"} — {entry.item.instructions}
              </p>
              {entry.isPediatricMatched && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ink-clinical)]">
                  <Icon name="lock" size={14} />
                  Dose pediátrica travada pelo motor PresCMed
                </span>
              )}
              {entry.unmappedPediatricItem && (
                <AiUnmappedPediatricInput
                  itemName={entry.item.name}
                  value={manualDoses[idx] ?? ""}
                  onChange={(val) => onManualDoseChange(idx, val)}
                />
              )}
            </li>
          ))}
        </ul>

        <AiUnmappedPediatricAckCheckbox
          show={medsValidation.hasUnmappedPediatricItems}
          checked={medsUnmappedAck}
          onChange={onMedsUnmappedAckChange}
        />
      </div>
    )}
  </div>
);
