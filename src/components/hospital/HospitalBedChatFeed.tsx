import React, { lazy, Suspense, useMemo } from "react";
import type { A2uiCardPayload, AiGroundingCitation } from "../../../shared/contracts/ai";
import type {
  HospitalBedChatMessage,
  HospitalBedPatientRecord,
} from "../../core/domain/clinicalEntities";
import type {
  HospitalBedGroundingWarning,
  HospitalBedStreamStatus,
} from "../../utils/hospital/hospitalBedAiController";
import { buildPatientFromHospitalBed } from "../../utils/hospital/hospitalBedPatientAdapter";
import { Icon } from "../Icon";
import { Badge } from "../ui/Badge";

const LazyAiAssistantCardRenderer = lazy(() =>
  import("../ai/AiAssistantCards").then((m) => ({ default: m.AiAssistantCardRenderer })),
);
const LazySafeClinicalMarkdown = lazy(() =>
  import("../../utils/ai/safeMarkdown").then((m) => ({ default: m.SafeClinicalMarkdown })),
);
const LazyAiCitationsBar = lazy(() =>
  import("../ai/AiCitationsBar").then((m) => ({ default: m.AiCitationsBar })),
);
const LazyAiGroundingWarningBanner = lazy(() =>
  import("../ai/AiCitationsBar").then((m) => ({ default: m.AiGroundingWarningBanner })),
);

class LazyChunkFallbackBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

const LazyAiSlot: React.FC<{ fallback?: React.ReactNode; children: React.ReactNode }> = ({
  fallback = null,
  children,
}) => (
  <LazyChunkFallbackBoundary fallback={fallback}>
    <Suspense fallback={fallback}>{children}</Suspense>
  </LazyChunkFallbackBoundary>
);

export interface HospitalBedChatFeedProps {
  feedRef: React.RefObject<HTMLDivElement | null>;
  activeBed: HospitalBedPatientRecord;
  isStreaming: boolean;
  streamStatus: HospitalBedStreamStatus | null;
  streamingText: string;
  streamingCards: A2uiCardPayload[];
  streamingCitations: AiGroundingCitation[];
  groundingWarning: HospitalBedGroundingWarning | null;
  errorMessage: string | null;
  onAbortStream: () => void;
  onDismissError: () => void;
}

function renderMessageBubbleContent(msg: HospitalBedChatMessage) {
  const plain = (
    <p className="whitespace-pre-line text-[var(--text-main)] clinical-tabular-nums">
      {msg.content}
    </p>
  );
  if (msg.role === "user" || msg.isOfflineFallback) {
    return plain;
  }
  return (
    <LazyAiSlot fallback={plain}>
      <LazySafeClinicalMarkdown content={msg.content} className="clinical-tabular-nums" />
    </LazyAiSlot>
  );
}

export const HospitalBedChatFeed: React.FC<HospitalBedChatFeedProps> = ({
  feedRef,
  activeBed,
  isStreaming,
  streamStatus,
  streamingText,
  streamingCards,
  streamingCitations,
  groundingWarning,
  errorMessage,
  onAbortStream,
  onDismissError,
}) => {
  const bedPatient = useMemo(() => buildPatientFromHospitalBed(activeBed), [activeBed]);

  return (
    <div
      ref={feedRef}
      role="log"
      aria-live="polite"
      className="flex-1 overflow-y-auto min-h-[340px] max-h-[65dvh] space-y-3 pr-1"
    >
      {activeBed.chatMessages.length === 0 && !isStreaming ? (
        <div className="p-5 rounded-xl bg-[var(--surface-inset)] border border-[var(--border-subtle)] text-center space-y-1.5">
          <p className="text-xs font-bold text-[var(--text-main)]">
            Memória Clínica Persistente — Leito {activeBed.wardAndBed} (
            {activeBed.patientNameOrInitials || "Novo Paciente"})
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            Discuta a evolução das 24h com a assistente Nüwa (Gemini), dite observações por voz,
            envie exames em anexo ou consulte diretrizes Tier 1/2 no modo{" "}
            <strong>Agente Science</strong>.
          </p>
        </div>
      ) : (
        activeBed.chatMessages.map((msg) => (
          <div key={msg.id} className="space-y-2">
            <div
              className={`p-3.5 rounded-xl border text-xs leading-relaxed space-y-1.5 ${
                msg.role === "user"
                  ? "bg-[var(--surface-card-lit)] border-[var(--hairline)] border-l-[3px] border-l-[var(--ink-accent)] ml-6"
                  : msg.role === "science"
                    ? "bg-[var(--surface-card-lit)] border-[var(--border-medium)] mr-4"
                    : "bg-[var(--surface-card)] border-[var(--hairline)] mr-4"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-extrabold uppercase tracking-wider text-[11px] text-[var(--ink-clinical)]">
                  {msg.role === "user"
                    ? "Médico Assistente"
                    : msg.role === "science"
                      ? "Agente Science — Diretrizes & Evidências"
                      : "Assistente Clínico do Leito"}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {msg.role !== "user" &&
                    (msg.isOfflineFallback ? (
                      <Badge tone="neutral">Modo Offline / Local</Badge>
                    ) : (
                      <Badge tone="clinical">Gemini Online</Badge>
                    ))}
                  {msg.attachedFileName && <Badge tone="info">Anexo: {msg.attachedFileName}</Badge>}
                </div>
              </div>
              {renderMessageBubbleContent(msg)}
              {msg.evidenceCitations && msg.evidenceCitations.length > 0 && (
                <div className="pt-1.5 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                  <strong>Fontes / Diretrizes:</strong> {msg.evidenceCitations.join(" • ")}
                </div>
              )}
            </div>

            {msg.cards && msg.cards.length > 0 && (
              <div className="mr-4 space-y-2">
                <LazyAiSlot
                  fallback={
                    <div className="rounded-xl border border-[var(--border-subtle)] p-2.5 text-xs text-[var(--text-muted)]">
                      Carregando proposta estruturada...
                    </div>
                  }
                >
                  {msg.cards.map((card) => (
                    <LazyAiAssistantCardRenderer
                      key={`${msg.id}:${card.cardType}:${JSON.stringify(card).slice(0, 48)}`}
                      card={card}
                      patientOverride={bedPatient}
                      originToken={{
                        encounterId: null,
                        revision: 0,
                        patientId: bedPatient.id,
                        bedId: activeBed.id,
                      }}
                    />
                  ))}
                </LazyAiSlot>
              </div>
            )}

            {msg.citations && msg.citations.length > 0 && (
              <div className="mr-4">
                <LazyAiSlot>
                  <LazyAiCitationsBar citations={msg.citations} />
                </LazyAiSlot>
              </div>
            )}
          </div>
        ))
      )}

      {/* Streaming ao vivo Gemini */}
      {isStreaming && (
        <div className="mr-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="status"
              data-phase={streamStatus?.phase ?? "reasoning"}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-emerald-border)] bg-[var(--surface-clinical-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-clinical)]"
            >
              <Icon name="progress_activity" size={14} spin />
              <span>{streamStatus?.label ?? "Processando com motor Gemini..."}</span>
            </div>
            <button
              type="button"
              onClick={onAbortStream}
              className="touch-target chip-neutral min-h-[44px] px-3 rounded-lg text-[11px] font-semibold cursor-pointer"
            >
              Parar
            </button>
          </div>
          <div className="p-3.5 rounded-xl border border-[var(--accent-emerald-border)] bg-[var(--surface-clinical-subtle)] text-xs text-[var(--text-main)]">
            {streamingText ? (
              <LazyAiSlot fallback={<p className="whitespace-pre-line">{streamingText}</p>}>
                <LazySafeClinicalMarkdown content={streamingText} />
              </LazyAiSlot>
            ) : (
              <span>Analisando prontuário anônimo do leito {activeBed.wardAndBed}...</span>
            )}
          </div>
          {streamingCards.length > 0 && (
            <LazyAiSlot>
              {streamingCards.map((card) => (
                <LazyAiAssistantCardRenderer
                  key={`stream:${card.cardType}:${JSON.stringify(card).slice(0, 48)}`}
                  card={card}
                  patientOverride={bedPatient}
                  originToken={{
                    encounterId: null,
                    revision: 0,
                    patientId: bedPatient.id,
                    bedId: activeBed.id,
                  }}
                />
              ))}
            </LazyAiSlot>
          )}
          {streamingCitations.length > 0 && (
            <LazyAiSlot>
              <LazyAiCitationsBar citations={streamingCitations} />
            </LazyAiSlot>
          )}
        </div>
      )}

      {groundingWarning && (
        <LazyAiSlot>
          <LazyAiGroundingWarningBanner warning={groundingWarning} />
        </LazyAiSlot>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--accent-rose-border)] bg-[var(--accent-rose-subtle)] p-3 text-xs text-[var(--status-danger)] flex items-start justify-between gap-2"
        >
          <div className="flex items-start gap-2">
            <Icon name="warning" size={16} className="shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Fechar alerta"
            className="p-1 text-[var(--status-danger)] cursor-pointer"
          >
            <Icon name="close" size={14} />
          </button>
        </div>
      )}
    </div>
  );
};
