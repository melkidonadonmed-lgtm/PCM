export const PATIENT_CONTEXT_SWITCH_EVENT = "prescmed:patient-context-switch";
export const VAULT_OUTBOX_CHANGED_EVENT = "prescmed:vault-outbox-changed";
export const HOSPITAL_BEDS_SYNCED_EVENT = "prescmed:hospital-beds-synced";
export const ACTIVE_CONSULTATION_CLEARED_EVENT = "prescmed:active-consultation-cleared";

export interface PatientContextSwitchDetail {
  encounterId: string | null;
  patientId: string;
  revision: number;
}

type EditorDraftFlusher = () => Promise<void>;

let activeEditorDraftFlusher: EditorDraftFlusher | null = null;

export function registerEditorDraftFlusher(flusher: EditorDraftFlusher | null): () => void {
  activeEditorDraftFlusher = flusher;
  return () => {
    if (activeEditorDraftFlusher === flusher) {
      activeEditorDraftFlusher = null;
    }
  };
}

export async function flushRegisteredEditorDraftNow(): Promise<void> {
  if (!activeEditorDraftFlusher) return;
  try {
    await activeEditorDraftFlusher();
  } catch (err) {
    console.warn("[PresCMed] Falha ao descarregar rascunho ativo do editor:", err);
  }
}

export function dispatchPatientContextSwitchEvent(detail: PatientContextSwitchDetail): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<PatientContextSwitchDetail>(PATIENT_CONTEXT_SWITCH_EVENT, { detail }),
  );
}

export function dispatchVaultOutboxChangedEvent(): void {
  if (typeof window === "undefined" || typeof Event !== "function") return;
  window.dispatchEvent(new Event(VAULT_OUTBOX_CHANGED_EVENT));
}

export function dispatchHospitalBedsSyncedEvent(): void {
  if (typeof window === "undefined" || typeof Event !== "function") return;
  window.dispatchEvent(new Event(HOSPITAL_BEDS_SYNCED_EVENT));
}

export function dispatchActiveConsultationClearedEvent(): void {
  if (typeof window === "undefined" || typeof Event !== "function") return;
  window.dispatchEvent(new Event(ACTIVE_CONSULTATION_CLEARED_EVENT));
}
