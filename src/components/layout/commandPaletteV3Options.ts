import type {
  NavPatientsSubTab,
  PatientsWorkspaceContextValue,
} from "../../contexts/PatientsWorkspaceContext";
import type { ActiveTab } from "../../types";
import type { IconName } from "../Icon";

export interface PaletteV3Option {
  id: string;
  group: "Navegação Rápida" | "Pacientes & Fila do Dia" | "Clínicas & Cofre E2EE";
  title: string;
  subtitle: string;
  badge?: string;
  shortcut?: string;
  icon: IconName;
  action: () => void;
}

export function buildCommandPaletteV3Options(params: {
  patientsWs: PatientsWorkspaceContextValue | null;
  onSelectTab: (tab: ActiveTab) => void;
  onSelectPatientsSubTab?: (subTab: NavPatientsSubTab) => void;
  onClose: () => void;
}): PaletteV3Option[] {
  const { patientsWs, onSelectTab, onSelectPatientsSubTab, onClose } = params;
  if (!patientsWs) return [];

  const options: PaletteV3Option[] = [
    {
      id: "nav-patients-directory",
      group: "Navegação Rápida",
      title: "Diretório & Histórico Longitudinal de Pacientes",
      subtitle: "Buscar paciente por nome, CPF ou CNS e abrir linha do tempo de atendimentos",
      badge: "v3",
      icon: "history",
      action: () => {
        onSelectPatientsSubTab?.("directory");
        onSelectTab("patients");
        onClose();
      },
    },
    {
      id: "v3-vault-open",
      group: "Clínicas & Cofre E2EE",
      title: "Cofre E2EE Zero-Knowledge: Desbloquear / Sincronizar",
      subtitle: "Configurar senha-mestra, alternar sync automático ON/OFF ou sincronizar agora",
      badge: "E2EE",
      icon: "shield",
      action: () => {
        onClose();
        patientsWs.setVaultModalOpen(true);
      },
    },
    {
      id: "v3-finalize-active",
      group: "Pacientes & Fila do Dia",
      title: "Finalizar e Salvar Consulta Atual no Histórico",
      subtitle: "Arquivar prescrição, exames, documentos e liberar tela para o próximo paciente",
      badge: "Histórico",
      icon: "check_circle",
      action: () => {
        onClose();
        void patientsWs.finalizeActiveEncounter();
      },
    },
  ];

  for (const enc of patientsWs.todayEncounters.filter(
    (e) => e.status !== "finalized" && e.status !== "voided",
  )) {
    options.push({
      id: `queue-enc-${enc.id}`,
      group: "Pacientes & Fila do Dia",
      title: `Fila de Hoje: ${enc.patient.name}`,
      subtitle: `${enc.arrivalTimeBr ? `Chegada ${enc.arrivalTimeBr}` : "Fila ativa"}${enc.chiefComplaintShort ? ` • ${enc.chiefComplaintShort}` : ""}`,
      badge: enc.id === patientsWs.activeEncounterId ? "Em tela" : "Fila",
      icon: "groups",
      action: () => {
        onClose();
        void patientsWs.switchToEncounter(enc.id).then(() => onSelectTab("prescription"));
      },
    });
  }

  for (const pat of patientsWs.clinicPatients.slice(0, 30)) {
    options.push({
      id: `pat-dir-${pat.id}`,
      group: "Pacientes & Fila do Dia",
      title: `Paciente: ${pat.name}`,
      subtitle: `${pat.ageText || "Cadastro local"}${pat.weightKg > 0 ? ` • ${pat.weightKg.toLocaleString("pt-BR")} kg` : ""}`,
      badge: "Nova Consulta",
      icon: "person",
      action: () => {
        onClose();
        void patientsWs.startEncounterForPatient(pat).then(() => onSelectTab("prescription"));
      },
    });
  }

  for (const ctx of patientsWs.workContexts) {
    if (ctx.id === patientsWs.activeContext?.id) continue;
    options.push({
      id: `clinic-switch-${ctx.id}`,
      group: "Clínicas & Cofre E2EE",
      title: `Trocar Clínica → ${ctx.clinicName || ctx.name}`,
      subtitle: `${ctx.name}${ctx.cnes ? ` • CNES ${ctx.cnes}` : ""}`,
      badge: "Clínica",
      icon: "domain",
      action: () => {
        onClose();
        void patientsWs.switchClinicSafely(ctx.id);
      },
    });
  }

  return options;
}
