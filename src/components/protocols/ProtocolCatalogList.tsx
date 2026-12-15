import type React from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getProtocolInitialLetter } from "../../data/protocols";
import type { UnifiedClinicalProtocol } from "../../types";
import { Icon } from "../Icon";
import { ProtocolAlphabetRail } from "./ProtocolAlphabetRail";
import { ProtocolCompactRow } from "./ProtocolCompactRow";
import { ProtocolPathologyCard } from "./ProtocolPathologyCard";

export interface ProtocolCatalogListProps {
  protocols: readonly UnifiedClinicalProtocol[];
  viewDensity: "cards" | "compact";
  patientWeight: number;
  hasActiveFilter: boolean;
  justAddedMap: Record<string, boolean>;
  getSelectedSetForProtocol: (protocol: UnifiedClinicalProtocol) => Set<string>;
  onToggleMed: (protocolId: string, medId: string) => void;
  onApplyProtocol: (protocol: UnifiedClinicalProtocol) => void;
  onOpenProtocol: (protocol: UnifiedClinicalProtocol) => void;
  onClearFilters: () => void;
}

/**
 * Lista alfabética agrupada por letra (A–Z) com trilho lateral fixo junto à rolagem
 * (ProtocolAlphabetRail) e destaque automático da letra visível via IntersectionObserver.
 */
export const ProtocolCatalogList: React.FC<ProtocolCatalogListProps> = ({
  protocols,
  viewDensity,
  patientWeight,
  hasActiveFilter,
  justAddedMap,
  getSelectedSetForProtocol,
  onToggleMed,
  onApplyProtocol,
  onOpenProtocol,
  onClearFilters,
}) => {
  const [activeScrollLetter, setActiveScrollLetter] = useState<string | null>(null);

  const groupedByLetter = useMemo(() => {
    const groups: Array<{ letter: string; items: UnifiedClinicalProtocol[] }> = [];
    const indexByLetter = new Map<string, number>();
    for (const protocol of protocols) {
      const letter = getProtocolInitialLetter(protocol.name);
      const existingIdx = indexByLetter.get(letter);
      if (existingIdx !== undefined) {
        groups[existingIdx].items.push(protocol);
      } else {
        indexByLetter.set(letter, groups.length);
        groups.push({ letter, items: [protocol] });
      }
    }
    return groups;
  }, [protocols]);

  const visibleLetters = useMemo(() => groupedByLetter.map((g) => g.letter), [groupedByLetter]);

  const handleJumpToLetter = useCallback((letter: string) => {
    setActiveScrollLetter(letter);
    if (typeof document === "undefined") return;
    const anchor = document.getElementById(`protocol-letter-${letter}`);
    if (!anchor) return;
    const reducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    anchor.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const nodes = visibleLetters
      .map((letter) => document.getElementById(`protocol-letter-${letter}`))
      .filter((el): el is HTMLElement => Boolean(el));
    if (nodes.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const topLetter = visible[0]?.target.getAttribute("data-protocol-letter");
        if (topLetter) setActiveScrollLetter(topLetter);
      },
      { rootMargin: "-84px 0px -65% 0px", threshold: 0 },
    );
    for (const node of nodes) observer.observe(node);
    return () => observer.disconnect();
  }, [visibleLetters]);

  const effectiveActiveLetter =
    activeScrollLetter && visibleLetters.includes(activeScrollLetter)
      ? activeScrollLetter
      : (visibleLetters[0] ?? null);

  if (protocols.length === 0) {
    return (
      <div className="card-surface surface-card-minimal rounded-2xl p-6 text-center space-y-2.5">
        <Icon name="search" size={24} className="mx-auto text-[var(--ink-muted)]" />
        <p className="text-sm font-semibold text-[var(--ink-primary)]">
          Nenhum protocolo encontrado
        </p>
        <p className="text-xs text-[var(--ink-muted)]">
          Ajuste o termo de busca ou os filtros aplicáveis selecionados.
        </p>
        {hasActiveFilter && (
          <button
            type="button"
            onClick={onClearFilters}
            className="chip-neutral touch-target min-h-[44px] px-3.5 py-2 text-xs font-semibold cursor-pointer"
          >
            Limpar filtros
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="relative flex items-start gap-2 sm:gap-3">
      <div className="flex-1 min-w-0 space-y-4">
        {groupedByLetter.map((group) => (
          <section
            key={group.letter}
            id={`protocol-letter-${group.letter}`}
            data-protocol-letter={group.letter}
            aria-label={`Patologias com a letra ${group.letter}`}
            className="scroll-mt-24 space-y-2"
          >
            <div className="flex items-center gap-2 px-1">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] text-xs font-bold text-[var(--ink-primary)] clinical-tabular-nums">
                {group.letter}
              </span>
              <span className="h-px flex-1 bg-[var(--hairline)]" aria-hidden="true" />
              <span className="text-[11px] font-medium text-[var(--ink-muted)] clinical-tabular-nums">
                {group.items.length}
              </span>
            </div>

            {viewDensity === "compact" ? (
              <div className="flex flex-col gap-2">
                {group.items.map((protocol) => (
                  <ProtocolCompactRow
                    key={protocol.id}
                    protocol={protocol}
                    selectedCount={getSelectedSetForProtocol(protocol).size}
                    justAdded={Boolean(justAddedMap[protocol.id])}
                    onApplyProtocol={onApplyProtocol}
                    onOpenProtocol={onOpenProtocol}
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 items-start">
                {group.items.map((protocol) => (
                  <ProtocolPathologyCard
                    key={protocol.id}
                    protocol={protocol}
                    patientWeight={patientWeight}
                    selectedMedIds={getSelectedSetForProtocol(protocol)}
                    justAdded={Boolean(justAddedMap[protocol.id])}
                    onToggleMed={onToggleMed}
                    onApplyProtocol={onApplyProtocol}
                    onOpenProtocol={onOpenProtocol}
                  />
                ))}
              </div>
            )}
          </section>
        ))}
      </div>

      <ProtocolAlphabetRail
        letters={visibleLetters}
        activeLetter={effectiveActiveLetter}
        onJumpToLetter={handleJumpToLetter}
      />
    </div>
  );
};
