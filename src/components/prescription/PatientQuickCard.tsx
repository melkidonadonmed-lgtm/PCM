import React from "react";
import { useOptionalPatientsWorkspace } from "../../contexts/PatientsWorkspaceContext";
import type { Patient } from "../../types";
import { dataLocalISO } from "../../utils/documentoClinico";
import { Icon } from "../Icon";
import { ActionButton } from "../ui/ActionButton";
import { Badge } from "../ui/Badge";
import { IconMedallion } from "../ui/IconMedallion";

export interface PatientQuickCardProps {
  patient: Patient;
  showExtraPatientFields?: boolean;
  onToggleExtraFields?: () => void;
  onUpdatePatient: (patient: Patient) => void;
  onOpenPatientModal: () => void;
  onRequestClearPatient?: () => void;
  onNavigateToCertificate?: () => void;
  onNavigateToReferral?: () => void;
  onNavigateToExams?: () => void;
  onNavigateToSus?: () => void;
}

/**
 * Compact Quick Patient Identification Island (prescription/ layer).
 * Displays Name and Weight (kg) side-by-side on a quiet mineral card surface.
 */
export const PatientQuickCard: React.FC<PatientQuickCardProps> = ({
  patient,
  onUpdatePatient,
  onOpenPatientModal,
  onRequestClearPatient,
}) => {
  const [weightDraft, setWeightDraft] = React.useState<string | null>(null);
  const patientsWs = useOptionalPatientsWorkspace();
  const encounterRevision = patientsWs?.encounterRevision ?? 0;
  const patientName = patient?.name?.trim() || "";
  const activeWeightGuard = patientsWs?.activeWeightGuard ?? null;
  const showStalePediatricBanner = Boolean(
    activeWeightGuard?.requiresConfirmation && (!patient.weightKg || patient.weightKg <= 0),
  );

  React.useEffect(() => {
    void patient.id;
    void encounterRevision;
    setWeightDraft(null);
  }, [patient.id, encounterRevision]);

  return (
    <section
      data-state="idle"
      aria-busy={false}
      aria-label="Identificação rápida do paciente"
      className="cq-card card-surface surface-card-minimal rounded-[16px] p-3.5 sm:p-4 space-y-2.5"
    >
      {/* Compact responsive header */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex items-center gap-2 min-w-0">
          <IconMedallion icon="person" tone="clinical" />
          <label
            htmlFor="quick-patient-name"
            className="text-sm font-semibold text-[var(--ink-primary)] cursor-pointer whitespace-nowrap"
          >
            Identificação do paciente
          </label>
          {patientName && (
            <Badge tone="clinical" tabular={false}>
              {patientsWs?.activeEncounterId ? "Atendimento ativo" : "Sincronizado"}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {patientName && patientsWs && (
            <ActionButton
              variant="secondary"
              size="sm"
              iconName="check_circle"
              iconClassName="text-[var(--icon-clinical)]"
              disabled={patientsWs.isTransitioning}
              onClick={() => void patientsWs.finalizeActiveEncounter()}
              className="whitespace-nowrap border-[var(--clinical)]"
              title="Finalizar consulta atual e arquivar no histórico longitudinal"
            >
              Finalizar e salvar
            </ActionButton>
          )}

          {patientName && onRequestClearPatient && (
            <ActionButton
              variant="danger"
              size="icon"
              iconName="delete"
              labelClassName="hidden sm:inline"
              onClick={onRequestClearPatient}
              aria-label="Limpar paciente e reiniciar consulta"
              className="whitespace-nowrap sm:w-auto sm:px-3 sm:py-1.5 sm:gap-2"
              title="Limpar paciente e reiniciar consulta"
            >
              Limpar
            </ActionButton>
          )}

          <ActionButton
            variant="secondary"
            size="sm"
            iconName="person_add"
            iconClassName="text-[var(--icon-clinical)]"
            onClick={onOpenPatientModal}
            className="whitespace-nowrap"
            title="Abrir cadastro clínico detalhado (CPF, endereço, alergias)"
          >
            Cadastro completo
          </ActionButton>
        </div>
      </div>

      {/* Single row: Patient Name (left) + Weight in kg (right) */}
      <div className="grid grid-cols-12 gap-2 sm:gap-2.5 items-center">
        <div className="col-span-8 sm:col-span-9 min-w-0">
          <input
            id="quick-patient-name"
            name="patientName"
            type="text"
            autoComplete="name"
            value={patient.name || ""}
            onChange={(e) => onUpdatePatient({ ...patient, name: e.target.value })}
            placeholder="Ex.: Maria de Oliveira Santos"
            className="tactile-input w-full h-11 min-h-[44px] px-3 rounded-[10px] border border-[var(--border-control)] text-[13px] font-medium text-[var(--ink-primary)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
          />
        </div>

        <div className="col-span-4 sm:col-span-3 relative flex items-center min-w-0">
          <label htmlFor="quick-patient-weight" className="sr-only">
            Peso do paciente em quilogramas
          </label>
          <input
            id="quick-patient-weight"
            name="patientWeightKg"
            type="number"
            step="0.1"
            min="0"
            aria-label="Peso do paciente em quilogramas"
            value={
              weightDraft !== null
                ? weightDraft
                : patient.weightKg > 0
                  ? String(patient.weightKg)
                  : ""
            }
            onChange={(e) => {
              const raw = e.target.value;
              setWeightDraft(raw);
              const parsed = parseFloat(raw.replace(",", "."));
              const safeWeight = Number.isNaN(parsed) || parsed < 0 ? 0 : parsed;
              onUpdatePatient({
                ...patient,
                weightKg: safeWeight,
                weightMeasuredAtIso: safeWeight > 0 ? dataLocalISO() : undefined,
              });
            }}
            onBlur={() => {
              if (weightDraft !== null) {
                const parsed = parseFloat(weightDraft.replace(",", "."));
                if (
                  !Number.isNaN(parsed) &&
                  parsed > 0 &&
                  patientsWs?.confirmActivePediatricWeight
                ) {
                  void patientsWs.confirmActivePediatricWeight(parsed);
                }
              }
              setWeightDraft(null);
            }}
            placeholder="Peso"
            className="tactile-input w-full h-11 min-h-[44px] pl-3 pr-8 rounded-[10px] border border-[var(--border-control)] text-[13px] font-medium text-[var(--ink-primary)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] tabular-nums clinical-tabular-nums"
          />
          <span className="absolute right-2.5 text-xs font-semibold text-[var(--ink-muted)] pointer-events-none clinical-unit">
            kg
          </span>
        </div>
      </div>

      {showStalePediatricBanner && activeWeightGuard && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--accent-amber-border)] bg-[var(--accent-amber-subtle)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-primary)]"
        >
          <span className="flex items-center gap-1.5 min-w-0 font-medium">
            <Icon name="warning" size={16} className="text-[var(--icon-warning)] shrink-0" />
            <span>
              {activeWeightGuard.reason || "Peso pediátrico desatualizado: confirme o peso atual."}
            </span>
          </span>
          {activeWeightGuard.lastRecordedWeightKg > 0 && patientsWs && (
            <button
              type="button"
              onClick={() =>
                void patientsWs.confirmActivePediatricWeight(activeWeightGuard.lastRecordedWeightKg)
              }
              className="btn-tactile-secondary min-h-[44px] px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              Confirmar {activeWeightGuard.lastRecordedWeightKg.toLocaleString("pt-BR")} kg hoje
            </button>
          )}
        </div>
      )}
    </section>
  );
};
