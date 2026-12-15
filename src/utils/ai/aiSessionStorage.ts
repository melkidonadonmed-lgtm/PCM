import { AI_LIMITS, type AiChatTurnStep } from "../../../shared/contracts/ai";
import { db, type LocalAiSessionRecord } from "../../services/db";
import { AI_ABORT_STREAMS_EVENT } from "../../services/lgpdConsentService";

const MAX_STORED_TURNS_PER_SESSION = 50;
const memorySessions = new Map<string, LocalAiSessionRecord>();
let boundAbortWindow: unknown = null;

export function clearLocalAiSessionsCache(): void {
  memorySessions.clear();
}

function ensureAbortListenerBound(): void {
  if (
    typeof window !== "undefined" &&
    typeof window.addEventListener === "function" &&
    boundAbortWindow !== window
  ) {
    boundAbortWindow = window;
    window.addEventListener(AI_ABORT_STREAMS_EVENT, clearLocalAiSessionsCache);
  }
}

ensureAbortListenerBound();

function hasIndexedDb(): boolean {
  return typeof indexedDB !== "undefined";
}

function normalizeSessionRecord(session: LocalAiSessionRecord): LocalAiSessionRecord {
  const trimmedTurns = session.turns.slice(-MAX_STORED_TURNS_PER_SESSION);
  return {
    id: session.id,
    title: session.title.trim() || "Nova conversa clínica",
    turns: trimmedTurns,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
  };
}

/**
 * Lista todas as sessões de chat IA armazenadas localmente no IndexedDB (Dexie v4),
 * ordenadas da mais recente para a mais antiga.
 */
export async function listLocalAiSessions(): Promise<LocalAiSessionRecord[]> {
  ensureAbortListenerBound();
  if (hasIndexedDb()) {
    try {
      return await db.aiSessions.orderBy("updatedAt").reverse().toArray();
    } catch {
      // Fallback em memória para ambientes sem IndexedDB funcional
    }
  }
  return Array.from(memorySessions.values()).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getLocalAiSession(id: string): Promise<LocalAiSessionRecord | null> {
  ensureAbortListenerBound();
  if (!id) return null;
  if (hasIndexedDb()) {
    try {
      return (await db.aiSessions.get(id)) ?? null;
    } catch {
      // Fallback em memória
    }
  }
  return memorySessions.get(id) ?? null;
}

export async function saveLocalAiSession(session: LocalAiSessionRecord): Promise<void> {
  ensureAbortListenerBound();
  const normalized = normalizeSessionRecord(session);

  if (hasIndexedDb()) {
    await db.aiSessions.put(normalized);
  }
  memorySessions.set(normalized.id, normalized);
}

export async function deleteLocalAiSession(sessionId: string): Promise<void> {
  if (!sessionId) return;
  ensureAbortListenerBound();
  memorySessions.delete(sessionId);
  if (hasIndexedDb()) {
    try {
      await db.aiSessions.delete(sessionId);
    } catch {
      // Fallback em memória para ambientes sem IndexedDB funcional
    }
  }
}

export async function clearLocalAiSessions(): Promise<void> {
  memorySessions.clear();
  if (hasIndexedDb()) {
    await db.aiSessions.clear();
  }
}

/**
 * Seleciona a janela recente de turnos para reenvio stateless (`store: false`),
 * respeitando simultaneamente `MAX_HISTORY_TURNS` e `MAX_HISTORY_CHARS`.
 */
export function sliceHistoryForApi(turns: readonly AiChatTurnStep[]): AiChatTurnStep[] {
  const recent = turns.slice(-AI_LIMITS.MAX_HISTORY_TURNS);
  const selected: AiChatTurnStep[] = [];
  let accumulatedChars = 0;

  for (let i = recent.length - 1; i >= 0; i -= 1) {
    const turn = recent[i];
    const turnChars = turn.text.length + (turn.cards ? JSON.stringify(turn.cards).length : 0);
    if (selected.length > 0 && accumulatedChars + turnChars > AI_LIMITS.MAX_HISTORY_CHARS) {
      break;
    }
    if (selected.length === 0 && turnChars > AI_LIMITS.MAX_HISTORY_CHARS) {
      selected.unshift({
        ...turn,
        text: turn.text.slice(0, AI_LIMITS.MAX_HISTORY_CHARS),
        cards: undefined,
      });
      break;
    }
    selected.unshift(turn);
    accumulatedChars += turnChars;
  }

  while (selected.length > 0 && selected[0].role === "model") {
    selected.shift();
  }

  return selected;
}
