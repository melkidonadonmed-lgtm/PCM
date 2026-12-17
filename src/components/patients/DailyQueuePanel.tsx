import type React from "react";
import { useMemo, useState } from "react";
import { usePatientsWorkspace } from "../../contexts/PatientsWorkspaceContext";
import type { ClinicalEncounterEntity } from "../../core/domain/clinicalEntities";
import {
  evaluatePediatricWeightStatus,
  normalizePatientSearchName,
  type PatientEntity,
} from "../../core/domain/patientDomain";
import { Icon } from "../Icon";
import { Badge } from "../ui/Badge";

interface DailyQueuePanelProps {
  onNavigateToPrescription: () => void;
  onReprintHistoricalEncounter?: (encounter: ClinicalEncounterEntity) => void;
  hasActivePatientName?: boolean;
}

export function resolveReusedPatientQueueWeightPrefill(
  pat: Pick<PatientEntity, "birthDateIso" | "ageText" | "weightKg" | "weightMeasuredAtIso">,
  todayIso?: string,
): string {
  const pedStatus = evaluatePediatricWeightStatus(pat, todayIso);
  if (pat.weightKg > 0 && !(pedStatus.isPediatric && pedStatus.isStale)) {
    return String(pat.weightKg);
  }
  return "";
}

export function resolveQueueSubmitWeightKg(params: {
  selectedExistingPatient: PatientEntity | null;
  quickWeightEdited: boolean;
  quickWeightText: string;
}): number | undefined {
  const parsedWeight = parseFloat(params.quickWeightText.replace(",", "."));
  const shouldSendWeight =
    (!params.selectedExistingPatient || params.quickWeightEdited) &&
    Number.isFinite(parsedWeight) &&
    parsedWeight > 0;
  return shouldSendWeight ? parsedWeight : undefined;
}

function getStatusBadge(status: ClinicalEncounterEntity["status"]): {
  label: string;
  tone: "clinical" | "neutral" | "warning" | "danger";
} {
  if (status === "in_progress") return { label: "Em atendimento", tone: "clinical" };
  if (status === "finalized" || status === "signed") {
    return { label: "Finalizado", tone: "neutral" };
  }
  if (status === "voided") return { label: "Anulado", tone: "danger" };
  return { label: "Na fila", tone: "warning" };
}

export const DailyQueuePanel: React.FC<DailyQueuePanelProps> = ({
  onNavigateToPrescription,
  onReprintHistoricalEncounter,
  hasActivePatientName = false,
}) => {
  const {
    activeEncounterId,
    isTransitioning,
    todayEncounters,
    carryoverEncounters,
    clinicPatients,
    activeContext,
    addQuickPatientToQueue,
    switchToEncounter,
    removeQueueEncounter,
    finalizeActiveEncounter,
  } = usePatientsWorkspace();

  const [quickName, setQuickName] = useState("");
  const [selectedExistingPatient, setSelectedExistingPatient] = useState<PatientEntity | null>(
    null,
  );
  const [quickWeight, setQuickWeight] = useState("");
  const [quickWeightEdited, setQuickWeightEdited] = useState(false);
  const [quickAge, setQuickAge] = useState("");
  const [quickComplaint, setQuickComplaint] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const matchingExistingPatients = useMemo(() => {
    const q = normalizePatientSearchName(quickName);
    const qDigits = quickName.replace(/\D/g, "");
    if ((!q || q.length < 2) && qDigits.length < 3) return [];
    if (selectedExistingPatient && normalizePatientSearchName(selectedExistingPatient.name) === q) {
      return [];
    }
    return clinicPatients
      .filter((p) => {
        if (q && p.normalizedName.includes(q)) return true;
        if (qDigits.length >= 3) {
          return (
            Boolean(p.cpfNormalized?.includes(qDigits)) ||
            Boolean(p.cnsNormalized?.includes(qDigits))
          );
        }
        return false;
      })
      .slice(0, 5);
  }, [clinicPatients, quickName, selectedExistingPatient]);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickName.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await addQuickPatientToQueue({
        name: quickName.trim(),
        existingPatientId: selectedExistingPatient?.id,
        weightKg: resolveQueueSubmitWeightKg({
          selectedExistingPatient,
          quickWeightEdited,
          quickWeightText: quickWeight,
        }),
        ageText: quickAge.trim() || undefined,
        chiefComplaintShort: quickComplaint.trim() || undefined,
      });
      setQuickName("");
      setSelectedExistingPatient(null);
      setQuickWeight("");
      setQuickWeightEdited(false);
      setQuickAge("");
      setQuickComplaint("");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenInRx = async (encId: string) => {
    await switchToEncounter(encId);
    onNavigateToPrescription();
  };

  const canFinalize = Boolean(activeEncounterId || hasActivePatientName);

  return (
    <div className="space-y-3">
      {/* Formulário compacto de entrada rápida na fila do dia */}
      <form
        onSubmit={handleQuickAdd}
        className="cq-card card-surface surface-card-minimal rounded-2xl p-3.5 sm:p-4 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Icon name="person_add" size={18} className="text-[var(--ink-clinical)]" />
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
              Adicionar à Fila do Dia
            </h2>
          </div>
          <span className="text-xs text-[var(--ink-muted)]">
            {activeContext?.clinicName || activeContext?.name || "Consultório"}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
          <div className="md:col-span-4 relative">
            <label htmlFor="queue-quick-name" className="sr-only">
              Nome do paciente
            </label>
            <input
              id="queue-quick-name"
              type="text"
              required
              value={quickName}
              onChange={(e) => {
                setQuickName(e.target.value);
                setSelectedExistingPatient(null);
              }}
              placeholder="Ex.: Maria Aparecida Silva"
              className="tactile-input w-full min-h-[44px] px-3 rounded-xl text-xs font-medium"
            />
            {selectedExistingPatient && (
              <div className="mt-1 space-y-0.5">
                <span className="text-[11px] text-[var(--ink-clinical)] font-semibold block">
                  Vinculado ao cadastro existente ({selectedExistingPatient.name})
                </span>
                {(() => {
                  const st = evaluatePediatricWeightStatus(selectedExistingPatient);
                  return st.isPediatric && st.isStale ? (
                    <span className="text-[11px] text-[var(--ink-warning)] font-semibold block">
                      Peso pediátrico anterior vencido — informe o peso aferido hoje.
                    </span>
                  ) : null;
                })()}
              </div>
            )}
            {matchingExistingPatients.length > 0 && (
              <div
                role="listbox"
                aria-label="Pacientes já cadastrados"
                className="tactile-dropdown mt-1 rounded-xl p-1 space-y-0.5"
              >
                {matchingExistingPatients.map((pat) => (
                  <button
                    key={pat.id}
                    type="button"
                    role="option"
                    aria-selected={selectedExistingPatient?.id === pat.id}
                    onClick={() => {
                      setSelectedExistingPatient(pat);
                      setQuickName(pat.name);
                      setQuickAge(pat.ageText || "");
                      setQuickWeight(resolveReusedPatientQueueWeightPrefill(pat));
                      setQuickWeightEdited(false);
                    }}
                    className="w-full min-h-[44px] px-2.5 py-1.5 rounded-lg text-left text-xs hover:bg-[var(--surface-hover)] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="font-semibold text-[var(--ink-primary)] truncate">
                      {pat.name}
                    </span>
                    <span className="text-[11px] text-[var(--ink-muted)] shrink-0">
                      Reutilizar cadastro
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="md:col-span-2">
            <label htmlFor="queue-quick-age" className="sr-only">
              Idade (opcional)
            </label>
            <input
              id="queue-quick-age"
              type="text"
              value={quickAge}
              onChange={(e) => setQuickAge(e.target.value)}
              placeholder="Ex.: 6 anos"
              className="tactile-input w-full min-h-[44px] px-3 rounded-xl text-xs font-medium"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="queue-quick-weight" className="sr-only">
              Peso em kg (opcional)
            </label>
            <input
              id="queue-quick-weight"
              type="number"
              min="0"
              step="0.1"
              value={quickWeight}
              onChange={(e) => {
                setQuickWeight(e.target.value);
                setQuickWeightEdited(true);
              }}
              placeholder="Ex.: 22,5"
              className="tactile-input w-full min-h-[44px] px-3 rounded-xl text-xs font-medium clinical-tabular-nums"
            />
          </div>
          <div className="md:col-span-4 flex gap-2 min-w-0">
            <input
              type="text"
              aria-label="Queixa breve (opcional)"
              value={quickComplaint}
              onChange={(e) => setQuickComplaint(e.target.value)}
              placeholder="Ex.: Febre há 2 dias"
              className="tactile-input flex-1 min-w-0 min-h-[44px] px-3 rounded-xl text-xs font-medium"
            />
            <button
              type="submit"
              disabled={!quickName.trim() || isSubmitting}
              className="btn-tactile-primary min-h-[44px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
            >
              <Icon name="add" size={16} />
              <span>Na Fila</span>
            </button>
          </div>
        </div>
      </form>

      {/* Plantão noturno / dias anteriores com atendimentos ainda em aberto */}
      {carryoverEncounters.length > 0 && (
        <div className="cq-card card-surface surface-card-minimal rounded-2xl p-3.5 border-l-[3px] border-l-[var(--accent-amber)] space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink-primary)] clinical-tabular-nums">
            <Icon name="schedule" size={16} className="text-[var(--icon-warning)]" />
            <span>
              Atendimentos em aberto de plantão/dia anterior ({carryoverEncounters.length})
            </span>
          </div>
          <div className="space-y-1.5">
            {carryoverEncounters.map((enc) => (
              <div
                key={enc.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--surface-inset)] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-[var(--ink-primary)]">
                    {enc.patient.name}
                  </span>
                  <span className="text-[var(--ink-muted)] ml-2 clinical-tabular-nums">
                    ({enc.dateIso})
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isTransitioning}
                    onClick={() => void handleOpenInRx(enc.id)}
                    className="btn-tactile-secondary min-h-[44px] px-3 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Retomar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Lista da Fila do Dia */}
      <div className="cq-card card-surface surface-card-minimal rounded-2xl p-3.5 sm:p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Icon name="calendar_today" size={18} className="text-[var(--ink-clinical)]" />
            <h2 className="text-sm font-semibold text-[var(--ink-primary)] clinical-tabular-nums">
              Pacientes de Hoje ({todayEncounters.length})
            </h2>
          </div>
          {canFinalize && (
            <button
              type="button"
              disabled={isTransitioning}
              onClick={() => void finalizeActiveEncounter()}
              className="btn-tactile-clinical min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Icon name="check_circle" size={15} />
              <span>Finalizar Ativo</span>
            </button>
          )}
        </div>

        {todayEncounters.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--hairline)] p-6 text-center text-xs text-[var(--ink-muted)] space-y-1">
            <Icon name="event_available" size={24} className="mx-auto opacity-60" />
            <p className="font-semibold text-[var(--ink-primary)]">
              Nenhum paciente agendado ou em fila hoje nesta clínica.
            </p>
            <p>Use o formulário acima para montar sua fila de atendimento em segundos.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {todayEncounters.map((enc, idx) => {
              const isActive = enc.id === activeEncounterId;
              const badge = getStatusBadge(enc.status);
              const weightGuard = evaluatePediatricWeightStatus({
                birthDate: enc.patient.birthDate,
                ageText: enc.patient.ageText,
                weightKg: enc.patient.weightKg,
                weightMeasuredAtIso: enc.patient.weightMeasuredAtIso,
                weightCalcEnabled: enc.patient.weightCalcEnabled,
              });
              return (
                <div
                  key={enc.id}
                  className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2.5 transition ${
                    isActive
                      ? "border-[var(--clinical)] bg-[var(--surface-card-lit)]"
                      : "border-[var(--hairline)] bg-[var(--surface-card)]"
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-[var(--ink-muted)] clinical-tabular-nums">
                        #{enc.queueOrderIndex ?? idx + 1}
                      </span>
                      <span className="text-sm font-semibold text-[var(--ink-primary)] truncate">
                        {enc.patient.name}
                      </span>
                      <Badge tone={badge.tone}>{badge.label}</Badge>
                      {isActive && <Badge tone="clinical">Em tela</Badge>}
                      {weightGuard.isPediatric && weightGuard.requiresConfirmation && (
                        <Badge tone="warning">Confirmar peso</Badge>
                      )}
                    </div>
                    <p className="text-xs text-[var(--ink-muted)] truncate clinical-tabular-nums">
                      {enc.arrivalTimeBr ? `Chegada ${enc.arrivalTimeBr}` : "Sem horário"}
                      {enc.patient.ageText ? ` • ${enc.patient.ageText}` : ""}
                      {enc.patient.weightKg > 0
                        ? ` • ${enc.patient.weightKg.toLocaleString("pt-BR")} kg`
                        : ""}
                      {enc.chiefComplaintShort ? ` • ${enc.chiefComplaintShort}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {(enc.status === "finalized" || enc.status === "signed") &&
                      onReprintHistoricalEncounter && (
                        <button
                          type="button"
                          onClick={() => onReprintHistoricalEncounter(enc)}
                          className="btn-tactile-secondary min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Icon name="print" size={15} />
                          <span>2ª Via</span>
                        </button>
                      )}

                    {enc.status !== "finalized" &&
                      enc.status !== "signed" &&
                      enc.status !== "voided" && (
                        <>
                          <button
                            type="button"
                            disabled={isTransitioning}
                            onClick={() => void handleOpenInRx(enc.id)}
                            className="btn-tactile-secondary text-[var(--ink-clinical)] min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <Icon name="clinical_notes" size={15} />
                            <span>{isActive ? "Ir para Receita" : "Atender"}</span>
                          </button>

                          {pendingDeleteId === enc.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setPendingDeleteId(null);
                                  void removeQueueEncounter(enc.id);
                                }}
                                className="btn-tactile-danger min-h-[44px] px-2.5 rounded-xl text-xs font-bold cursor-pointer"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDeleteId(null)}
                                className="btn-tactile-secondary min-h-[44px] px-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(enc.id)}
                              aria-label={`Remover ${enc.patient.name} da fila`}
                              className="btn-tactile-danger min-h-[44px] min-w-[44px] px-2.5 rounded-xl inline-flex items-center justify-center cursor-pointer"
                              title="Remover da fila (apenas atendimentos ainda não finalizados)"
                            >
                              <Icon name="delete" size={16} />
                            </button>
                          )}
                        </>
                      )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
