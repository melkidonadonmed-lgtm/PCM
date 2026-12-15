import type React from "react";
import type { DocumentsSubTab } from "../components/ClinicalDocumentsHub";
import type { HospitalBedPatientRecord } from "../core/domain/clinicalEntities";
import type { DoctorUserProfile } from "../services/cloud/cloudAuthService";
import type {
  ActiveTab,
  DoctorProfile,
  ExamItem,
  LgpdConsentPreferences,
  LmeMedicationRow,
  MedicalCertificate,
  MedicalReferral,
  Patient,
  PrescriptionItem,
  SusDocumentId,
  SusFilledFormData,
  WorkContext,
} from "../types";
import type { TipoDocumento } from "../utils/documentoClinico";

export const AI_UNDO_TTL_MS = 10_000;

export interface PendingSusDraft {
  docId: SusDocumentId;
  fields: Partial<SusFilledFormData>;
  lmeMedications?: LmeMedicationRow[];
  overwriteExisting: boolean;
  createdAt: number;
}

export interface ActiveEditorSnapshot {
  title: string;
  plainText: string;
  documentId?: string;
  updatedAt?: number;
}

export type PrescriptionItemUpdate = Partial<PrescriptionItem> & { id: string };

export interface HospitalBedActionPatch {
  evolutionAppendText?: string;
  conductUpdateText?: string;
  addPendingItems?: string[];
  completePendingItems?: string[];
}

export interface ShowToastOptions {
  undoable?: boolean;
}

export interface ClinicalSessionState {
  activeTab: ActiveTab;
  documentsSubTab?: DocumentsSubTab;
  doctor: DoctorProfile;
  patient: Patient;
  activeContext: WorkContext | null;
  prescriptionItems: PrescriptionItem[];
  selectedExams: ExamItem[];
  examIndication: string;
  certificate: MedicalCertificate;
  referral: MedicalReferral;
  lgpdConsent: LgpdConsentPreferences;
  cloudUser: DoctorUserProfile | null;
  activeHospitalBed: HospitalBedPatientRecord | null;
  pendingSusDraft: PendingSusDraft | null;
  canUndoAiAction: boolean;
}

export interface ClinicalSessionActions {
  setPatient: React.Dispatch<React.SetStateAction<Patient>>;
  setPrescriptionItems: React.Dispatch<React.SetStateAction<PrescriptionItem[]>>;
  addPrescriptionItems: (items: PrescriptionItem[], sourceLabel: string) => void;
  replacePrescriptionItems: (items: PrescriptionItem[], sourceLabel: string) => void;
  updatePrescriptionItems: (updates: PrescriptionItemUpdate[], label: string) => void;
  removePrescriptionItems: (itemIds: string[], label: string) => void;
  setSelectedExams: React.Dispatch<React.SetStateAction<ExamItem[]>>;
  mergeExams: (exams: ExamItem[], indication?: string) => void;
  setExamIndication: React.Dispatch<React.SetStateAction<string>>;
  setCertificate: React.Dispatch<React.SetStateAction<MedicalCertificate>>;
  setReferral: React.Dispatch<React.SetStateAction<MedicalReferral>>;
  applySusFormDraft: (
    draft: {
      docId: SusDocumentId;
      fields: Partial<SusFilledFormData>;
      lmeMedications?: LmeMedicationRow[];
    },
    opts?: { overwriteExisting?: boolean; sourceLabel?: string },
  ) => void;
  consumePendingSusDraft: () => void;
  applyHospitalBedAction: (bedId: string, patch: HospitalBedActionPatch, label: string) => void;
  openScoreCalculator: (calculatorId: string) => void;
  setActiveEditorSnapshot: (snapshot: ActiveEditorSnapshot | null) => void;
  getActiveEditorSnapshot: () => ActiveEditorSnapshot | null;
  undoLastAiAction: () => void;
  selectTab: (tab: ActiveTab) => void;
  navigateToPrint: (type?: TipoDocumento) => void;
  navigateToEditor: () => void;
  navigateToEditorWithHtml: (
    html: string,
    title: string,
    type?: "prescription" | "referral" | "certificate" | "sus" | "custom",
  ) => void;
  openLgpdModal: () => void;
  showToast: (message: string, opts?: ShowToastOptions) => void;
  startNewConsultation: () => void;
}

export interface ClinicalSessionBridgeParams
  extends Omit<ClinicalSessionState, "activeHospitalBed" | "pendingSusDraft" | "canUndoAiAction"> {
  activeHospitalBed?: HospitalBedPatientRecord | null;
  hospitalBeds?: HospitalBedPatientRecord[];
  activeHospitalBedId?: string;
  updateHospitalBed?: (updated: HospitalBedPatientRecord) => void;
  selectSusDoc?: (docId: SusDocumentId) => void;
  openScoreCalculator?: (calculatorId: string) => void;
  setPatient: React.Dispatch<React.SetStateAction<Patient>>;
  setPrescriptionItems: React.Dispatch<React.SetStateAction<PrescriptionItem[]>>;
  addPrescriptionItems: (items: PrescriptionItem[], sourceLabel: string) => void;
  setSelectedExams: React.Dispatch<React.SetStateAction<ExamItem[]>>;
  setExamIndication: React.Dispatch<React.SetStateAction<string>>;
  setCertificate: React.Dispatch<React.SetStateAction<MedicalCertificate>>;
  setReferral: React.Dispatch<React.SetStateAction<MedicalReferral>>;
  selectTab: (tab: ActiveTab) => void;
  navigateToPrint: (type?: TipoDocumento) => void;
  navigateToEditor: () => void;
  navigateToEditorWithHtml: (
    html: string,
    title: string,
    type?: "prescription" | "referral" | "certificate" | "sus" | "custom",
  ) => void;
  openLgpdModal: () => void;
  showToast: (message: string, opts?: ShowToastOptions) => void;
  startNewConsultation: () => void;
}

type AiUndoSnapshot =
  | { kind: "prescription"; previousItems: PrescriptionItem[] }
  | { kind: "hospital_bed"; previousBed: HospitalBedPatientRecord };

function normalizeKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/**
 * Mescla novos exames solicitados com a seleção atual sem duplicar por nome normalizado.
 */
export function mergeExamItemsDedup(current: ExamItem[], incoming: ExamItem[]): ExamItem[] {
  if (incoming.length === 0) return current;
  const seen = new Set(current.map((item) => normalizeKey(item.name)));
  const merged = [...current];
  for (const exam of incoming) {
    const key = normalizeKey(exam.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push({ ...exam, selected: true });
  }
  return merged.length === current.length ? current : merged;
}

function stripUndefinedFields(patch: PrescriptionItemUpdate): Partial<PrescriptionItem> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) {
      cleaned[key] = value;
    }
  }
  return cleaned as Partial<PrescriptionItem>;
}

/**
 * Conta quantos IDs únicos existentes na receita correspondem às atualizações recebidas.
 */
export function countUniqueMatchedPrescriptionUpdates(
  current: readonly PrescriptionItem[],
  updates: readonly PrescriptionItemUpdate[],
): number {
  if (current.length === 0 || updates.length === 0) return 0;
  const existingIds = new Set(current.map((item) => item.id));
  const matchedIds = new Set<string>();
  for (const upd of updates) {
    if (upd.id && existingIds.has(upd.id)) {
      matchedIds.add(upd.id);
    }
  }
  return matchedIds.size;
}

/**
 * Atualiza apenas os itens de receita cujos IDs correspondam aos alvos, ignorando chaves
 * `undefined` para impedir sobrescrita acidental de campos obrigatórios.
 */
export function applyPrescriptionItemUpdates(
  current: PrescriptionItem[],
  updates: readonly PrescriptionItemUpdate[],
): PrescriptionItem[] {
  if (updates.length === 0 || current.length === 0) return current;
  const byId = new Map<string, Partial<PrescriptionItem>>();
  for (const upd of updates) {
    if (!upd.id) continue;
    const prevPatch = byId.get(upd.id) ?? {};
    byId.set(upd.id, { ...prevPatch, ...stripUndefinedFields(upd) });
  }
  if (byId.size === 0) return current;

  let changed = false;
  const next = current.map((item) => {
    const patch = byId.get(item.id);
    if (!patch) return item;
    changed = true;
    return { ...item, ...patch, id: item.id };
  });
  return changed ? next : current;
}

/**
 * Remove da receita apenas os itens cujos IDs estejam listados em `itemIds`.
 */
export function removePrescriptionItemsById(
  current: PrescriptionItem[],
  itemIds: readonly string[],
): PrescriptionItem[] {
  if (itemIds.length === 0 || current.length === 0) return current;
  const targetSet = new Set(itemIds.filter(Boolean));
  if (targetSet.size === 0) return current;
  const next = current.filter((item) => !targetSet.has(item.id));
  return next.length === current.length ? current : next;
}

/**
 * Aplica alterações estruturadas (evolução, conduta e pendências) em um leito hospitalar.
 */
export function applyHospitalBedPatch(
  bed: HospitalBedPatientRecord,
  patch: HospitalBedActionPatch,
): HospitalBedPatientRecord {
  const appendText = patch.evolutionAppendText?.trim();
  const nextEvolution = appendText
    ? bed.evolution24h.trim()
      ? `${bed.evolution24h.trim()}\n${appendText}`
      : appendText
    : bed.evolution24h;

  const nextConductList = [...bed.conductList];
  if (patch.conductUpdateText?.trim()) {
    const seenConduct = new Set(nextConductList.map(normalizeKey));
    for (const rawLine of patch.conductUpdateText.split(/\r?\n/)) {
      const cleaned = rawLine.replace(/^[-•*]\s*/, "").trim();
      if (!cleaned) continue;
      const key = normalizeKey(cleaned);
      if (seenConduct.has(key)) continue;
      seenConduct.add(key);
      nextConductList.push(cleaned);
    }
  }

  const completedKeys = new Set(
    (patch.completePendingItems ?? []).map(normalizeKey).filter(Boolean),
  );
  const nextPendingList = bed.pendingItemsList.filter(
    (item) => !completedKeys.has(normalizeKey(item)),
  );
  const seenPending = new Set(nextPendingList.map(normalizeKey));
  for (const rawPending of patch.addPendingItems ?? []) {
    const cleaned = rawPending.replace(/^[-•*]\s*/, "").trim();
    if (!cleaned) continue;
    const key = normalizeKey(cleaned);
    if (seenPending.has(key)) continue;
    seenPending.add(key);
    nextPendingList.push(cleaned);
  }

  return {
    ...bed,
    evolution24h: nextEvolution,
    conductList: nextConductList,
    pendingItemsList: nextPendingList,
    updatedAt: Date.now(),
  };
}

/**
 * Resolve o leito alvo de forma segura contra mutação cross-patient:
 * quando `bedId` é informado explicitamente e não existe, retorna `null` (nunca cai em outro leito).
 */
export function resolveHospitalBedTarget(
  params: ClinicalSessionBridgeParams,
  bedId: string,
): HospitalBedPatientRecord | null {
  const trimmedBedId = bedId.trim();
  if (trimmedBedId) {
    if (params.hospitalBeds && params.hospitalBeds.length > 0) {
      return params.hospitalBeds.find((b) => b.id === trimmedBedId) ?? null;
    }
    return params.activeHospitalBed?.id === trimmedBedId ? params.activeHospitalBed : null;
  }
  if (params.hospitalBeds && params.hospitalBeds.length > 0 && params.activeHospitalBedId) {
    return params.hospitalBeds.find((b) => b.id === params.activeHospitalBedId) ?? null;
  }
  return params.activeHospitalBed ?? null;
}

function cloneBedSnapshot(bed: HospitalBedPatientRecord): HospitalBedPatientRecord {
  return typeof structuredClone === "function"
    ? structuredClone(bed)
    : (JSON.parse(JSON.stringify(bed)) as HospitalBedPatientRecord);
}

export interface ClinicalBridgeControllerOptions {
  getParams: () => ClinicalSessionBridgeParams;
  onCanUndoChange: (canUndo: boolean) => void;
  onPendingSusDraftChange: (draft: PendingSusDraft | null) => void;
  undoTtlMs?: number;
}

/**
 * Núcleo desacoplado das ações da ponte clínica (com Undo de 10s, snapshot do Editor via ref e
 * limpeza transiente em troca/higienização de paciente), testável determinísticamente sem DOM.
 */
export function createClinicalSessionBridgeActions(options: ClinicalBridgeControllerOptions): {
  actions: ClinicalSessionActions;
  clearSessionTransientState: () => void;
  dispose: () => void;
} {
  const ttlMs = options.undoTtlMs ?? AI_UNDO_TTL_MS;
  let lastUndoSnapshot: AiUndoSnapshot | null = null;
  let undoTimer: ReturnType<typeof setTimeout> | null = null;
  let editorSnapshot: ActiveEditorSnapshot | null = null;

  const clearUndo = () => {
    if (undoTimer !== null) {
      clearTimeout(undoTimer);
      undoTimer = null;
    }
    lastUndoSnapshot = null;
    options.onCanUndoChange(false);
  };

  const clearSessionTransientState = () => {
    clearUndo();
    editorSnapshot = null;
    options.onPendingSusDraftChange(null);
  };

  const registerUndo = (snapshot: AiUndoSnapshot) => {
    if (undoTimer !== null) {
      clearTimeout(undoTimer);
    }
    lastUndoSnapshot = snapshot;
    options.onCanUndoChange(true);
    undoTimer = setTimeout(() => {
      undoTimer = null;
      lastUndoSnapshot = null;
      options.onCanUndoChange(false);
    }, ttlMs);
  };

  const actions: ClinicalSessionActions = {
    setPatient: (val) => options.getParams().setPatient(val),
    setPrescriptionItems: (val) => options.getParams().setPrescriptionItems(val),
    addPrescriptionItems: (items, label) => {
      if (items.length === 0) return;
      const params = options.getParams();
      registerUndo({ kind: "prescription", previousItems: [...params.prescriptionItems] });
      params.setPrescriptionItems((prev) => [...prev, ...items]);
      params.showToast(
        `${items.length} ${items.length === 1 ? "item" : "itens"} de ${label} ${
          items.length === 1 ? "adicionado" : "adicionados"
        } à receita.`,
        { undoable: true },
      );
    },
    replacePrescriptionItems: (items, label) => {
      const params = options.getParams();
      registerUndo({ kind: "prescription", previousItems: [...params.prescriptionItems] });
      params.setPrescriptionItems(items);
      params.showToast(
        `Receita substituída por ${items.length} ${items.length === 1 ? "item" : "itens"} (${label}).`,
        { undoable: true },
      );
    },
    updatePrescriptionItems: (updates, label) => {
      if (updates.length === 0) return;
      const params = options.getParams();
      const previousItems = [...params.prescriptionItems];
      const matchedCount = countUniqueMatchedPrescriptionUpdates(previousItems, updates);
      if (matchedCount === 0) return;

      registerUndo({ kind: "prescription", previousItems });
      params.setPrescriptionItems((prev) => applyPrescriptionItemUpdates(prev, updates));
      params.showToast(
        `${matchedCount} ${matchedCount === 1 ? "item atualizado" : "itens atualizados"} na receita (${label}).`,
        { undoable: true },
      );
    },
    removePrescriptionItems: (itemIds, label) => {
      if (itemIds.length === 0) return;
      const params = options.getParams();
      const previousItems = [...params.prescriptionItems];
      const targetSet = new Set(itemIds.filter(Boolean));
      const matchedCount = previousItems.filter((item) => targetSet.has(item.id)).length;
      if (matchedCount === 0) return;

      registerUndo({ kind: "prescription", previousItems });
      params.setPrescriptionItems((prev) => removePrescriptionItemsById(prev, itemIds));
      params.showToast(
        `${matchedCount} ${matchedCount === 1 ? "item removido" : "itens removidos"} da receita (${label}).`,
        { undoable: true },
      );
    },
    setSelectedExams: (val) => options.getParams().setSelectedExams(val),
    mergeExams: (exams, indication) => {
      const params = options.getParams();
      params.setSelectedExams((prev) => mergeExamItemsDedup(prev, exams));
      if (indication?.trim()) {
        params.setExamIndication(indication.trim());
      }
    },
    setExamIndication: (val) => options.getParams().setExamIndication(val),
    setCertificate: (val) => options.getParams().setCertificate(val),
    setReferral: (val) => options.getParams().setReferral(val),
    applySusFormDraft: (draft, opts) => {
      const params = options.getParams();
      options.onPendingSusDraftChange({
        docId: draft.docId,
        fields: draft.fields,
        lmeMedications: draft.lmeMedications,
        overwriteExisting: Boolean(opts?.overwriteExisting),
        createdAt: Date.now(),
      });
      if (params.selectSusDoc) {
        params.selectSusDoc(draft.docId);
      } else {
        params.selectTab("sus");
      }
      params.showToast(
        `Rascunho de guia SUS pronto para revisão (${opts?.sourceLabel ?? "Nüwa"}).`,
        { undoable: false },
      );
    },
    consumePendingSusDraft: () => {
      options.onPendingSusDraftChange(null);
    },
    applyHospitalBedAction: (bedId, patch, label) => {
      const params = options.getParams();
      const targetBed = resolveHospitalBedTarget(params, bedId);
      if (!targetBed || !params.updateHospitalBed) return;
      const previousBed = cloneBedSnapshot(targetBed);
      const nextBed = applyHospitalBedPatch(targetBed, patch);
      registerUndo({ kind: "hospital_bed", previousBed });
      params.updateHospitalBed(nextBed);
      params.showToast(`Leito ${targetBed.wardAndBed} atualizado (${label}).`, { undoable: true });
    },
    openScoreCalculator: (calculatorId) => {
      const params = options.getParams();
      if (params.openScoreCalculator) {
        params.openScoreCalculator(calculatorId);
      } else {
        params.selectTab("scores");
      }
    },
    setActiveEditorSnapshot: (snapshot) => {
      editorSnapshot = snapshot;
    },
    getActiveEditorSnapshot: () => editorSnapshot,
    undoLastAiAction: () => {
      const snapshot = lastUndoSnapshot;
      if (!snapshot) return;
      clearUndo();
      const params = options.getParams();
      if (snapshot.kind === "prescription") {
        params.setPrescriptionItems(snapshot.previousItems);
        params.showToast("Alteração da receita desfeita.", { undoable: false });
        return;
      }
      if (snapshot.kind === "hospital_bed" && params.updateHospitalBed) {
        params.updateHospitalBed(snapshot.previousBed);
        params.showToast(`Alteração no Leito ${snapshot.previousBed.wardAndBed} desfeita.`, {
          undoable: false,
        });
      }
    },
    selectTab: (tab) => options.getParams().selectTab(tab),
    navigateToPrint: (type) => options.getParams().navigateToPrint(type),
    navigateToEditor: () => options.getParams().navigateToEditor(),
    navigateToEditorWithHtml: (html, title, type) =>
      options.getParams().navigateToEditorWithHtml(html, title, type),
    openLgpdModal: () => options.getParams().openLgpdModal(),
    showToast: (msg, opts) => options.getParams().showToast(msg, opts),
    startNewConsultation: () => {
      clearSessionTransientState();
      options.getParams().startNewConsultation();
    },
  };

  return {
    actions,
    clearSessionTransientState,
    dispose: () => {
      if (undoTimer !== null) {
        clearTimeout(undoTimer);
        undoTimer = null;
      }
      lastUndoSnapshot = null;
      editorSnapshot = null;
    },
  };
}
