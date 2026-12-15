import type { PrescriptionItem } from "../../types";

export interface AiCardOriginToken {
  encounterId: string | null;
  revision: number;
  patientId: string;
  bedId?: string | null;
}

export interface CurrentClinicalOriginSnapshot {
  encounterId: string | null;
  revision: number;
  patientId: string;
  bedId?: string | null;
}

/**
 * Verifica se o atendimento, revisão ad-hoc, paciente ou leito hospitalar mudou desde
 * a geração do card A2UI, bloqueando aplicação cross-patient em todos os tipos de card.
 */
export function isCardOriginMismatched(
  origin: AiCardOriginToken | undefined,
  current: CurrentClinicalOriginSnapshot,
): boolean {
  if (!origin) return false;
  if (origin.bedId !== undefined && origin.bedId !== null) {
    return origin.bedId !== (current.bedId ?? null);
  }
  return (
    origin.encounterId !== current.encounterId ||
    origin.revision !== current.revision ||
    origin.patientId !== current.patientId
  );
}

export function resolveCurrentCardBedId(
  activeTab?: string,
  activeHospitalBedId?: string | null,
  patientOverride?: { id?: string } | null,
): string | null {
  if (patientOverride) return activeHospitalBedId ?? patientOverride.id ?? null;
  return activeTab === "hospital" ? (activeHospitalBedId ?? null) : null;
}

export function applyValidatedPrescriptionEntries(params: {
  isRemoveMode: boolean;
  isUpdateMode: boolean;
  applyMode: "append" | "replace";
  matchedRemoveIds: string[];
  existingItemIds: ReadonlySet<string>;
  selectedEntries: ReadonlyArray<{
    item: PrescriptionItem;
    draft: { targetItemId?: string | null };
  }>;
  brandName: string;
  actions: {
    removePrescriptionItems: (ids: string[], source: string) => void;
    updatePrescriptionItems: (
      items: Array<PrescriptionItem & { id: string }>,
      source: string,
    ) => void;
    replacePrescriptionItems: (items: PrescriptionItem[], source: string) => void;
    addPrescriptionItems: (items: PrescriptionItem[], source: string) => void;
  };
}): void {
  const {
    isRemoveMode,
    isUpdateMode,
    applyMode,
    matchedRemoveIds,
    existingItemIds,
    selectedEntries,
    brandName,
    actions,
  } = params;
  if (isRemoveMode) {
    actions.removePrescriptionItems(matchedRemoveIds, brandName);
  } else if (isUpdateMode) {
    const updates: Array<PrescriptionItem & { id: string }> = [];
    const fallbackAdds: PrescriptionItem[] = [];
    for (const entry of selectedEntries) {
      const tid = entry.draft.targetItemId?.trim();
      if (tid && existingItemIds.has(tid)) updates.push({ ...entry.item, id: tid });
      else fallbackAdds.push(entry.item);
    }
    if (updates.length > 0) actions.updatePrescriptionItems(updates, brandName);
    if (fallbackAdds.length > 0) actions.addPrescriptionItems(fallbackAdds, brandName);
  } else if (applyMode === "replace") {
    actions.replacePrescriptionItems(
      selectedEntries.map((e) => e.item),
      brandName,
    );
  } else {
    actions.addPrescriptionItems(
      selectedEntries.map((e) => e.item),
      brandName,
    );
  }
}
