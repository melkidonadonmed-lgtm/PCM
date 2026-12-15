import type React from "react";
import { useEffect, useMemo, useState } from "react";
import { usePatientsWorkspace } from "../../contexts/PatientsWorkspaceContext";
import {
  evaluatePediatricWeightStatus,
  normalizePatientSearchName,
  type PatientEntity,
} from "../../core/domain/patientDomain";
import { Icon } from "../Icon";
import { Badge } from "../ui/Badge";

interface PatientDirectoryPanelProps {
  onSelectPatientTimeline: (patient: PatientEntity) => void;
  onStartEncounter: (patient: PatientEntity) => void;
}

export const PatientDirectoryPanel: React.FC<PatientDirectoryPanelProps> = ({
  onSelectPatientTimeline,
  onStartEncounter,
}) => {
  const { clinicPatients, activeContext } = usePatientsWorkspace();
  const isIsolatedClinic = activeContext?.scopeMode === "isolated";
  const [searchTerm, setSearchTerm] = useState("");
  const [clinicOnly, setClinicOnly] = useState(true);

  useEffect(() => {
    if (isIsolatedClinic) {
      setClinicOnly(true);
    }
  }, [isIsolatedClinic]);

  const effectiveClinicOnly = isIsolatedClinic ? true : clinicOnly;

  const filteredPatients = useMemo(() => {
    const q = normalizePatientSearchName(searchTerm);
    const qDigits = searchTerm.replace(/\D/g, "");
    const activeCid = activeContext?.id;
    return clinicPatients.filter((p) => {
      if (
        effectiveClinicOnly &&
        activeCid &&
        p.clinicIds.length > 0 &&
        !p.clinicIds.includes(activeCid)
      ) {
        return false;
      }
      if (!q && !qDigits) return true;
      const matchesName = Boolean(q && p.normalizedName.includes(q));
      const matchesDigits =
        qDigits.length >= 2 &&
        (Boolean(p.cpfNormalized?.includes(qDigits)) ||
          Boolean(p.cnsNormalized?.includes(qDigits)) ||
          Boolean((p.documentNumber ?? "").replace(/\D/g, "").includes(qDigits)));
      return matchesName || matchesDigits;
    });
  }, [activeContext?.id, clinicPatients, effectiveClinicOnly, searchTerm]);

  return (
    <div className="cq-card card-surface surface-card-minimal rounded-2xl p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon name="groups" size={18} className="text-[var(--ink-clinical)]" />
          <h2 className="text-sm font-semibold text-[var(--ink-primary)] clinical-tabular-nums">
            Diretório de Pacientes ({filteredPatients.length})
          </h2>
        </div>

        <button
          type="button"
          aria-pressed={effectiveClinicOnly}
          disabled={isIsolatedClinic}
          title={
            isIsolatedClinic
              ? "Esta clínica opera em modo isolado (somente pacientes deste local)"
              : "Alternar entre pacientes desta clínica e todas as clínicas"
          }
          onClick={() => setClinicOnly((prev) => !prev)}
          className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-70 ${
            effectiveClinicOnly ? "btn-tactile-secondary border-[var(--clinical)]" : "chip-neutral"
          }`}
        >
          <Icon name="filter_list" size={15} />
          <span>
            {isIsolatedClinic
              ? "Isolado nesta clínica"
              : effectiveClinicOnly
                ? "Somente desta clínica"
                : "Todas as clínicas"}
          </span>
        </button>
      </div>

      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none flex items-center">
          <Icon name="search" size={16} />
        </span>
        <input
          type="search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Ex.: Maria Silva, CPF ou CNS..."
          aria-label="Buscar paciente no diretório"
          className="tactile-input w-full min-h-[44px] pl-9 pr-3 rounded-xl text-xs font-medium"
        />
      </div>

      {filteredPatients.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--hairline)] p-6 text-center text-xs text-[var(--ink-muted)] space-y-1">
          <Icon name="person" size={24} className="mx-auto opacity-60" />
          <p className="font-semibold text-[var(--ink-primary)]">
            Nenhum paciente encontrado neste filtro.
          </p>
          <p>Pacientes finalizados ou adicionados à fila aparecem automaticamente aqui.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredPatients.map((pat) => {
            const weightGuard = evaluatePediatricWeightStatus(pat);
            return (
              <div
                key={pat.id}
                className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-card)] p-3 flex flex-wrap items-center justify-between gap-2.5"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--ink-primary)] truncate">
                      {pat.name}
                    </span>
                    {pat.cpfNormalized && <Badge tone="neutral">CPF validado</Badge>}
                    {pat.cnsNormalized && <Badge tone="neutral">CNS validado</Badge>}
                    {pat.allergies.length > 0 && (
                      <Badge tone="danger">{pat.allergies.length} alergia(s)</Badge>
                    )}
                    {weightGuard.isPediatric && weightGuard.requiresConfirmation && (
                      <Badge tone="warning">Peso pediátrico desatualizado</Badge>
                    )}
                  </div>
                  <p className="text-xs text-[var(--ink-muted)] clinical-tabular-nums">
                    {pat.ageText || "Idade não informada"}
                    {pat.weightKg > 0 ? ` • ${pat.weightKg.toLocaleString("pt-BR")} kg` : ""}
                    {pat.allergies.length > 0 ? ` • Alergias: ${pat.allergies.join(", ")}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectPatientTimeline(pat)}
                    className="btn-tactile-secondary min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Icon name="history" size={15} />
                    <span>Histórico</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartEncounter(pat)}
                    className="btn-tactile-secondary border-[var(--clinical)] text-[var(--ink-clinical)] min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Icon name="add" size={15} />
                    <span>Nova Consulta</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
