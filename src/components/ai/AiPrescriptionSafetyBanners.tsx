import type React from "react";
import type {
  AiGroundingSource,
  DocumentImportVerifiedExcerpt,
} from "../../../shared/contracts/ai";
import type {
  AllergyConflictAlert,
  PrescriptionInlineEdit,
  ValidatedPrescriptionItemEntry,
} from "../../utils/ai/a2uiClinicalValidator";
import { Icon } from "../Icon";

export const AI_CARD_FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]";

export const AiGroundingBadge: React.FC<{
  kind: AiGroundingSource["kind"];
  label: string;
}> = ({ kind, label }) => {
  const styleClass =
    kind === "curated_protocol"
      ? "bg-[var(--accent-emerald-subtle)] border-[var(--accent-emerald-border)] text-[var(--ink-clinical)]"
      : kind === "web_evidence"
        ? "bg-[var(--accent-amber-subtle)] border-[var(--accent-amber-border)] text-[var(--ink-warning)]"
        : "bg-[var(--surface-sunken)] border-[var(--border-subtle)] text-[var(--ink-secondary)]";
  const iconName =
    kind === "curated_protocol"
      ? "verified_user"
      : kind === "web_evidence"
        ? "search"
        : "auto_awesome";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium border ${styleClass}`}
    >
      <Icon name={iconName} size={14} />
      {label}
    </span>
  );
};

export const AiSanitaryRegimeBadges: React.FC<{
  hasControleEspecial: boolean;
  hasAntimicrobiano: boolean;
}> = ({ hasControleEspecial, hasAntimicrobiano }) => {
  if (!hasControleEspecial && !hasAntimicrobiano) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {hasControleEspecial && (
        <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium bg-[var(--accent-amber-subtle)] border border-[var(--accent-amber-border)] text-[var(--ink-primary)]">
          <Icon name="lock" size={14} />
          Controle Especial (Portaria 344/98 • 2 vias)
        </span>
      )}
      {hasAntimicrobiano && (
        <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium bg-[var(--accent-emerald-subtle)] border border-[var(--accent-emerald-border)] text-[var(--ink-clinical)]">
          <Icon name="shield" size={14} />
          Antimicrobiano (RDC 471/2021 • 2 vias)
        </span>
      )}
    </div>
  );
};

export const AiMissingWeightAlert: React.FC<{
  show: boolean;
  message?: string;
}> = ({ show, message }) => {
  if (!show) return null;
  return (
    <div
      role="alert"
      className="rounded-lg border border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] p-2.5 text-xs text-[var(--status-danger)] flex items-start gap-2"
    >
      <Icon name="scale" size={16} className="shrink-0 mt-0.5" />
      <span className="font-semibold">{message}</span>
    </div>
  );
};

export const AiAllergyConflictAlert: React.FC<{
  conflicts: readonly AllergyConflictAlert[];
  acknowledged: boolean;
  onAcknowledgeChange: (checked: boolean) => void;
}> = ({ conflicts, acknowledged, onAcknowledgeChange }) => {
  if (conflicts.length === 0) return null;
  return (
    <div
      role="alert"
      className="rounded-lg border border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] p-2.5 text-xs text-[var(--status-danger)] space-y-1.5"
    >
      <div className="flex items-center gap-1.5 font-bold">
        <Icon name="error" size={16} />
        <span>Alerta Crítico de Alergia / Reatividade Cruzada</span>
      </div>
      <ul className="list-disc pl-4 space-y-0.5 text-[var(--ink-primary)]">
        {conflicts.map((c) => (
          <li key={`${c.medicationName}:${c.matchedAllergy}:${c.severity}`}>
            <strong>{c.medicationName}:</strong> {c.reason}
          </li>
        ))}
      </ul>
      <label className="min-h-[44px] flex items-center gap-2 pt-1 font-semibold text-[var(--ink-primary)] cursor-pointer">
        <input
          type="checkbox"
          checked={acknowledged}
          onChange={(e) => onAcknowledgeChange(e.target.checked)}
          className="h-4 w-4 accent-[var(--status-danger)]"
        />
        <span>Confirmo ciência do risco alergênico e assumo a responsabilidade clínica.</span>
      </label>
    </div>
  );
};

export const AiUnmappedPediatricInput: React.FC<{
  itemName: string;
  value: string;
  onChange: (value: string) => void;
}> = ({ itemName, value, onChange }) => (
  <div className="rounded border border-[var(--accent-amber-border)] bg-[var(--accent-amber-subtle)] p-2 space-y-1.5">
    <p className="font-semibold text-[var(--ink-primary)] flex items-center gap-1">
      <Icon name="warning" size={14} />
      Fármaco fora do catálogo pediátrico curado — dose não calculada pelo motor PresCMed
    </p>
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Ex.: 5 mL VO 12/12h — dose manual conferida"
      aria-label={`Dose manual conferida para ${itemName}`}
      className={`w-full min-h-[44px] rounded-lg border border-[var(--border-control)] bg-[var(--surface-card)] px-2.5 text-xs text-[var(--ink-primary)] ${AI_CARD_FOCUS_RING}`}
    />
  </div>
);

export const AiUnmappedPediatricAckCheckbox: React.FC<{
  show: boolean;
  checked: boolean;
  onChange: (checked: boolean) => void;
}> = ({ show, checked, onChange }) => {
  if (!show) return null;
  return (
    <label className="min-h-[44px] flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)] cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-[var(--accent-clinical)]"
      />
      <span>Confirmo que conferi manualmente todas as doses pediátricas fora do catálogo.</span>
    </label>
  );
};

export const AiPrescriptionInlineEditor: React.FC<{
  entry: ValidatedPrescriptionItemEntry;
  edit: PrescriptionInlineEdit;
  onUpdate: <K extends keyof PrescriptionInlineEdit>(
    field: K,
    value: PrescriptionInlineEdit[K],
  ) => void;
}> = ({ entry, edit, onUpdate }) => {
  const durationValue =
    edit.durationDays !== undefined ? (edit.durationDays ?? "") : (entry.item.durationDays ?? "");

  const handleDurationChange = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      onUpdate("durationDays", "");
      return;
    }
    const parsed = Number(trimmed);
    if (Number.isFinite(parsed) && parsed > 0) {
      onUpdate("durationDays", Math.min(365, Math.max(1, Math.round(parsed))));
    } else {
      onUpdate("durationDays", "");
    }
  };

  return (
    <div className="rounded-lg border border-[var(--border-medium)] bg-[var(--surface-card)] p-2 space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <input
          type="text"
          value={edit.quantity ?? entry.item.quantity}
          onChange={(e) => onUpdate("quantity", e.target.value)}
          aria-label={`Quantidade para ${entry.item.name}`}
          placeholder="Quantidade"
          className={`min-h-[44px] rounded-lg border border-[var(--border-control)] bg-[var(--surface-canvas)] px-2 text-xs text-[var(--ink-primary)] ${AI_CARD_FOCUS_RING}`}
        />
        <input
          type="number"
          min={1}
          max={365}
          value={durationValue}
          onChange={(e) => handleDurationChange(e.target.value)}
          aria-label={`Duração em dias para ${entry.item.name}`}
          placeholder="Dias"
          className={`min-h-[44px] rounded-lg border border-[var(--border-control)] bg-[var(--surface-canvas)] px-2 text-xs text-[var(--ink-primary)] ${AI_CARD_FOCUS_RING}`}
        />
      </div>
      {!entry.isPediatricMatched && !entry.unmappedPediatricItem && (
        <div className="space-y-1.5">
          <input
            type="text"
            value={edit.doseCalculatedText ?? entry.item.doseCalculatedText}
            onChange={(e) => onUpdate("doseCalculatedText", e.target.value)}
            aria-label={`Dose para ${entry.item.name}`}
            placeholder="Dose"
            className={`w-full min-h-[44px] rounded-lg border border-[var(--border-control)] bg-[var(--surface-canvas)] px-2 text-xs text-[var(--ink-primary)] ${AI_CARD_FOCUS_RING}`}
          />
          <input
            type="text"
            value={edit.instructions ?? entry.item.instructions}
            onChange={(e) => onUpdate("instructions", e.target.value)}
            aria-label={`Posologia para ${entry.item.name}`}
            placeholder="Posologia / instruções"
            className={`w-full min-h-[44px] rounded-lg border border-[var(--border-control)] bg-[var(--surface-canvas)] px-2 text-xs text-[var(--ink-primary)] ${AI_CARD_FOCUS_RING}`}
          />
        </div>
      )}
    </div>
  );
};

export const AiVerifiedExcerptsSection: React.FC<{
  excerpts: readonly DocumentImportVerifiedExcerpt[];
  hasCriticalNumeric: boolean;
  numericAck: boolean;
  onNumericAckChange: (checked: boolean) => void;
}> = ({ excerpts, hasCriticalNumeric, numericAck, onNumericAckChange }) => (
  <>
    {excerpts.length > 0 ? (
      <ul className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
        {excerpts.map((ex) => (
          <li
            key={`${ex.field}:${ex.value}:${ex.sourceQuote.slice(0, 24)}`}
            className={`rounded-lg border p-2 text-xs ${
              ex.isCriticalNumeric
                ? "border-[var(--accent-amber-border)] bg-[var(--accent-amber-subtle)]"
                : "border-[var(--border-subtle)] bg-[var(--surface-canvas)]"
            }`}
          >
            <div className="flex items-center justify-between gap-2 font-semibold text-[var(--ink-primary)]">
              <span>{ex.value}</span>
              {ex.isCriticalNumeric && (
                <span className="text-[11px] font-bold text-[var(--ink-warning)]">
                  Conferir decimal
                </span>
              )}
            </div>
            <p className="text-[var(--ink-muted)] italic">&ldquo;{ex.sourceQuote}&rdquo;</p>
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-xs text-[var(--ink-muted)]">
        Nenhum campo com citação literal verificável foi encontrado.
      </p>
    )}

    {hasCriticalNumeric && (
      <label className="min-h-[44px] flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)] cursor-pointer">
        <input
          type="checkbox"
          checked={numericAck}
          onChange={(e) => onNumericAckChange(e.target.checked)}
          className="h-4 w-4 accent-[var(--accent-amber)]"
        />
        <span>
          Conferi os valores numéricos e decimais críticos acima com o documento original.
        </span>
      </label>
    )}
  </>
);
