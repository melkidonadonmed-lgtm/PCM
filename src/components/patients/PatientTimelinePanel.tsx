import type React from "react";
import { useEffect, useRef, useState } from "react";
import { usePatientsWorkspace } from "../../contexts/PatientsWorkspaceContext";
import type { ClinicalEncounterEntity } from "../../core/domain/clinicalEntities";
import {
  type CloneEncounterResult,
  cloneEncounterForNewConsultation,
  getDefaultSelectedCloneItemIds,
} from "../../core/domain/patientAdapters";
import type { PatientEntity } from "../../core/domain/patientDomain";
import { clinicalRepository } from "../../core/storage/clinicalRepository";
import { useModalAccessibility } from "../../hooks/useModalAccessibility";
import type { DoctorProfile, WorkContext } from "../../types";
import { Icon } from "../Icon";
import { Badge } from "../ui/Badge";

interface PatientTimelinePanelProps {
  patient: PatientEntity;
  doctor: DoctorProfile;
  onBackToDirectory: () => void;
  onReprintHistoricalEncounter: (encounter: ClinicalEncounterEntity) => void;
  onApplyCloneToNewConsultation: (
    targetPatient: PatientEntity,
    cloneResult: CloneEncounterResult,
  ) => Promise<void>;
}

const FALLBACK_CLINIC_CONTEXT: WorkContext = {
  id: "ctx-ubs",
  name: "Consultório",
  sphere: "private",
  clinicName: "Consultório",
  clinicAddress: "",
  logoAlignment: "left",
  createdAt: 0,
  updatedAt: 0,
};

export const PatientTimelinePanel: React.FC<PatientTimelinePanelProps> = ({
  patient,
  doctor,
  onBackToDirectory,
  onReprintHistoricalEncounter,
  onApplyCloneToNewConsultation,
}) => {
  const { activeContext, voidHistoricalEncounter } = usePatientsWorkspace();
  const [encounters, setEncounters] = useState<ClinicalEncounterEntity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [cloneSource, setCloneSource] = useState<ClinicalEncounterEntity | null>(null);
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());
  const [includeExams, setIncludeExams] = useState(true);
  const [includeReferral, setIncludeReferral] = useState(false);
  const [allergyAckConfirmed, setAllergyAckConfirmed] = useState(false);
  const [manualPedAckConfirmed, setManualPedAckConfirmed] = useState(false);
  const [voidTargetId, setVoidTargetId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState("");

  const cloneModalRef = useRef<HTMLDivElement | null>(null);
  const voidModalRef = useRef<HTMLFormElement | null>(null);

  useModalAccessibility({
    isOpen: Boolean(cloneSource),
    onClose: () => setCloneSource(null),
    containerRef: cloneModalRef,
  });

  useModalAccessibility({
    isOpen: Boolean(voidTargetId),
    onClose: () => {
      setVoidTargetId(null);
      setVoidReason("");
    },
    containerRef: voidModalRef,
  });

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    const clinicFilter =
      activeContext?.scopeMode === "isolated" && activeContext.id
        ? { clinicId: activeContext.id }
        : undefined;
    clinicalRepository
      .listEncountersByPatient?.(patient.id, clinicFilter)
      .then((list) => {
        if (!active) return;
        setEncounters(list);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeContext?.id, activeContext?.scopeMode, patient.id]);

  const handleOpenCloneModal = (enc: ClinicalEncounterEntity) => {
    setCloneSource(enc);
    setSelectedItemIds(new Set(getDefaultSelectedCloneItemIds(enc.prescriptionItems)));
    setIncludeExams(enc.selectedExams.length > 0);
    setIncludeReferral(Boolean(enc.referral?.reason?.trim()));
    setAllergyAckConfirmed(false);
    setManualPedAckConfirmed(false);
  };

  const clonePreview = cloneSource
    ? cloneEncounterForNewConsultation(
        cloneSource,
        patient,
        activeContext ?? FALLBACK_CLINIC_CONTEXT,
        doctor,
        {
          selectedItemIds: Array.from(selectedItemIds),
          includeExams,
          includeReferral,
        },
      )
    : null;

  const hasClonableContent = Boolean(
    clonePreview &&
      (clonePreview.prescriptionItems.length > 0 ||
        clonePreview.selectedExams.length > 0 ||
        Boolean(clonePreview.referral)),
  );
  const cloneSubmitDisabled = Boolean(
    !clonePreview ||
      !hasClonableContent ||
      clonePreview.blockedPediatricItemIds.length > 0 ||
      (clonePreview.allergyConflicts.length > 0 && !allergyAckConfirmed) ||
      (clonePreview.manualReviewPediatricItemIds.length > 0 && !manualPedAckConfirmed),
  );

  const handleConfirmVoid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTargetId || !voidReason.trim()) return;
    const ok = await voidHistoricalEncounter(voidTargetId, voidReason.trim());
    if (ok) {
      setEncounters((prev) =>
        prev.map((item) =>
          item.id === voidTargetId
            ? { ...item, status: "voided", voidReason: voidReason.trim(), voidedAt: Date.now() }
            : item,
        ),
      );
      setVoidTargetId(null);
      setVoidReason("");
    }
  };

  return (
    <div className="cq-card card-surface surface-card-minimal rounded-2xl p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToDirectory}
            aria-label="Voltar ao diretório de pacientes"
            className="btn-tactile-secondary min-h-[44px] min-w-[44px] px-2.5 rounded-xl inline-flex items-center justify-center cursor-pointer"
          >
            <Icon name="arrow_back" size={18} />
          </button>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)] truncate">
              Linha do Tempo — {patient.name}
            </h2>
            <p className="text-xs text-[var(--ink-muted)] truncate">
              {patient.allergies.length > 0
                ? `Alergias: ${patient.allergies.join(", ")}`
                : "Sem alergias documentadas"}
            </p>
          </div>
        </div>
      </div>

      {isLoading ? (
        <p className="text-xs text-[var(--ink-muted)] p-4">Carregando histórico local...</p>
      ) : encounters.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--hairline)] p-6 text-center text-xs text-[var(--ink-muted)]">
          Nenhum atendimento registrado no histórico deste paciente.
        </div>
      ) : (
        <div className="space-y-2.5">
          {encounters.map((enc) => (
            <article
              key={enc.id}
              className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-card)] p-3.5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[var(--ink-primary)] clinical-tabular-nums">
                    {enc.dateIso || new Date(enc.startedAt).toLocaleDateString("pt-BR")}
                  </span>
                  <Badge
                    tone={
                      enc.status === "voided"
                        ? "danger"
                        : enc.status === "finalized" || enc.status === "signed"
                          ? "clinical"
                          : "neutral"
                    }
                  >
                    {enc.status === "voided"
                      ? "Anulado"
                      : enc.status === "signed"
                        ? "Assinado"
                        : enc.status === "finalized"
                          ? "Finalizado"
                          : "Em aberto"}
                  </Badge>
                  {enc.conflictOfId && (
                    <Badge tone="warning">Cópia de conflito E2EE — revisar</Badge>
                  )}
                  {enc.clinicSnapshot?.clinicName && (
                    <span className="text-xs text-[var(--ink-muted)]">
                      {enc.clinicSnapshot.clinicName}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onReprintHistoricalEncounter(enc)}
                    className="btn-tactile-secondary min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Icon name="print" size={15} />
                    <span>
                      {enc.status === "voided" ? "Visualizar Anulado" : "2ª Via / Visualizar"}
                    </span>
                  </button>
                  {enc.status !== "voided" && (
                    <button
                      type="button"
                      onClick={() => handleOpenCloneModal(enc)}
                      className="btn-tactile-secondary border-[var(--clinical)] text-[var(--ink-clinical)] min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Icon name="content_copy" size={15} />
                      <span>Clonar para Nova Consulta</span>
                    </button>
                  )}
                  {(enc.status === "finalized" || enc.status === "signed") && (
                    <button
                      type="button"
                      onClick={() => setVoidTargetId(enc.id)}
                      className="btn-tactile-danger min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Icon name="close" size={14} />
                      <span>Anular</span>
                    </button>
                  )}
                </div>
              </div>

              {enc.voidReason && (
                <p className="text-xs text-[var(--status-danger)] font-medium">
                  Motivo da anulação: {enc.voidReason}
                </p>
              )}

              {enc.prescriptionItems.length > 0 && (
                <p className="text-xs text-[var(--ink-secondary)]">
                  <strong>Receita:</strong> {enc.prescriptionItems.map((i) => i.name).join(" • ")}
                </p>
              )}
            </article>
          ))}
        </div>
      )}

      {cloneSource && clonePreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="clone-hitl-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCloneSource(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setCloneSource(null);
          }}
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[var(--modal-scrim-bg)]"
        >
          <div
            ref={cloneModalRef}
            className="tactile-modal modal-content rounded-2xl max-w-lg w-full p-4 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[var(--hairline)]">
              <h3
                id="clone-hitl-modal-title"
                className="text-sm font-semibold text-[var(--ink-primary)]"
              >
                Clonar Itens para Nova Consulta (HITL)
              </h3>
              <button
                type="button"
                onClick={() => setCloneSource(null)}
                className="btn-tactile-icon touch-target"
                aria-label="Fechar modal de clonagem"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            {clonePreview.allergyConflicts.length > 0 && (
              <div
                role="alert"
                className="rounded-xl border border-[var(--status-danger)] bg-[var(--accent-rose-subtle)] p-2.5 text-xs text-[var(--status-danger)] space-y-2"
              >
                <p className="font-semibold">
                  Alerta de Alergia (HITL #2):{" "}
                  {clonePreview.allergyConflicts
                    .map((c) => `${c.medicationName} (${c.matchedAllergy})`)
                    .join("; ")}
                </p>
                <label className="flex items-start gap-2 min-h-[44px] py-1 text-[var(--ink-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allergyAckConfirmed}
                    onChange={(e) => setAllergyAckConfirmed(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    Confirmo que avaliei o alerta de alergia/reatividade cruzada e assumo a
                    responsabilidade clínica pela clonagem.
                  </span>
                </label>
              </div>
            )}

            {clonePreview.blockedPediatricItemIds.length > 0 && (
              <div
                role="alert"
                className="rounded-xl border border-[var(--accent-amber-border)] bg-[var(--accent-amber-subtle)] p-2.5 text-xs text-[var(--ink-primary)]"
              >
                {clonePreview.weightGuard.reason ||
                  "Itens pediátricos bloqueados sem confirmação atual do peso (Sem peso, sem dose)."}
              </div>
            )}

            {clonePreview.manualReviewPediatricItemIds.length > 0 && (
              <div
                role="alert"
                className="rounded-xl border border-[var(--accent-amber-border)] bg-[var(--accent-amber-subtle)] p-2.5 text-xs text-[var(--ink-primary)] space-y-2"
              >
                <p className="font-semibold">
                  Revisão Pediátrica Manual Obrigatória (HITL #1):{" "}
                  {clonePreview.manualReviewPediatricItemIds.length} item(ns) pediátrico(s) fora do
                  catálogo determinístico requerem conferência manual da posologia ao peso atual.
                </p>
                <label className="flex items-start gap-2 min-h-[44px] py-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={manualPedAckConfirmed}
                    onChange={(e) => setManualPedAckConfirmed(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>Confirmo que revisarei manualmente a dose pediátrica na receita.</span>
                </label>
              </div>
            )}

            {clonePreview.recalculatedDiffs.length > 0 && (
              <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-card-lit)] p-2.5 text-xs space-y-1">
                <p className="font-semibold text-[var(--ink-primary)]">
                  Recálculo automático pelo peso atual:
                </p>
                {clonePreview.recalculatedDiffs.map((d) => (
                  <p key={d.itemId} className="text-[var(--ink-secondary)] clinical-tabular-nums">
                    {d.medName}: {d.previousDoseText} → <strong>{d.nextDoseText}</strong> (
                    {d.currentWeightKg.toLocaleString("pt-BR")} kg)
                  </p>
                ))}
              </div>
            )}

            {cloneSource.prescriptionItems.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)] rounded-xl border border-dashed border-[var(--hairline)] p-3">
                Este atendimento não continha medicamentos na receita. Selecione exames ou
                encaminhamento abaixo para clonar.
              </p>
            ) : (
              <div className="max-h-56 overflow-y-auto space-y-1.5">
                {cloneSource.prescriptionItems.map((item) => {
                  const checked = selectedItemIds.has(item.id);
                  return (
                    <label
                      key={item.id}
                      className="flex items-center gap-2 min-h-[44px] rounded-xl border border-[var(--hairline)] p-2.5 text-xs cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          setSelectedItemIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(item.id)) next.delete(item.id);
                            else next.add(item.id);
                            return next;
                          });
                        }}
                      />
                      <span className="font-semibold text-[var(--ink-primary)]">{item.name}</span>
                    </label>
                  );
                })}
              </div>
            )}

            <div className="space-y-1">
              <label className="flex items-center gap-2 min-h-[44px] text-xs text-[var(--ink-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeExams}
                  disabled={cloneSource.selectedExams.length === 0}
                  onChange={(e) => setIncludeExams(e.target.checked)}
                />
                <span>Incluir exames solicitados ({cloneSource.selectedExams.length})</span>
              </label>

              {Boolean(cloneSource.referral?.reason?.trim()) && (
                <label className="flex items-center gap-2 min-h-[44px] text-xs text-[var(--ink-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeReferral}
                    onChange={(e) => setIncludeReferral(e.target.checked)}
                  />
                  <span>Incluir encaminhamento (nova data de hoje)</span>
                </label>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--hairline)]">
              <button
                type="button"
                onClick={() => setCloneSource(null)}
                className="btn-tactile-secondary min-h-[44px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={cloneSubmitDisabled}
                onClick={() => {
                  void onApplyCloneToNewConsultation(patient, clonePreview);
                  setCloneSource(null);
                }}
                className="btn-tactile-primary min-h-[44px] px-4 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Criar Nova Consulta
              </button>
            </div>
          </div>
        </div>
      )}

      {voidTargetId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="void-encounter-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setVoidTargetId(null);
              setVoidReason("");
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setVoidTargetId(null);
              setVoidReason("");
            }
          }}
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[var(--modal-scrim-bg)]"
        >
          <form
            ref={voidModalRef}
            onSubmit={handleConfirmVoid}
            className="tactile-modal modal-content rounded-2xl max-w-md w-full p-4 space-y-3"
          >
            <h3
              id="void-encounter-modal-title"
              className="text-sm font-semibold text-[var(--ink-primary)]"
            >
              Anular Atendimento Finalizado (Retificação)
            </h3>
            <p className="text-xs text-[var(--ink-muted)]">
              Por segurança médico-legal, registros finalizados não são apagados — ficam marcados
              como anulados com motivo auditável.
            </p>
            <label htmlFor="void-reason-input" className="sr-only">
              Motivo da anulação
            </label>
            <input
              id="void-reason-input"
              type="text"
              required
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="Ex.: Digitação em paciente homônimo / erro de prescrição"
              className="tactile-input w-full min-h-[44px] px-3 rounded-xl text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setVoidTargetId(null);
                  setVoidReason("");
                }}
                className="btn-tactile-secondary min-h-[44px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!voidReason.trim()}
                className="btn-tactile-danger min-h-[44px] px-4 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Confirmar Anulação
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
