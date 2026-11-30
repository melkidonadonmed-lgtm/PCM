import type React from "react";
import type { DoctorProfile, Patient } from "../../types";
import { medicoConfigurado } from "../../utils/medicoConfigurado";
import { Icon } from "../Icon";
import { Badge } from "../ui/Badge";
import { SoftCard } from "../ui/SoftCard";

export interface ConsultationReadinessBarProps {
  doctor: DoctorProfile;
  patient: Patient;
  prescriptionCount: number;
  documentsCount: number;
  onOpenDoctorModal: () => void;
  onOpenPatientModal: () => void;
  onOpenCommandPalette: () => void;
  compactOnDesktop?: boolean;
  hideSearchTrigger?: boolean;
}

/**
 * Organismo Bento de Prontidão Clínica Anti-TDAH (Camada bento/).
 * Exibe em linha única o status determinístico do atendimento (Emitente, Paciente/Peso, Conduta e Busca Ctrl+K).
 */
export const ConsultationReadinessBar: React.FC<ConsultationReadinessBarProps> = ({
  doctor,
  patient,
  prescriptionCount,
  documentsCount,
  onOpenDoctorModal,
  onOpenPatientModal,
  onOpenCommandPalette,
  compactOnDesktop = false,
  hideSearchTrigger = false,
}) => {
  const isDoctorOk = medicoConfigurado(doctor);
  const hasPatient = Boolean(patient?.name?.trim());
  const weightKg = patient?.weightKg && patient.weightKg > 0 ? patient.weightKg : 0;
  const totalConductItems = prescriptionCount + documentsCount;
  const hideRedundantDesktop = compactOnDesktop;

  return (
    <SoftCard
      variant="flat"
      state="idle"
      role="region"
      aria-label="Resumo rápido de prontidão da consulta"
      className={`w-full max-w-7xl mx-auto px-3 sm:px-4 py-2 mb-3.5 sm:mb-4 rounded-2xl flex items-center justify-between gap-2 no-print overflow-x-auto scrollbar-none ${
        hideRedundantDesktop ? "lg:hidden" : ""
      }`}
    >
      <div
        data-state="idle"
        aria-busy={false}
        className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink"
      >
        <button
          type="button"
          onClick={onOpenDoctorModal}
          className="touch-target chip-neutral inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none min-h-[44px] min-w-[44px] px-2.5 py-1.5 shrink-0"
        >
          <Icon
            name={isDoctorOk ? "verified_user" : "warning"}
            size={15}
            className={isDoctorOk ? "text-[var(--ink-clinical)]" : "text-[var(--accent-amber)]"}
          />
          <span className="truncate max-w-28 sm:max-w-44">
            {isDoctorOk ? `Dr(a). ${doctor.name.split(" ")[0]}` : "CRM pendente"}
          </span>
          {isDoctorOk && (
            <Badge tone="clinical" tabular className="hidden sm:inline-flex">
              {doctor.crm}/{doctor.crmState || "UF"}
            </Badge>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenPatientModal}
          className="touch-target chip-neutral inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none min-h-[44px] min-w-[44px] px-2.5 py-1.5 min-w-0"
        >
          <Icon
            name={hasPatient ? "person" : "person_add"}
            size={15}
            className={hasPatient ? "text-[var(--ink-clinical)]" : "text-[var(--ink-muted)]"}
          />
          <span className="truncate max-w-28 sm:max-w-44">
            {hasPatient ? patient.name : "Sem paciente"}
          </span>
          {weightKg > 0 && (
            <Badge tone="info" tabular className="unit-badge">
              {weightKg.toLocaleString("pt-BR")} kg
            </Badge>
          )}
        </button>

        {totalConductItems > 0 && (
          <Badge tone="neutral" tabular className="hidden sm:inline-flex">
            {prescriptionCount} itens • {documentsCount} docs
          </Badge>
        )}
      </div>

      {!hideSearchTrigger && (
        <button
          type="button"
          onClick={onOpenCommandPalette}
          aria-label="Abrir busca rápida e navegação global (Ctrl+K)"
          className="touch-target btn-tactile-secondary inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[44px] min-w-[44px] text-xs font-semibold focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none shrink-0"
        >
          <Icon name="search" size={15} className="text-[var(--ink-clinical)]" />
          <span className="hidden md:inline">Busca rápida (Medicamentos, SUS, Kits)</span>
          <span className="md:hidden">Buscar</span>
          <Badge tone="neutral" tabular className="hidden sm:inline-flex">
            Ctrl+K
          </Badge>
        </button>
      )}
    </SoftCard>
  );
};
