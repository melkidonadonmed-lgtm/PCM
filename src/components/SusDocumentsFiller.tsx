import type React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useOptionalClinicalSessionActions,
  useOptionalClinicalSessionState,
} from "../contexts/ClinicalSessionContext";
import { useOptionalPatientsWorkspace } from "../contexts/PatientsWorkspaceContext";
import {
  buildSusDocumentHtml,
  buildSusDocumentMarkdown,
  SUS_DOCUMENTS_CATALOG,
  timbreDoDocumentoSus,
} from "../data/susDocumentsCatalog";
import { ACTIVE_CONSULTATION_CLEARED_EVENT } from "../hooks/patientEncounterEventBus";
import {
  CLINICAL_DATA_CLEARED_EVENT,
  LGPD_CANCEL_AUTOSAVE_EVENT,
} from "../services/lgpdConsentService";
import type {
  DoctorProfile,
  Patient,
  SusDocumentId,
  SusDocumentItem,
  SusFilledFormData,
  WorkContext,
} from "../types";
import {
  buildSusDocsSpecificMap,
  camposIniciaisDoDocumento,
  clearSusSessionDraft,
  EMPTY_SUS_PATIENT_EXTRAS,
  isSusDraftPristine,
  joinSusDocumentsHtml,
  loadSusSessionDraft,
  mergeSusDraftIntoSpecificData,
  resolveSusCommonData,
  routeSusFieldUpdate,
  type SusClinicOverride,
  type SusPatientExtras,
  saveSusSessionDraft,
} from "../utils/susFormSync";
import { Icon } from "./Icon";
import { SusCatalogListView } from "./sus/SusCatalogListView";
import { SusCommonIdentityFields } from "./sus/SusCommonIdentityFields";
import { linhaVaziaDaLme, SusRegulatorySpecificFields } from "./sus/SusRegulatorySpecificFields";
import {
  SusFormHeaderBar,
  SusSheetPreviewAndActionsColumn,
} from "./sus/SusSheetPreviewAndActionsColumn";
import { AiToastSlot } from "./ui/AiToastSlot";

const Check = ({ className = "", size }: { className?: string; size?: number }) => (
  <Icon name="check" size={size} className={className} />
);

interface SusDocumentsFillerProps {
  darkMode: boolean;
  patient: Patient;
  onUpdatePatient?: (patient: Patient) => void;
  doctor: DoctorProfile;
  onUpdateDoctor?: (doctor: DoctorProfile) => void;
  activeContext?: WorkContext | null;
  initialDocId?: SusDocumentId | null;
  catalogResetTrigger?: number;
  onNavigateToEditorWithHtml?: (
    html: string,
    title: string,
    type?: "prescription" | "referral" | "certificate" | "sus" | "custom",
  ) => void;
}

export const SusDocumentsFiller: React.FC<SusDocumentsFillerProps> = ({
  darkMode,
  patient,
  onUpdatePatient,
  doctor,
  onUpdateDoctor,
  activeContext,
  initialDocId = null,
  catalogResetTrigger = 0,
  onNavigateToEditorWithHtml,
}) => {
  const clinicalSessionState = useOptionalClinicalSessionState();
  const clinicalSessionActions = useOptionalClinicalSessionActions();
  const patientsWorkspace = useOptionalPatientsWorkspace();
  const activeEncounterId = patientsWorkspace?.activeEncounterId ?? null;
  const encounterRevision = patientsWorkspace?.encounterRevision ?? 0;
  const pendingSusDraft = clinicalSessionState?.pendingSusDraft ?? null;

  const [restoredDraft] = useState(() =>
    loadSusSessionDraft(
      patient?.id || "",
      Boolean(patient?.name?.trim() || patient?.documentNumber?.trim()),
      { encounterId: activeEncounterId, encounterRevision },
    ),
  );

  const [viewMode, setViewMode] = useState<"list" | "form">(() =>
    pendingSusDraft || initialDocId ? "form" : restoredDraft?.viewMode || "list",
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("todos");
  const [selectedDocIds, setSelectedDocIds] = useState<SusDocumentId[]>(() => {
    const target = pendingSusDraft?.docId || initialDocId;
    if (target) {
      const prev = restoredDraft?.selectedDocIds || [];
      return prev.includes(target) ? prev : [...prev, target];
    }
    return restoredDraft?.selectedDocIds || [];
  });
  const [activeFormDocId, setActiveFormDocId] = useState<SusDocumentId>(
    () =>
      pendingSusDraft?.docId || initialDocId || restoredDraft?.activeFormDocId || "apac_principal",
  );

  const [localDoctor, setLocalDoctor] = useState<DoctorProfile>(doctor);
  const [localPatient, setLocalPatient] = useState<Patient>(patient);

  useEffect(() => {
    setLocalDoctor(doctor);
  }, [doctor]);

  useEffect(() => {
    setLocalPatient(patient);
  }, [patient]);

  const effectiveDoctor = onUpdateDoctor ? doctor : localDoctor;
  const effectivePatient = onUpdatePatient ? patient : localPatient;

  const doctorRef = useRef<DoctorProfile>(effectiveDoctor);
  const patientRef = useRef<Patient>(effectivePatient);
  doctorRef.current = effectiveDoctor;
  patientRef.current = effectivePatient;

  const [susPatientExtras, setSusPatientExtras] = useState<SusPatientExtras>(
    () => restoredDraft?.susPatientExtras || { ...EMPTY_SUS_PATIENT_EXTRAS },
  );
  const [weightDraft, setWeightDraft] = useState<string | null>(null);
  const [clinicOverride, setClinicOverride] = useState<SusClinicOverride>(
    () => restoredDraft?.clinicOverride || {},
  );

  const clinicSyncKey = [
    activeContext?.id ?? "",
    activeContext?.clinicName ?? "",
    activeContext?.cnes ?? "",
    doctor?.clinicName ?? "",
    doctor?.cnes ?? "",
  ].join("|");

  useEffect(() => {
    void clinicSyncKey;
    setClinicOverride({});
  }, [clinicSyncKey]);

  const lastResetTriggerRef = useRef(catalogResetTrigger);
  useEffect(() => {
    if (catalogResetTrigger !== lastResetTriggerRef.current) {
      lastResetTriggerRef.current = catalogResetTrigger;
      setViewMode("list");
    }
  }, [catalogResetTrigger]);

  useEffect(() => {
    if (initialDocId) {
      setSelectedDocIds((prev) => (prev.includes(initialDocId) ? prev : [initialDocId]));
      setActiveFormDocId(initialDocId);
      setViewMode("form");
    }
  }, [initialDocId]);

  const touchedSpecificFieldsRef = useRef<Record<string, Set<keyof SusFilledFormData>>>({});
  const appliedPendingDraftTsRef = useRef<number | null>(
    pendingSusDraft ? pendingSusDraft.createdAt : null,
  );
  const [docsSpecificData, setDocsSpecificData] = useState<
    Record<string, Partial<SusFilledFormData>>
  >(() => {
    const map = buildSusDocsSpecificMap(SUS_DOCUMENTS_CATALOG, restoredDraft?.docsSpecificData);
    if (pendingSusDraft && map[pendingSusDraft.docId]) {
      map[pendingSusDraft.docId] = mergeSusDraftIntoSpecificData(
        map[pendingSusDraft.docId],
        pendingSusDraft.fields,
        pendingSusDraft.lmeMedications,
        pendingSusDraft.overwriteExisting,
        touchedSpecificFieldsRef.current[pendingSusDraft.docId],
      );
    }
    return map;
  });

  useEffect(() => {
    if (!pendingSusDraft) return;
    const targetDoc = SUS_DOCUMENTS_CATALOG.find((d) => d.id === pendingSusDraft.docId);
    if (targetDoc && appliedPendingDraftTsRef.current !== pendingSusDraft.createdAt) {
      suppressSusPersistRef.current = false;
      appliedPendingDraftTsRef.current = pendingSusDraft.createdAt;
      setSelectedDocIds((prev) => (prev.includes(targetDoc.id) ? prev : [...prev, targetDoc.id]));
      setActiveFormDocId(targetDoc.id);
      setViewMode("form");
      setDocsSpecificData((prev) => ({
        ...prev,
        [targetDoc.id]: mergeSusDraftIntoSpecificData(
          prev[targetDoc.id] || camposIniciaisDoDocumento(targetDoc),
          pendingSusDraft.fields,
          pendingSusDraft.lmeMedications,
          pendingSusDraft.overwriteExisting,
          touchedSpecificFieldsRef.current[targetDoc.id],
        ),
      }));
    }
    clinicalSessionActions?.consumePendingSusDraft();
  }, [pendingSusDraft, clinicalSessionActions]);

  const suppressSusPersistRef = useRef(false);
  const lastPatientIdRef = useRef(effectivePatient?.id || "");
  const lastRevisionRef = useRef(encounterRevision);
  const lastHydratedKeyRef = useRef(`${effectivePatient?.id || ""}:${encounterRevision}`);
  const resetSusLocalState = useCallback((nextDraft?: ReturnType<typeof loadSusSessionDraft>) => {
    suppressSusPersistRef.current = true;
    touchedSpecificFieldsRef.current = {};
    setViewMode(nextDraft?.viewMode || "list");
    setSelectedDocIds(nextDraft?.selectedDocIds || []);
    if (nextDraft?.activeFormDocId) setActiveFormDocId(nextDraft.activeFormDocId);
    setSusPatientExtras(nextDraft?.susPatientExtras || { ...EMPTY_SUS_PATIENT_EXTRAS });
    setClinicOverride(nextDraft?.clinicOverride || {});
    setWeightDraft(null);
    setDocsSpecificData(
      buildSusDocsSpecificMap(SUS_DOCUMENTS_CATALOG, nextDraft?.docsSpecificData),
    );
  }, []);

  useEffect(() => {
    const currentId = effectivePatient?.id || "";
    const nextKey = `${currentId}:${encounterRevision}`;
    const changed =
      currentId !== lastPatientIdRef.current || encounterRevision !== lastRevisionRef.current;
    lastPatientIdRef.current = currentId;
    lastRevisionRef.current = encounterRevision;
    lastHydratedKeyRef.current = nextKey;

    if (changed) {
      const nextDraft = loadSusSessionDraft(
        currentId,
        Boolean(patientRef.current?.name?.trim() || patientRef.current?.documentNumber?.trim()),
        { encounterId: activeEncounterId, encounterRevision },
      );
      resetSusLocalState(nextDraft);
    }
  }, [effectivePatient?.id, activeEncounterId, encounterRevision, resetSusLocalState]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onCancel = () => {
      suppressSusPersistRef.current = true;
      clearSusSessionDraft();
    };
    const onCleared = () => {
      resetSusLocalState(null);
      clearSusSessionDraft();
    };
    window.addEventListener(LGPD_CANCEL_AUTOSAVE_EVENT, onCancel);
    window.addEventListener(CLINICAL_DATA_CLEARED_EVENT, onCleared);
    window.addEventListener(ACTIVE_CONSULTATION_CLEARED_EVENT, onCleared);
    return () => {
      window.removeEventListener(LGPD_CANCEL_AUTOSAVE_EVENT, onCancel);
      window.removeEventListener(CLINICAL_DATA_CLEARED_EVENT, onCleared);
      window.removeEventListener(ACTIVE_CONSULTATION_CLEARED_EVENT, onCleared);
    };
  }, [resetSusLocalState]);
  useEffect(() => {
    const currentKey = `${effectivePatient?.id || ""}:${encounterRevision}`;
    if (
      suppressSusPersistRef.current ||
      lastHydratedKeyRef.current !== currentKey ||
      isSusDraftPristine({ viewMode, selectedDocIds, susPatientExtras, clinicOverride })
    ) {
      return;
    }
    saveSusSessionDraft({
      patientId: effectivePatient?.id || "",
      encounterId: activeEncounterId,
      encounterRevision,
      viewMode,
      selectedDocIds,
      activeFormDocId,
      docsSpecificData,
      susPatientExtras,
      clinicOverride,
    });
  }, [
    effectivePatient?.id,
    activeEncounterId,
    encounterRevision,
    viewMode,
    selectedDocIds,
    activeFormDocId,
    docsSpecificData,
    susPatientExtras,
    clinicOverride,
  ]);

  const commonData = useMemo(
    () =>
      resolveSusCommonData(
        effectiveDoctor,
        effectivePatient,
        activeContext,
        clinicOverride,
        susPatientExtras,
        weightDraft,
      ),
    [
      effectiveDoctor,
      effectivePatient,
      activeContext,
      clinicOverride,
      susPatientExtras,
      weightDraft,
    ],
  );

  const currentDocItem = useMemo(() => {
    return SUS_DOCUMENTS_CATALOG.find((d) => d.id === activeFormDocId) || SUS_DOCUMENTS_CATALOG[0];
  }, [activeFormDocId]);

  const formData: SusFilledFormData = useMemo(() => {
    const specific = docsSpecificData[activeFormDocId] || camposIniciaisDoDocumento(currentDocItem);
    return {
      ...commonData,
      ...specific,
    } as SusFilledFormData;
  }, [commonData, docsSpecificData, activeFormDocId, currentDocItem]);

  const getFilledDataForDoc = useCallback(
    (docId: SusDocumentId): SusFilledFormData => {
      const docItem = SUS_DOCUMENTS_CATALOG.find((d) => d.id === docId) || currentDocItem;
      const specific = docsSpecificData[docId] || camposIniciaisDoDocumento(docItem);
      return {
        ...commonData,
        ...specific,
      } as SusFilledFormData;
    },
    [commonData, docsSpecificData, currentDocItem],
  );

  const filteredCatalog = useMemo(() => {
    return SUS_DOCUMENTS_CATALOG.filter((doc) => {
      const matchCategory = selectedCategory === "todos" || doc.category === selectedCategory;
      const q = searchTerm.toLowerCase();
      const matchSearch =
        doc.title.toLowerCase().includes(q) ||
        doc.shortTitle.toLowerCase().includes(q) ||
        doc.system.toLowerCase().includes(q) ||
        doc.description.toLowerCase().includes(q);
      return matchCategory && matchSearch;
    });
  }, [selectedCategory, searchTerm]);

  const toggleDocSelection = (id: SusDocumentId) => {
    suppressSusPersistRef.current = false;
    setSelectedDocIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  const handleStartFillingSingle = (id: SusDocumentId) => {
    suppressSusPersistRef.current = false;
    if (!selectedDocIds.includes(id)) setSelectedDocIds([id]);
    setActiveFormDocId(id);
    setViewMode("form");
  };

  const handleStartFillingMultiple = () => {
    if (selectedDocIds.length === 0) return;
    suppressSusPersistRef.current = false;
    setActiveFormDocId(selectedDocIds[0]);
    setViewMode("form");
  };

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  const handleFieldChange = <K extends keyof SusFilledFormData>(
    field: K,
    value: SusFilledFormData[K] | string,
  ) => {
    suppressSusPersistRef.current = false;
    const routed = routeSusFieldUpdate(field, value);

    if (routed.kind === "doctor") {
      if (routed.clinicOverride) {
        setClinicOverride((prev) => ({ ...prev, ...routed.clinicOverride }));
      }
      const nextDoctor: DoctorProfile = { ...doctorRef.current, ...routed.patch };
      doctorRef.current = nextDoctor;
      if (onUpdateDoctor) {
        onUpdateDoctor(nextDoctor);
      } else {
        setLocalDoctor(nextDoctor);
      }
      return;
    }

    if (routed.kind === "susExtra") {
      setSusPatientExtras((prev) => ({
        ...prev,
        [routed.key]: routed.value,
      }));
      return;
    }

    if (routed.kind === "patient") {
      if (routed.weightDraft !== undefined) {
        setWeightDraft(routed.weightDraft);
      }
      const nextPatient: Patient = { ...patientRef.current, ...routed.patch };
      patientRef.current = nextPatient;
      if (onUpdatePatient) {
        onUpdatePatient(nextPatient);
      } else {
        setLocalPatient(nextPatient);
      }
      return;
    }

    const touchedSet =
      touchedSpecificFieldsRef.current[activeFormDocId] ?? new Set<keyof SusFilledFormData>();
    touchedSet.add(field);
    touchedSpecificFieldsRef.current[activeFormDocId] = touchedSet;

    setDocsSpecificData((prev) => ({
      ...prev,
      [activeFormDocId]: { ...(prev[activeFormDocId] || {}), [field]: value },
    }));
  };

  const handleResetActiveDoc = () => {
    delete touchedSpecificFieldsRef.current[activeFormDocId];
    setDocsSpecificData((prev) => ({
      ...prev,
      [activeFormDocId]: camposIniciaisDoDocumento(currentDocItem),
    }));
    showToast("Campos clínicos do documento limpos.");
  };

  const handleCopyMarkdown = () => {
    const md = buildSusDocumentMarkdown(currentDocItem, formData);
    if (!navigator.clipboard?.writeText) {
      showToast("Área de transferência indisponível neste navegador.");
      return;
    }
    void navigator.clipboard
      .writeText(md)
      .then(() => {
        showToast("Laudo do documento copiado para a área de transferência!");
      })
      .catch(() => {
        showToast("Não foi possível copiar o laudo neste navegador.");
      });
  };

  const timbreDe = useCallback(
    (doc: SusDocumentItem) => timbreDoDocumentoSus(doc, activeContext?.logoDataUrl || undefined),
    [activeContext?.logoDataUrl],
  );

  const handleOpenInEditor = () => {
    const html = buildSusDocumentHtml(currentDocItem, formData, timbreDe(currentDocItem));
    if (onNavigateToEditorWithHtml) {
      onNavigateToEditorWithHtml(html, currentDocItem.shortTitle, "sus");
    } else {
      showToast("Navegando para o Editor A4...");
    }
  };

  const handleOpenAllInEditor = () => {
    const docsToOpen = selectedDocIds.length > 0 ? selectedDocIds : [activeFormDocId];
    const combinedHtml = joinSusDocumentsHtml(
      docsToOpen.map((id) => {
        const doc = SUS_DOCUMENTS_CATALOG.find((d) => d.id === id);
        return doc ? buildSusDocumentHtml(doc, getFilledDataForDoc(id), timbreDe(doc)) : "";
      }),
    );
    if (onNavigateToEditorWithHtml) {
      onNavigateToEditorWithHtml(
        combinedHtml,
        docsToOpen.length === 1
          ? currentDocItem.shortTitle
          : `Documentos SUS (${docsToOpen.length} documentos)`,
        "sus",
      );
    } else {
      showToast("Navegando para o Editor A4...");
    }
  };

  const linhasDaLme = formData.lmeMedications?.length
    ? formData.lmeMedications
    : [linhaVaziaDaLme()];
  const alterarLinhaDaLme = (
    indice: number,
    alterar: (linha: ReturnType<typeof linhaVaziaDaLme>) => ReturnType<typeof linhaVaziaDaLme>,
  ) => {
    handleFieldChange(
      "lmeMedications",
      linhasDaLme.map((linha, i) => (i === indice ? alterar(linha) : linha)),
    );
  };

  return (
    <div
      data-state={isExportingPdf ? "loading" : "idle"}
      aria-busy={isExportingPdf}
      id="sus-documents-filler-hub"
      className="flex flex-col gap-3"
    >
      {toastMessage && (
        <AiToastSlot
          role="status"
          ariaLive="polite"
          className="bg-[var(--sidebar-surface-elevated)] text-[var(--sidebar-text-primary)] text-xs font-semibold px-4 py-2.5 rounded-xl shadow-2xl border border-[var(--surface-panel-border)] flex items-center gap-2 animate-tab-fade"
        >
          <Check className="w-4 h-4 text-[var(--status-dot-clinical)]" />
          <span>{toastMessage}</span>
        </AiToastSlot>
      )}

      {viewMode === "list" && (
        <SusCatalogListView
          darkMode={darkMode}
          selectedCategory={selectedCategory}
          searchTerm={searchTerm}
          selectedDocIds={selectedDocIds}
          filteredCatalog={filteredCatalog}
          onSelectCategory={setSelectedCategory}
          onSearchTermChange={setSearchTerm}
          onToggleDocSelection={toggleDocSelection}
          onStartFillingSingle={handleStartFillingSingle}
          onStartFillingMultiple={handleStartFillingMultiple}
        />
      )}

      {viewMode === "form" && (
        <div className="flex flex-col gap-3 animate-tab-fade">
          <SusFormHeaderBar
            currentDocItem={currentDocItem}
            selectedDocIds={selectedDocIds}
            activeFormDocId={activeFormDocId}
            onBackToList={() => setViewMode("list")}
            onSelectActiveDocId={setActiveFormDocId}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
            <div className="lg:col-span-7 flex flex-col gap-3">
              <SusCommonIdentityFields
                darkMode={darkMode}
                doctor={effectiveDoctor}
                currentDocItem={currentDocItem}
                formData={formData}
                onFieldChange={handleFieldChange}
              />

              <SusRegulatorySpecificFields
                darkMode={darkMode}
                currentDocItem={currentDocItem}
                formData={formData}
                linhasDaLme={linhasDaLme}
                onFieldChange={handleFieldChange}
                onAlterarLinhaDaLme={alterarLinhaDaLme}
                onResetDoc={handleResetActiveDoc}
              />
            </div>

            <SusSheetPreviewAndActionsColumn
              currentDocItem={currentDocItem}
              formData={formData}
              selectedDocIds={selectedDocIds}
              isExportingPdf={isExportingPdf}
              setIsExportingPdf={setIsExportingPdf}
              getFilledDataForDoc={getFilledDataForDoc}
              timbreDe={timbreDe}
              onFieldChange={handleFieldChange}
              onUpdateLmeRow={(idx, nextRow) => alterarLinhaDaLme(idx, () => nextRow)}
              onOpenInEditor={handleOpenInEditor}
              onOpenAllInEditor={handleOpenAllInEditor}
              onCopyMarkdown={handleCopyMarkdown}
              showToast={showToast}
            />
          </div>
        </div>
      )}
    </div>
  );
};
