import type React from "react";
import type { ValidatedPrescriptionItemEntry } from "../../utils/ai/a2uiClinicalValidator";
import { descreverNotificacao, notificacaoExigida } from "../../utils/notificacaoDeReceita";
import { Icon } from "../Icon";

export interface SanitaryNotificationWarning {
  medName: string;
  description: string;
}

export function collectPrescriptionNotificationWarnings(
  entries: readonly ValidatedPrescriptionItemEntry[],
): SanitaryNotificationWarning[] {
  const warnings: SanitaryNotificationWarning[] = [];
  for (const entry of entries) {
    const notif = notificacaoExigida({
      name: entry.item.name,
      activeIngredient: entry.draft.activeIngredient,
    });
    if (notif) {
      warnings.push({
        medName: entry.item.name,
        description: descreverNotificacao(notif),
      });
    }
  }
  return warnings;
}

export const AiSanitaryRegimeBadges: React.FC<{
  entries?: readonly ValidatedPrescriptionItemEntry[];
  hasSimples?: boolean;
  hasControleEspecial?: boolean;
  hasAntimicrobiano?: boolean;
  notificationWarnings?: readonly SanitaryNotificationWarning[];
}> = ({
  entries,
  hasSimples = false,
  hasControleEspecial = false,
  hasAntimicrobiano = false,
  notificationWarnings = [],
}) => {
  const effSimples = entries ? entries.some((e) => e.item.regimeReceita === "simples") : hasSimples;
  const effControle = entries
    ? entries.some((e) => e.item.regimeReceita === "controle_especial")
    : hasControleEspecial;
  const effAntibio = entries
    ? entries.some((e) => e.item.regimeReceita === "antimicrobiano")
    : hasAntimicrobiano;
  const effWarnings = entries
    ? collectPrescriptionNotificationWarnings(entries)
    : notificationWarnings;
  const showSimplesBadge = effSimples && !effControle && !effAntibio;
  if (!showSimplesBadge && !effControle && !effAntibio && effWarnings.length === 0) {
    return null;
  }
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-1.5">
        {showSimplesBadge && (
          <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium bg-[var(--surface-sunken)] border border-[var(--border-subtle)] text-[var(--ink-secondary)]">
            <Icon name="description" size={14} />
            Receita Simples • 1 via
          </span>
        )}
        {effControle && (
          <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium bg-[var(--accent-amber-subtle)] border border-[var(--accent-amber-border)] text-[var(--ink-primary)]">
            <Icon name="lock" size={14} />
            Controle Especial (Portaria 344/98 • 2 vias)
          </span>
        )}
        {effAntibio && (
          <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium bg-[var(--accent-emerald-subtle)] border border-[var(--accent-emerald-border)] text-[var(--ink-clinical)]">
            <Icon name="shield" size={14} />
            Antimicrobiano (RDC 471/2021 • 2 vias)
          </span>
        )}
      </div>
      {effWarnings.length > 0 && (
        <div
          role="note"
          className="no-print rounded-lg border border-[var(--accent-amber-border)] bg-[var(--accent-amber-subtle)] px-2.5 py-2 text-xs text-[var(--ink-primary)] space-y-1"
        >
          <div className="flex items-center gap-1.5 font-semibold text-[var(--ink-warning)]">
            <Icon name="warning" size={14} className="shrink-0" />
            <span>Exige talonário / formulário próprio (aviso não impresso na posologia)</span>
          </div>
          <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[var(--ink-secondary)]">
            {effWarnings.map((w) => (
              <li key={`${w.medName}:${w.description}`}>
                <strong>{w.medName}:</strong> {w.description}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
