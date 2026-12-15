import { useCallback, useEffect, useState } from "react";
import { UNIFIED_MEDICATIONS, type UnifiedMedication } from "../data/medicationDatabase";
import { PRESCRIPTION_MODELS_SYNCED_EVENT } from "../services/cloud/cloudSyncManager";
import { ensureBootMigration } from "../services/configMigrationService";
import { db, type SavedDocument } from "../services/db";
import type { PrescriptionItem } from "../types";
import { searchUnifiedMedicationsFuzzy } from "../utils/fuzzySearch";
import { classificarReceita } from "../utils/isSpecialControlOrAntibiotic";
import { parsePrescriptionHtmlToItems } from "../utils/parsePrescriptionHtml";
import { inferSavedDocumentKind } from "../utils/prescriptionConfig";

export interface ConfirmActionState {
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
}

interface UsePrescriptionModelsParams {
  items: PrescriptionItem[];
  onUpdateItems: (items: PrescriptionItem[]) => void;
  setConfirmAction: React.Dispatch<React.SetStateAction<ConfirmActionState | null>>;
}

function generateFreshItemId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `rx-${crypto.randomUUID()}`;
  }
  return `rx-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Clona itens de um modelo gerando IDs únicos e reclassificando o regime sanitário
 * para evitar colisão de keys no React ou rebaixamento acidental ao aplicar/anexar.
 */
export function clonePrescriptionModelItems(sourceItems: PrescriptionItem[]): PrescriptionItem[] {
  return sourceItems.map((item) => {
    const regimeReceita = classificarReceita(item);
    return {
      ...item,
      id: generateFreshItemId(),
      regimeReceita,
      isSpecialControl: regimeReceita !== "simples",
    };
  });
}

export function usePrescriptionModels({
  items,
  onUpdateItems,
  setConfirmAction,
}: UsePrescriptionModelsParams) {
  const [isSaveModelModalOpen, setIsSaveModelModalOpen] = useState(false);
  const [isLoadModelModalOpen, setIsLoadModelModalOpen] = useState(false);
  const [newModelName, setNewModelName] = useState("");
  const [savedPrescriptionModels, setSavedPrescriptionModels] = useState<SavedDocument[]>([]);
  const [prescriptionModelToast, setPrescriptionModelToast] = useState<string | null>(null);

  const showNotice = useCallback((msg: string) => {
    setPrescriptionModelToast(msg);
    setTimeout(() => setPrescriptionModelToast(null), 3000);
  }, []);

  const [isCreatingCustomModel, setIsCreatingCustomModel] = useState(false);
  const [customModelDraftTitle, setCustomModelDraftTitle] = useState("");
  const [customModelDraftItems, setCustomModelDraftItems] = useState<PrescriptionItem[]>([]);
  const [customModelSearchTerm, setCustomModelSearchTerm] = useState("");
  const [customModelSuggestions, setCustomModelSuggestions] = useState<UnifiedMedication[]>([]);

  const handleCustomModelSearchChange = (term: string) => {
    setCustomModelSearchTerm(term);
    if (!term || term.trim().length < 2) {
      setCustomModelSuggestions([]);
    } else {
      const matches = searchUnifiedMedicationsFuzzy(UNIFIED_MEDICATIONS, term, "all").slice(0, 6);
      setCustomModelSuggestions(matches);
    }
  };

  const handleAddCustomModelItem = (med: UnifiedMedication) => {
    const regimeReceita = classificarReceita(med);
    const newItem: PrescriptionItem = {
      id: generateFreshItemId(),
      name: med.name,
      presentation: med.route || "Uso Oral",
      quantity: med.defaultQuantity || "1 caixa",
      doseCalculatedText: "1 dose",
      frequencyText: "Conforme posologia",
      instructions: med.defaultPosology || "Tomar conforme orientação médica.",
      route: med.route || "Uso Oral",
      scheduleInterval: "Conforme posologia",
      scheduleTimes: [],
      isContinuous: false,
      regimeReceita,
      isSpecialControl: regimeReceita !== "simples",
    };
    setCustomModelDraftItems((prev) => [...prev, newItem]);
    setCustomModelSearchTerm("");
    setCustomModelSuggestions([]);
  };

  const handleRemoveCustomModelItem = (id: string) => {
    setCustomModelDraftItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleUpdateCustomModelItem = (id: string, updates: Partial<PrescriptionItem>) => {
    setCustomModelDraftItems((prev) =>
      prev.map((i) => {
        if (i.id !== id) return i;
        const next = { ...i, ...updates };
        const regimeReceita = classificarReceita(next);
        return { ...next, regimeReceita, isSpecialControl: regimeReceita !== "simples" };
      }),
    );
  };

  const loadPrescriptionModels = useCallback(async () => {
    try {
      await ensureBootMigration();
      const allDocs = await db.savedDocuments.toArray();
      const models = allDocs.filter((d) => {
        if (!d.isTemplate) return false;
        const kind = inferSavedDocumentKind(d);
        if (kind === "prescription_model") {
          if (d.prescriptionItems && d.prescriptionItems.length > 0) return true;
          if (d.contentHtml) {
            const parsed = parsePrescriptionHtmlToItems(d.contentHtml);
            if (parsed && parsed.length > 0) {
              d.prescriptionItems = parsed;
              return true;
            }
          }
          return false;
        }
        return false;
      });

      setSavedPrescriptionModels(models.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)));
    } catch (err) {
      console.error("Erro ao carregar modelos de receita:", err);
    }
  }, []);

  useEffect(() => {
    loadPrescriptionModels();
    if (typeof window === "undefined") return undefined;
    const handleRemoteSync = () => {
      void loadPrescriptionModels();
    };
    window.addEventListener(PRESCRIPTION_MODELS_SYNCED_EVENT, handleRemoteSync);
    return () => window.removeEventListener(PRESCRIPTION_MODELS_SYNCED_EVENT, handleRemoteSync);
  }, [loadPrescriptionModels]);

  const handleSaveCustomCreatedModel = async () => {
    if (!customModelDraftTitle.trim() || customModelDraftItems.length === 0) return;
    const now = Date.now();
    const docId = `rx-model-${now}`;
    const newDoc: SavedDocument = {
      id: docId,
      title: customModelDraftTitle.trim(),
      contentJson: null,
      contentHtml: "",
      contextId: "global",
      isTemplate: true,
      documentKind: "prescription_model",
      prescriptionItems: clonePrescriptionModelItems(customModelDraftItems),
      createdAt: now,
      updatedAt: now,
    };
    try {
      await db.savedDocuments.put(newDoc);
      await loadPrescriptionModels();
      setIsCreatingCustomModel(false);
      setCustomModelDraftTitle("");
      setCustomModelDraftItems([]);
      showNotice(`Modelo "${newDoc.title}" criado e salvo com sucesso!`);
    } catch (err) {
      console.error("Erro ao salvar modelo criado:", err);
      showNotice("Falha ao salvar modelo no banco local.");
    }
  };

  const handleSavePrescriptionModel = async () => {
    if (!newModelName.trim() || items.length === 0) return;
    const now = Date.now();
    const docId = `rx-model-${now}`;
    const newDoc: SavedDocument = {
      id: docId,
      title: newModelName.trim(),
      contentJson: null,
      contentHtml: "",
      contextId: "global",
      isTemplate: true,
      documentKind: "prescription_model",
      prescriptionItems: clonePrescriptionModelItems(items),
      createdAt: now,
      updatedAt: now,
    };
    await db.savedDocuments.put(newDoc);
    setIsSaveModelModalOpen(false);
    setNewModelName("");
    showNotice(`Modelo "${newDoc.title}" salvo com sucesso!`);
    loadPrescriptionModels();
  };

  const handleApplyPrescriptionModel = (model: SavedDocument, mode: "replace" | "append") => {
    if (!model.prescriptionItems || model.prescriptionItems.length === 0) return;
    const cloned = clonePrescriptionModelItems(model.prescriptionItems);
    if (mode === "replace") {
      onUpdateItems(cloned);
      showNotice(`Modelo "${model.title}" aplicado na receita!`);
    } else {
      onUpdateItems([...items, ...cloned]);
      showNotice(`Medicamentos do modelo "${model.title}" adicionados à receita!`);
    }
    setIsLoadModelModalOpen(false);
  };

  const handleDeletePrescriptionModel = (modelId: string, modelTitle: string) => {
    setConfirmAction({
      title: "Excluir modelo de receita?",
      description: `Deseja realmente excluir o modelo "${modelTitle}" do banco local?`,
      confirmLabel: "Excluir modelo",
      onConfirm: async () => {
        setConfirmAction(null);
        await db.savedDocuments.delete(modelId);
        loadPrescriptionModels();
        showNotice(`Modelo "${modelTitle}" excluído.`);
      },
    });
  };

  return {
    isSaveModelModalOpen,
    setIsSaveModelModalOpen,
    isLoadModelModalOpen,
    setIsLoadModelModalOpen,
    newModelName,
    setNewModelName,
    savedPrescriptionModels,
    prescriptionModelToast,
    showNotice,
    isCreatingCustomModel,
    setIsCreatingCustomModel,
    customModelDraftTitle,
    setCustomModelDraftTitle,
    customModelDraftItems,
    setCustomModelDraftItems,
    customModelSearchTerm,
    setCustomModelSearchTerm,
    customModelSuggestions,
    loadPrescriptionModels,
    handleCustomModelSearchChange,
    handleAddCustomModelItem,
    handleRemoveCustomModelItem,
    handleUpdateCustomModelItem,
    handleSaveCustomCreatedModel,
    handleSavePrescriptionModel,
    handleApplyPrescriptionModel,
    handleDeletePrescriptionModel,
  };
}
