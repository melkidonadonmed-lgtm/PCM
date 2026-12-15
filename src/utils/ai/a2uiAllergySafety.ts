import type {
  AiPrescriptionDraftItem,
  DocumentImportPatientData,
} from "../../../shared/contracts/ai";
import {
  type AllergyConflictAlert,
  type AllergyMergeResult,
  detectAllergyConflicts as detectAllergyConflictsCore,
  mergePatientAllergiesAppendOnly as mergePatientAllergiesAppendOnlyCore,
} from "../clinical/allergySafetyCore";

export type { AllergyConflictAlert, AllergyMergeResult };

export function detectAllergyConflicts(
  items: readonly Pick<AiPrescriptionDraftItem, "name" | "activeIngredient">[],
  allergies: readonly string[],
): AllergyConflictAlert[] {
  return detectAllergyConflictsCore(items, allergies);
}

export function mergePatientAllergiesAppendOnly(
  currentAllergies: readonly string[],
  imported?: DocumentImportPatientData,
): AllergyMergeResult {
  return mergePatientAllergiesAppendOnlyCore(currentAllergies, imported);
}
