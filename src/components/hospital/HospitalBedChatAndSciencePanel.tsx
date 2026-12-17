import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import type {
  A2uiCardPayload,
  AiGroundingCitation,
  AiReasoningMode,
} from "../../../shared/contracts/ai";
import {
  useOptionalClinicalSessionActions,
  useOptionalClinicalSessionState,
} from "../../contexts/ClinicalSessionContext";
import type {
  HospitalBedChatMessage,
  HospitalBedPatientRecord,
} from "../../core/domain/clinicalEntities";
import { DEFAULT_PATIENT } from "../../hooks/usePrescriptionSession";
import { DEFAULT_LGPD_CONSENT } from "../../services/lgpdConsentService";
import { SCIENCE_CLINICAL_GUIDELINES } from "../../utils/hospital/hospitalAiAssistantService";
import {
  createHospitalBedAiController,
  type HospitalBedGroundingWarning,
  type HospitalBedStreamStatus,
  type HospitalChatChannel,
  resolveHospitalAiAvailability,
} from "../../utils/hospital/hospitalBedAiController";
import {
  extractStructuredHospitalDataFromRawInput,
  mergeExtractedHospitalDataIntoBed,
} from "../../utils/hospital/hospitalMultimodalIngestor";
import { Icon } from "../Icon";
import { ChatComposerBox } from "../ui/ChatComposerBox";
import { HospitalBedChatFeed } from "./HospitalBedChatFeed";

export interface HospitalBedChatAndSciencePanelProps {
  allBeds: HospitalBedPatientRecord[];
  activeBed: HospitalBedPatientRecord;
  onSelectBed: (bedId: string) => void;
  onUpdateBed: (updated: HospitalBedPatientRecord) => void;
}

export const HospitalBedChatAndSciencePanel: React.FC<HospitalBedChatAndSciencePanelProps> = ({
  allBeds,
  activeBed,
  onSelectBed,
  onUpdateBed,
}) => {
  const sessionState = useOptionalClinicalSessionState();
  const sessionActions = useOptionalClinicalSessionActions();

  const [channel, setChannel] = useState<HospitalChatChannel>("bed_copilot");
  const [reasoningMode, setReasoningMode] = useState<AiReasoningMode>("fast");
  const [promptInput, setPromptInput] = useState("");
  const [attachedFileName, setAttachedFileName] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamStatus, setStreamStatus] = useState<HospitalBedStreamStatus | null>(null);
  const [streamingText, setStreamingText] = useState("");
  const [streamingCards, setStreamingCards] = useState<A2uiCardPayload[]>([]);
  const [streamingCitations, setStreamingCitations] = useState<AiGroundingCitation[]>([]);
  const [groundingWarning, setGroundingWarning] = useState<HospitalBedGroundingWarning | null>(
    null,
  );
  const [recordingState, setRecordingState] = useState({
    isRecording: false,
    recordingSec: 0,
    isTranscribing: false,
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine !== false : true,
  );
  const [isImporting, setIsImporting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);
  const activeBedRef = useRef(activeBed);
  activeBedRef.current = activeBed;
  const onUpdateBedRef = useRef(onUpdateBed);
  onUpdateBedRef.current = onUpdateBed;

  const sessionContextRef = useRef({
    isOnline,
    cloudUser: sessionState?.cloudUser ?? null,
    lgpdConsent: sessionState?.lgpdConsent ?? DEFAULT_LGPD_CONSENT,
    patient: sessionState?.patient ?? DEFAULT_PATIENT,
    prescriptionItems: sessionState?.prescriptionItems ?? [],
    selectedExams: sessionState?.selectedExams ?? [],
  });
  sessionContextRef.current = {
    isOnline,
    cloudUser: sessionState?.cloudUser ?? null,
    lgpdConsent: sessionState?.lgpdConsent ?? DEFAULT_LGPD_CONSENT,
    patient: sessionState?.patient ?? DEFAULT_PATIENT,
    prescriptionItems: sessionState?.prescriptionItems ?? [],
    selectedExams: sessionState?.selectedExams ?? [],
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const controller = useMemo(
    () =>
      createHospitalBedAiController({
        getActiveBed: () => activeBedRef.current,
        getSessionContext: () => sessionContextRef.current,
        onUpdateBed: (updated) => onUpdateBedRef.current(updated),
        onStreamingChange: setIsStreaming,
        onStreamStatusChange: setStreamStatus,
        onStreamingTextChange: setStreamingText,
        onStreamingCardsChange: setStreamingCards,
        onStreamingCitationsChange: setStreamingCitations,
        onGroundingWarning: setGroundingWarning,
        onRecordingStateChange: setRecordingState,
        onTranscriptReady: (text) =>
          setPromptInput((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text)),
        onError: setErrorMessage,
      }),
    [],
  );

  useEffect(() => controller.mount(), [controller]);

  // Aborta stream/ditado/upload imediatamente ao trocar de leito para impedir vazamento entre pacientes
  const prevBedIdRef = useRef(activeBed.id);
  useEffect(() => {
    if (prevBedIdRef.current !== activeBed.id) {
      prevBedIdRef.current = activeBed.id;
      uploadAbortRef.current?.abort();
      uploadAbortRef.current = null;
      setIsImporting(false);
      setAttachedFileName(null);
      controller.handleBedChanged(activeBed.id);
    }
    return () => {
      uploadAbortRef.current?.abort();
      uploadAbortRef.current = null;
      controller.abortStream();
    };
  }, [activeBed.id, controller]);

  useEffect(() => {
    const el = feedRef.current;
    if (el && (activeBed.chatMessages.length > 0 || streamingText || streamingCards.length > 0)) {
      el.scrollTop = el.scrollHeight;
    }
  }, [activeBed.chatMessages.length, streamingText, streamingCards.length]);

  const availability = resolveHospitalAiAvailability({
    isOnline,
    cloudUser: sessionState?.cloudUser ?? null,
    lgpdConsent: sessionState?.lgpdConsent ?? DEFAULT_LGPD_CONSENT,
  });

  const handleClearBedChat = () => {
    if (isStreaming || activeBed.chatMessages.length === 0) return;
    setErrorMessage(null);
    setGroundingWarning(null);
    onUpdateBed({
      ...activeBed,
      chatMessages: [],
      updatedAt: Date.now(),
    });
  };

  const handleSendMessage = (customPrompt?: string, channelOverride?: HospitalChatChannel) => {
    const text = (customPrompt !== undefined ? customPrompt : promptInput).trim();
    if (!text || isStreaming) return;
    if (customPrompt === undefined) setPromptInput("");
    const fileLabel = attachedFileName;
    setAttachedFileName(null);
    void controller.sendMessage({
      prompt: text,
      channel: channelOverride ?? channel,
      reasoningMode,
      attachedFileName: fileLabel,
    });
  };

  const handleAttachFileInChat = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || isImporting) return;
    const originBedId = activeBedRef.current.id;
    setAttachedFileName(file.name);
    setErrorMessage(null);

    const isBinaryDocument = /\.(pdf|docx|png|jpe?g|webp|heic|heif)$/i.test(file.name);
    if (isBinaryDocument) {
      if (!availability.canUseCloudAi) {
        setAttachedFileName(null);
        setErrorMessage(
          `Anexo "${file.name}" (PDF/DOCX/imagem) requer login Google e consentimento IA ativo para leitura multimodal.`,
        );
        return;
      }
      const uploadController = new AbortController();
      uploadAbortRef.current?.abort();
      uploadAbortRef.current = uploadController;
      setIsImporting(true);
      try {
        const [{ apiClient }, { AI_LIMITS }] = await Promise.all([
          import("../../services/api/apiClient"),
          import("../../../shared/contracts/ai"),
        ]);
        if (activeBedRef.current.id !== originBedId || uploadController.signal.aborted) return;
        if (file.size > AI_LIMITS.MAX_UPLOAD_BYTES) {
          setAttachedFileName(null);
          setErrorMessage("Arquivo excede o limite máximo de 15 MB.");
          return;
        }
        const formData = new FormData();
        formData.append("file", file);
        const imported = await apiClient.postMultipart<
          import("../../../shared/contracts/ai").AiImportDocumentResponse
        >("/api/v1/ai/import-document", formData, uploadController.signal);
        if (activeBedRef.current.id !== originBedId || uploadController.signal.aborted) return;
        const summaryParts: string[] = [];
        if (imported.card.extractedSummary) summaryParts.push(imported.card.extractedSummary);
        if (imported.card.extractedExams?.length) {
          const examSummary = imported.card.extractedExams
            .map((ex) =>
              typeof ex === "string"
                ? ex
                : [ex.name, ex.resultSummary, ex.dateBr].filter(Boolean).join(" — "),
            )
            .filter(Boolean)
            .join(", ");
          if (examSummary) {
            summaryParts.push(`Exames extraídos: ${examSummary}`);
          }
        }
        const sysMsg: HospitalBedChatMessage = {
          id: `sys-${Date.now()}`,
          role: "assistant",
          channel: "bed_copilot",
          content:
            summaryParts.join("\n\n") ||
            `Documento "${file.name}" lido via motor multimodal Gemini. Verifique o card estruturado abaixo.`,
          cards: [imported.card],
          attachedFileName: file.name,
          createdAtIso: new Date().toISOString(),
          isOfflineFallback: false,
        };
        const latestBed = activeBedRef.current;
        if (latestBed.id !== originBedId) return;
        onUpdateBedRef.current({
          ...latestBed,
          chatMessages: [...latestBed.chatMessages, sysMsg].slice(-50),
          updatedAt: Date.now(),
        });
        setAttachedFileName(null);
      } catch (err) {
        if (activeBedRef.current.id !== originBedId || uploadController.signal.aborted) return;
        setAttachedFileName(null);
        setErrorMessage(
          err instanceof Error && err.message
            ? err.message
            : `Não foi possível ler o anexo "${file.name}" via motor multimodal.`,
        );
      } finally {
        if (uploadAbortRef.current === uploadController) {
          uploadAbortRef.current = null;
          setIsImporting(false);
        }
      }
      return;
    }

    try {
      const textContent = await file.text();
      if (activeBedRef.current.id !== originBedId) return;
      const extracted = extractStructuredHospitalDataFromRawInput(
        textContent,
        `Anexo Chat: ${file.name}`,
      );
      if (extracted.extractedFieldsCount > 0) {
        const latestBed = activeBedRef.current;
        if (latestBed.id !== originBedId) return;
        const merged = mergeExtractedHospitalDataIntoBed(latestBed, extracted);
        const sysMsg: HospitalBedChatMessage = {
          id: `sys-${Date.now()}`,
          role: "assistant",
          channel: "bed_copilot",
          content: `Arquivo "${file.name}" processado sob Diretriz de Rigor Terapêutico: ${extracted.extractedFieldsCount} campos verificados e integrados em ordem cronológica ao Leito ${latestBed.wardAndBed}.`,
          attachedFileName: file.name,
          createdAtIso: new Date().toISOString(),
          isOfflineFallback: true,
        };
        onUpdateBedRef.current({
          ...merged,
          chatMessages: [...merged.chatMessages, sysMsg].slice(-50),
        });
        setAttachedFileName(null);
      } else {
        setAttachedFileName(null);
        setErrorMessage(
          `Nenhum campo clínico estruturado reconhecido no arquivo "${file.name}". Cole os dados no chat para análise.`,
        );
      }
    } catch {
      if (activeBedRef.current.id !== originBedId) return;
      setAttachedFileName(null);
      setErrorMessage(`Não foi possível ler o arquivo "${file.name}".`);
    }
  };

  const activeChannelIcon = channel === "science_protocol" ? "science" : "clinical_notes";

  return (
    <div
      data-state={isStreaming ? "loading" : "idle"}
      aria-busy={isStreaming}
      className="grid grid-cols-1 lg:grid-cols-12 gap-3"
    >
      {/* Coluna Principal: Assistente IA do Leito + Agente Science (Gemini) */}
      <div className="lg:col-span-8 card-surface rounded-2xl border border-[var(--border-subtle)] p-3.5 sm:p-4 flex flex-col justify-between min-h-96 space-y-3">
        {/* Topo com Seletor Instantâneo de Leito e Modos do Motor Gemini */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <label
              htmlFor="chat-instant-bed-selector"
              className="text-xs font-bold text-[var(--text-muted)] shrink-0"
            >
              Leito Ativo:
            </label>
            <div className="relative">
              <select
                id="chat-instant-bed-selector"
                value={activeBed.id}
                onChange={(e) => onSelectBed(e.target.value)}
                className="pcm-select tactile-input appearance-none h-11 min-h-[44px] pl-3 pr-9 rounded-lg text-xs font-bold text-[var(--text-main)] clinical-tabular-nums cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
              >
                {allBeds.map((b) => (
                  <option key={b.id} value={b.id}>
                    EF/LT {b.wardAndBed} — {b.patientNameOrInitials || "Sem ID"}
                  </option>
                ))}
              </select>
              <Icon
                name="expand_more"
                size={16}
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--hairline)] bg-[var(--surface-chip-muted)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-secondary)]">
              <Icon
                name={activeChannelIcon}
                size={14}
                className="text-[var(--ink-clinical)] shrink-0"
              />
              <span>
                {channel === "science_protocol"
                  ? "Agente Science (Evidências Web)"
                  : "Assistente do Leito"}
              </span>
            </span>
            {activeBed.chatMessages.length > 0 && (
              <button
                type="button"
                data-testid="hospital-clear-chat-btn"
                disabled={isStreaming}
                onClick={handleClearBedChat}
                title="Limpar conversa deste leito (mantém prontuário, exames e condutas)"
                aria-label="Limpar conversa do leito"
                className="chip-neutral touch-target min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)]"
              >
                <Icon name="ink_eraser" size={14} />
                <span>Limpar conversa</span>
              </button>
            )}
          </div>
        </div>

        {/* Banner Transparente de Modo Offline / Local quando sem rede, login ou LGPD IA */}
        {!availability.canUseCloudAi && (
          <div
            role="status"
            data-testid="hospital-ai-offline-banner"
            className="rounded-xl border border-[var(--accent-amber-border)] bg-[var(--accent-amber-subtle)] p-3 text-xs text-[var(--text-main)] flex flex-wrap items-start justify-between gap-2"
          >
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <Icon
                name="hard_drive"
                size={16}
                className="text-[var(--ink-warning)] shrink-0 mt-0.5"
              />
              <div className="space-y-0.5 min-w-0">
                <p className="font-bold text-[var(--ink-primary)]">{availability.bannerTitle}</p>
                <p className="text-[var(--ink-secondary)]">{availability.bannerDetail}</p>
              </div>
            </div>
            {availability.offlineReason === "lgpd_consent_required" &&
              sessionActions?.openLgpdModal && (
                <button
                  type="button"
                  onClick={sessionActions.openLgpdModal}
                  className="btn-tactile-secondary touch-target min-h-[44px] px-3 rounded-xl text-xs font-semibold cursor-pointer shrink-0"
                >
                  Configurar Consentimento LGPD
                </button>
              )}
          </div>
        )}

        <HospitalBedChatFeed
          feedRef={feedRef}
          activeBed={activeBed}
          isStreaming={isStreaming}
          streamStatus={streamStatus}
          streamingText={streamingText}
          streamingCards={streamingCards}
          streamingCitations={streamingCitations}
          groundingWarning={groundingWarning}
          errorMessage={errorMessage}
          onAbortStream={controller.abortStream}
          onDismissError={() => setErrorMessage(null)}
        />

        {/* Caixa de Entrada Unificada estilo Google AI Studio */}
        <div className="pt-2 border-t border-[var(--border-subtle)]">
          <input
            id="hospital-chat-file-upload"
            name="hospitalChatFile"
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp,.heic,.heif"
            onChange={handleAttachFileInChat}
            className="hidden"
            tabIndex={-1}
            aria-label="Anexar arquivo ao chat do leito"
          />

          <ChatComposerBox
            textareaId="hospital-chat-prompt-input"
            textareaName="hospitalChatPrompt"
            value={promptInput}
            onChange={setPromptInput}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            placeholder={
              channel === "science_protocol"
                ? "Ex.: Critérios SBPT/IDSA de switch oral ou ajuste KDIGO (Shift+Enter para nova linha)..."
                : "Ex.: Avaliar evolução das 24h, sugerir conduta ou preparar pendências (Shift+Enter para nova linha)..."
            }
            ariaLabel="Mensagem para o assistente do leito ou Agente Science"
            pendingAttachment={
              attachedFileName
                ? { name: attachedFileName, onRemove: () => setAttachedFileName(null) }
                : null
            }
            toolsButtonTestId="hospital-composer-tools-btn"
            attachAction={{
              label: isImporting ? "Processando arquivo..." : "Enviar arquivo",
              description: "Exame, evolução, DOCX, imagem ou PDF do leito",
              disabled: isStreaming || isImporting,
              title: "Enviar arquivo de exame ou evolução no chat",
              onClick: () => fileInputRef.current?.click(),
              testId: "hospital-composer-upload-btn",
            }}
            toggles={[
              {
                id: "web",
                label: "Busca na Web (Agente Science)",
                description: "Diretrizes Tier 1/2 e evidências médicas",
                activeChipLabel: "Web · Science",
                icon: "science",
                checked: channel === "science_protocol",
                onToggle: () =>
                  setChannel((c) =>
                    c === "science_protocol" ? "bed_copilot" : "science_protocol",
                  ),
                showActiveChip: true,
                testId: "hospital-web-mode-toggle",
                switchTestId: "hospital-web-switch",
              },
              {
                id: "thinking",
                label: "Thinking",
                description: "Análise Profunda (raciocínio estendido no leito)",
                activeChipLabel: "Thinking",
                icon: "neurology",
                checked: reasoningMode === "deep",
                onToggle: () => setReasoningMode((m) => (m === "deep" ? "fast" : "deep")),
                showActiveChip: true,
                testId: "hospital-deep-mode-toggle",
                switchTestId: "hospital-thinking-switch",
              },
            ]}
            dictation={{
              isRecording: recordingState.isRecording,
              isTranscribing: recordingState.isTranscribing,
              recordingSec: recordingState.recordingSec,
              disabled: recordingState.isTranscribing || isStreaming || isImporting,
              testId: "hospital-dictate-btn",
              onToggle: () => void controller.toggleDictation(),
              onCancel: controller.cancelDictation,
            }}
            isStreaming={isStreaming}
            canSend={!isStreaming && Boolean(promptInput.trim())}
            onSend={() => handleSendMessage()}
            onAbort={controller.abortStream}
          />
        </div>
      </div>

      {/* Coluna Lateral: Biblioteca Rápida do Agente Science (Diretrizes e Protocolos Mundiais) */}
      <div className="lg:col-span-4 card-surface rounded-2xl border border-[var(--border-subtle)] p-3.5 sm:p-4 space-y-3">
        <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2.5">
          <Icon name="science" size={18} className="text-[var(--ink-clinical)]" />
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-main)]">
              Agente Science — Diretrizes
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              {availability.canUseCloudAi
                ? "Busca evidências Tier 1/2 (allowlist científica)"
                : "Biblioteca local offline (conecte para busca web)"}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          {SCIENCE_CLINICAL_GUIDELINES.map((g) => (
            <button
              key={g.id}
              type="button"
              disabled={isStreaming}
              onClick={() => {
                setChannel("science_protocol");
                handleSendMessage(
                  `Discutir conduta segundo: ${g.title} (${g.societyAndYear})`,
                  "science_protocol",
                );
              }}
              className="tactile-card-interactive w-full text-left p-3 rounded-xl space-y-1 cursor-pointer disabled:opacity-50"
            >
              <span className="block text-xs font-bold text-[var(--text-main)]">{g.title}</span>
              <p className="text-[11px] font-semibold text-[var(--ink-clinical)]">
                {g.societyAndYear}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
