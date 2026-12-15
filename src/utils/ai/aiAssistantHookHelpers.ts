import type {
  AiChatSurface,
  AiChatTurnStep,
  AiGroundingCitation,
  AiStreamStatusPhase,
} from "../../../shared/contracts/ai";
import type { HospitalBedPatientRecord } from "../../core/domain/clinicalEntities";
import type { LocalAiSessionRecord } from "../../services/db";

export interface UiChatTurn extends AiChatTurnStep {
  citations?: AiGroundingCitation[];
}

export interface UseClinicalAiAssistantOptions {
  surface?: AiChatSurface;
  activeBedOverride?: HospitalBedPatientRecord | null;
}

export interface AiStreamStatusState {
  phase: AiStreamStatusPhase;
  label: string;
}

export interface AiGroundingWarningState {
  message: string;
  filteredOutCount: number;
}

export function createAiSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `ai-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createEmptyAiSession(): LocalAiSessionRecord {
  const now = Date.now();
  return {
    id: createAiSessionId(),
    title: "Nova conversa clínica",
    turns: [],
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Sincroniza a sessão ativa contra o banco local sem nunca substituir uma
 * sessão nova/limpa (ex.: após troca de paciente) pela última conversa salva
 * de outro paciente (`all[0]`).
 */
export function resolveRefreshedActiveSession(
  all: readonly LocalAiSessionRecord[],
  prev: LocalAiSessionRecord,
): LocalAiSessionRecord {
  return all.find((s) => s.id === prev.id) ?? prev;
}
