import type React from "react";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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

export interface ClinicalSessionState {
  activeTab: ActiveTab;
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
  showToast: (message: string) => void;
  startNewConsultation: () => void;
}

const ClinicalSessionStateContext = createContext<ClinicalSessionState | null>(null);
const ClinicalSessionActionsContext = createContext<ClinicalSessionActions | null>(null);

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

/**
 * Atualiza apenas os itens de receita cujos IDs correspondam aos alvos,
 * preservando ordem e integridade dos demais itens.
 */
export function applyPrescriptionItemUpdates(
  current: PrescriptionItem[],
  updates: readonly PrescriptionItemUpdate[],
): PrescriptionItem[] {
  if (updates.length === 0 || current.length === 0) return current;
  const byId = new Map<string, PrescriptionItemUpdate>();
  for (const upd of updates) {
    if (upd.id) byId.set(upd.id, upd);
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

export interface ClinicalSessionProviderProps {
  state: ClinicalSessionState;
  actions: ClinicalSessionActions;
  children?: React.ReactNode;
}

export const ClinicalSessionProvider: React.FC<ClinicalSessionProviderProps> = ({
  state,
  actions,
  children,
}) => {
  return (
    <ClinicalSessionActionsContext.Provider value={actions}>
      <ClinicalSessionStateContext.Provider value={state}>
        {children}
      </ClinicalSessionStateContext.Provider>
    </ClinicalSessionActionsContext.Provider>
  );
};

export function useClinicalSessionState(): ClinicalSessionState {
  const ctx = useContext(ClinicalSessionStateContext);
  if (!ctx) {
    throw new Error("useClinicalSessionState deve ser usado dentro de ClinicalSessionProvider.");
  }
  return ctx;
}

export function useClinicalSessionActions(): ClinicalSessionActions {
  const ctx = useContext(ClinicalSessionActionsContext);
  if (!ctx) {
    throw new Error("useClinicalSessionActions deve ser usado dentro de ClinicalSessionProvider.");
  }
  return ctx;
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
  showToast: (message: string) => void;
  startNewConsultation: () => void;
}

type AiUndoSnapshot =
  | { kind: "prescription"; previousItems: PrescriptionItem[] }
  | { kind: "hospital_bed"; previousBed: HospitalBedPatientRecord };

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
 * Núcleo desacoplado das ações da ponte clínica (com Undo de 10s e snapshot do Editor via ref),
 * compartilhado pelo hook `useClinicalSessionBridge` e testável determinísticamente sem DOM.
 */
export function createClinicalSessionBridgeActions(options: ClinicalBridgeControllerOptions): {
  actions: ClinicalSessionActions;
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

  const resolveBed = (
    params: ClinicalSessionBridgeParams,
    bedId: string,
  ): HospitalBedPatientRecord | null => {
    if (params.hospitalBeds && params.hospitalBeds.length > 0) {
      const byId = bedId ? params.hospitalBeds.find((b) => b.id === bedId) : undefined;
      if (byId) return byId;
      if (params.activeHospitalBedId) {
        const active = params.hospitalBeds.find((b) => b.id === params.activeHospitalBedId);
        if (active) return active;
      }
    }
    if (params.activeHospitalBed && (!bedId || params.activeHospitalBed.id === bedId)) {
      return params.activeHospitalBed;
    }
    return null;
  };

  const actions: ClinicalSessionActions = {
    setPatient: (val) => options.getParams().setPatient(val),
    setPrescriptionItems: (val) => options.getParams().setPrescriptionItems(val),
    addPrescriptionItems: (items, label) => {
      if (items.length === 0) return;
      const params = options.getParams();
      registerUndo({ kind: "prescription", previousItems: [...params.prescriptionItems] });
      params.addPrescriptionItems(items, label);
    },
    replacePrescriptionItems: (items, label) => {
      const params = options.getParams();
      registerUndo({ kind: "prescription", previousItems: [...params.prescriptionItems] });
      params.setPrescriptionItems(items);
      params.showToast(
        `Receita substituída por ${items.length} ${items.length === 1 ? "item" : "itens"} (${label}).`,
      );
    },
    updatePrescriptionItems: (updates, label) => {
      if (updates.length === 0) return;
      const params = options.getParams();
      let capturedPrev = [...params.prescriptionItems];
      const matchedCount = updates.filter((u) =>
        capturedPrev.some((existing) => existing.id === u.id),
      ).length;
      if (matchedCount === 0) return;

      params.setPrescriptionItems((prev) => {
        capturedPrev = [...prev];
        return applyPrescriptionItemUpdates(prev, updates);
      });
      registerUndo({ kind: "prescription", previousItems: capturedPrev });
      params.showToast(
        `${matchedCount} ${matchedCount === 1 ? "item atualizado" : "itens atualizados"} na receita (${label}).`,
      );
    },
    removePrescriptionItems: (itemIds, label) => {
      if (itemIds.length === 0) return;
      const params = options.getParams();
      let capturedPrev = [...params.prescriptionItems];
      const targetSet = new Set(itemIds.filter(Boolean));
      const matchedCount = capturedPrev.filter((item) => targetSet.has(item.id)).length;
      if (matchedCount === 0) return;

      params.setPrescriptionItems((prev) => {
        capturedPrev = [...prev];
        return removePrescriptionItemsById(prev, itemIds);
      });
      registerUndo({ kind: "prescription", previousItems: capturedPrev });
      params.showToast(
        `${matchedCount} ${matchedCount === 1 ? "item removido" : "itens removidos"} da receita (${label}).`,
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
      );
    },
    consumePendingSusDraft: () => {
      options.onPendingSusDraftChange(null);
    },
    applyHospitalBedAction: (bedId, patch, label) => {
      const params = options.getParams();
      const targetBed = resolveBed(params, bedId);
      if (!targetBed || !params.updateHospitalBed) return;
      const previousBed = cloneBedSnapshot(targetBed);
      const nextBed = applyHospitalBedPatch(targetBed, patch);
      registerUndo({ kind: "hospital_bed", previousBed });
      params.updateHospitalBed(nextBed);
      params.showToast(`Leito ${targetBed.wardAndBed} atualizado (${label}).`);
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
        params.showToast("Alteração da receita desfeita.");
        return;
      }
      if (snapshot.kind === "hospital_bed" && params.updateHospitalBed) {
        params.updateHospitalBed(snapshot.previousBed);
        params.showToast(`Alteração no Leito ${snapshot.previousBed.wardAndBed} desfeita.`);
      }
    },
    selectTab: (tab) => options.getParams().selectTab(tab),
    navigateToPrint: (type) => options.getParams().navigateToPrint(type),
    navigateToEditor: () => options.getParams().navigateToEditor(),
    navigateToEditorWithHtml: (html, title, type) =>
      options.getParams().navigateToEditorWithHtml(html, title, type),
    openLgpdModal: () => options.getParams().openLgpdModal(),
    showToast: (msg) => options.getParams().showToast(msg),
    startNewConsultation: () => {
      clearUndo();
      editorSnapshot = null;
      options.onPendingSusDraftChange(null);
      options.getParams().startNewConsultation();
    },
  };

  return {
    actions,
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

/**
 * Conecta o estado e callbacks existentes de `App.tsx` aos dois contextos desacoplados,
 * mantendo identidade estável de `actions` para evitar re-renders em cascata durante SSE.
 */
export function useClinicalSessionBridge(params: ClinicalSessionBridgeParams): {
  state: ClinicalSessionState;
  actions: ClinicalSessionActions;
} {
  const latestRef = useRef(params);
  useLayoutEffect(() => {
    latestRef.current = params;
  });

  const [pendingSusDraft, setPendingSusDraft] = useState<PendingSusDraft | null>(null);
  const [canUndoAiAction, setCanUndoAiAction] = useState(false);

  const activeHospitalBed = useMemo<HospitalBedPatientRecord | null>(() => {
    if (params.activeHospitalBed !== undefined) {
      return params.activeHospitalBed;
    }
    if (params.hospitalBeds && params.activeHospitalBedId) {
      return params.hospitalBeds.find((bed) => bed.id === params.activeHospitalBedId) ?? null;
    }
    return null;
  }, [params.activeHospitalBed, params.hospitalBeds, params.activeHospitalBedId]);

  const controller = useMemo(
    () =>
      createClinicalSessionBridgeActions({
        getParams: () => latestRef.current,
        onCanUndoChange: setCanUndoAiAction,
        onPendingSusDraftChange: setPendingSusDraft,
      }),
    [],
  );

  useEffect(() => () => controller.dispose(), [controller]);

  const state = useMemo<ClinicalSessionState>(
    () => ({
      activeTab: params.activeTab,
      doctor: params.doctor,
      patient: params.patient,
      activeContext: params.activeContext,
      prescriptionItems: params.prescriptionItems,
      selectedExams: params.selectedExams,
      examIndication: params.examIndication,
      certificate: params.certificate,
      referral: params.referral,
      lgpdConsent: params.lgpdConsent,
      cloudUser: params.cloudUser,
      activeHospitalBed,
      pendingSusDraft,
      canUndoAiAction,
    }),
    [
      params.activeTab,
      params.doctor,
      params.patient,
      params.activeContext,
      params.prescriptionItems,
      params.selectedExams,
      params.examIndication,
      params.certificate,
      params.referral,
      params.lgpdConsent,
      params.cloudUser,
      activeHospitalBed,
      pendingSusDraft,
      canUndoAiAction,
    ],
  );

  return { state, actions: controller.actions };
}
