import type React from "react";
import type { AiCitationTier, AiGroundingCitation } from "../../../shared/contracts/ai";
import { isSafeHttpsUrl } from "../../utils/ai/safeMarkdown";
import { Icon } from "../Icon";

export interface AiCitationsBarProps {
  citations?: AiGroundingCitation[];
}

interface TierBadgeMeta {
  label: string;
  icon: "verified_user" | "science";
  className: string;
}

function getTierBadgeMeta(tier?: AiCitationTier): TierBadgeMeta | null {
  if (tier === "tier1_guideline") {
    return {
      label: "Diretriz Oficial",
      icon: "verified_user",
      className:
        "border-[var(--accent-emerald-border)] bg-[var(--accent-emerald-subtle)] text-[var(--ink-clinical)]",
    };
  }
  if (tier === "tier2_peer_reviewed") {
    return {
      label: "Periódico Revisado",
      icon: "science",
      className:
        "border-[var(--border-info-subtle)] bg-[var(--surface-info-subtle)] text-[var(--ink-accent)]",
    };
  }
  return null;
}

export const AiCitationsBar: React.FC<AiCitationsBarProps> = ({ citations }) => {
  const safeCitations = (citations ?? []).filter((c) => isSafeHttpsUrl(c.url));
  if (safeCitations.length === 0) return null;

  return (
    <ul
      className="flex flex-wrap gap-1.5 list-none m-0 p-0"
      aria-label="Fontes científicas citadas"
    >
      {safeCitations.map((cit) => {
        const badge = getTierBadgeMeta(cit.tier);
        return (
          <li key={cit.url}>
            <a
              href={cit.url}
              target="_blank"
              rel="noopener noreferrer"
              title={cit.citedExcerpt || cit.title}
              className="inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] surface-ai-acrylic-card px-2 py-1 text-[11px] text-[var(--ink-clinical)] hover:border-[var(--border-medium)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)] focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
            >
              {badge && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold leading-none ${badge.className}`}
                >
                  <Icon name={badge.icon} size={12} />
                  <span>{badge.label}</span>
                </span>
              )}
              <span className="underline underline-offset-2">
                {cit.sourceLabel && !cit.title.includes(cit.sourceLabel)
                  ? `${cit.sourceLabel} · ${cit.title}`
                  : cit.title}
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
};

export interface AiGroundingWarningBannerProps {
  warning: { message: string; filteredOutCount: number } | null;
}

export const AiGroundingWarningBanner: React.FC<AiGroundingWarningBannerProps> = ({ warning }) => {
  if (!warning) return null;
  return (
    <div
      role="status"
      data-testid="nuwa-grounding-warning"
      className="rounded-xl border border-[var(--accent-amber-border)] bg-[var(--accent-amber-subtle)] p-2.5 text-xs text-[var(--ink-warning)] flex items-start gap-2"
    >
      <Icon name="warning" size={16} className="shrink-0 mt-0.5" />
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="font-semibold">Filtro de evidências científicas</p>
        <p>{warning.message}</p>
        {warning.filteredOutCount > 0 && (
          <p className="text-[11px] opacity-90 tabular-nums">
            {warning.filteredOutCount} fonte(s) fora dos critérios Tier 1/2 descartadas.
          </p>
        )}
      </div>
    </div>
  );
};
