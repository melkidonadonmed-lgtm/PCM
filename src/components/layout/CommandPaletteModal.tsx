import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AI_BRAND } from "../../config/aiBrand";
import { PRIMARY_NAV_ITEMS } from "../../config/navigation";
import { useAiAssistantUi } from "../../contexts/AiAssistantUiContext";
import {
  type NavPatientsSubTab,
  useOptionalPatientsWorkspace,
} from "../../contexts/PatientsWorkspaceContext";
import type { HospitalBedPatientRecord } from "../../core/domain/clinicalEntities";
import { UNIFIED_MEDICATIONS, type UnifiedMedication } from "../../data/medicationDatabase";
import { CLINICAL_PROTOCOLS } from "../../data/pediatricMeds";
import { UNIFIED_CLINICAL_PROTOCOLS } from "../../data/protocols";
import { searchScoreboardCatalog } from "../../data/scores/scoreboardManifest";
import { SUS_DOCUMENTS_CATALOG } from "../../data/susDocumentsCatalog";
import { useModalAccessibility } from "../../hooks/useModalAccessibility";
import type { ActiveTab, SusDocumentId } from "../../types";
import { searchUnifiedMedicationsFuzzy } from "../../utils/fuzzySearch";
import { Icon, type IconName } from "../Icon";
import { Badge } from "../ui/Badge";
import { buildCommandPaletteV3Options } from "./commandPaletteV3Options";

/**
 * Paleta de Comandos Global (Ctrl+K / Cmd+K).
 * Estados de UI cobertos: empty (nenhum módulo encontrado), loading (carregando índice),
 * success (item selecionado/resolvido) e error (alerta de busca sem correspondência).
 */
export interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTab: (tab: ActiveTab) => void;
  onSelectPatientsSubTab?: (subTab: NavPatientsSubTab) => void;
  onSelectSusDoc?: (docId: SusDocumentId) => void;
  onSelectScore?: (calculatorId: string) => void;
  onSelectProtocol?: (target: {
    protocolId?: string;
    query?: string;
    subTab?: "patologias" | "urgencia";
  }) => void;
  hospitalBeds?: HospitalBedPatientRecord[];
  onSelectHospitalBed?: (bedId: string) => void;
  onUsarMedicamento: (med: UnifiedMedication) => void;
  onOpenPatientModal: () => void;
  onOpenDoctorModal: () => void;
}

interface CommandOption {
  id: string;
  group:
    | "Navegação Rápida"
    | "Pacientes & Fila do Dia"
    | "Clínicas & Cofre E2EE"
    | "Leitos Hospitalares (MOD-03)"
    | "Prescrições e Protocolos"
    | "Urgência & Volêmia"
    | "Escores Clínicos (Scoreboard)"
    | "Formulários SUS"
    | "Medicamentos (RENAME/SUS)";
  title: string;
  subtitle: string;
  badge?: string;
  shortcut?: string;
  icon: IconName;
  action: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  onSelectTab,
  onSelectPatientsSubTab,
  onSelectSusDoc,
  onSelectScore,
  onSelectProtocol,
  hospitalBeds = [],
  onSelectHospitalBed,
  onUsarMedicamento,
  onOpenPatientModal,
  onOpenDoctorModal,
}) => {
  const { openAi } = useAiAssistantUi();
  const patientsWs = useOptionalPatientsWorkspace();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useModalAccessibility(isOpen, onClose, dialogRef, inputRef);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setSelectedIndex(0);
    }
  }, [isOpen]);

  const allOptions = useMemo<CommandOption[]>(() => {
    const navSubtitles: Partial<Record<ActiveTab, string>> = {
      prescription: "Construtor de prescrição simples, antimicrobianos e controle especial",
      presc_comum: "Prescrições rápidas por patologia, diretrizes resumidas e urgência por peso",
      documents: "Atestados CFM, encaminhamentos, exames e guias oficiais do SUS",
      editor: "Processador de texto livre em folha A4 com 1 ou 2 vias",
      pediatric_calc: "Calculadora pediátrica por peso (mg/kg → mL e gotas)",
      scores:
        "Catálogo de 114 escores clínicos, Radar Fisiológico SVG, BIC, EPARADA e Rastreio INCA",
      hospital:
        "Admissão manual e multimodal via IA, evolução 24h, curva de exames, Conduta x Evolução e Agente Science",
      patients: "Fila de Pacientes do Dia, cadastro unificado e histórico longitudinal",
      certificate: "Atestado Médico CFM",
      referral: "Encaminhamento Médico Especializado",
      exams: "Pedidos de Exames (SADT / Laboratório e Imagem)",
      sus: "Guias Oficiais do SUS",
    };

    const documentSubOptions: CommandOption[] = [
      {
        id: "nav-certificate",
        group: "Navegação Rápida",
        title: "Atestado Médico (Res. CFM 2.381/2024)",
        subtitle: "Abrir diretamente o formulário de Atestado Médico com sigilo de CID-10",
        badge: "CFM",
        icon: "atestado",
        action: () => {
          onSelectTab("certificate");
          onClose();
        },
      },
      {
        id: "nav-referral",
        group: "Navegação Rápida",
        title: "Encaminhamento Médico Especializado",
        subtitle: "Abrir diretamente a guia de Encaminhamento e Regulação Clínica",
        badge: "Regulação",
        icon: "encaminhamento",
        action: () => {
          onSelectTab("referral");
          onClose();
        },
      },
      {
        id: "nav-exams",
        group: "Navegação Rápida",
        title: "Pedidos de Exames (SADT / Laboratório e Imagem)",
        subtitle: "Abrir diretamente a solicitação de exames complementares e kits laboratoriais",
        badge: "SADT",
        icon: "exame",
        action: () => {
          onSelectTab("exams");
          onClose();
        },
      },
      {
        id: "nav-sus",
        group: "Navegação Rápida",
        title: "Guias Oficiais do SUS (APAC, LME, SISREG, GAL, SISCAN)",
        subtitle: "Abrir aba de guias e impressos oficiais do SUS em Documentos",
        badge: "SUS",
        icon: "description",
        action: () => {
          onSelectTab("sus");
          onClose();
        },
      },
    ];

    const navOptions: CommandOption[] = PRIMARY_NAV_ITEMS.flatMap((item) => {
      const option: CommandOption = {
        id: `nav-${item.id.replaceAll("_", "-")}`,
        group: "Navegação Rápida",
        title: item.label,
        subtitle: navSubtitles[item.id] ?? item.fullLabel,
        shortcut: item.shortcut,
        icon: item.iconName,
        action: () => {
          onSelectTab(item.id);
          onClose();
        },
      };
      return item.id === "documents" ? [option, ...documentSubOptions] : [option];
    });

    navOptions.push(
      {
        id: "nav-patient",
        group: "Navegação Rápida",
        title: "Identificar Paciente & Peso (kg)",
        subtitle: "Cadastrar nome, CPF/CNS, peso e alergias do paciente",
        icon: "person_add",
        action: () => {
          onClose();
          onOpenPatientModal();
        },
      },
      {
        id: "nav-doctor",
        group: "Navegação Rápida",
        title: "Configurar Médico Emitente (CRM / RQE / CNES)",
        subtitle: "Editar identificação profissional e posto de atendimento",
        icon: "badge",
        action: () => {
          onClose();
          onOpenDoctorModal();
        },
      },
      {
        id: "nav-nuwa-ai",
        group: "Navegação Rápida",
        title: AI_BRAND.fullTitle,
        subtitle: "Abrir assistente clínico lateral para prescrições, laudos e revisão",
        shortcut: AI_BRAND.shortcut,
        icon: "auto_awesome",
        action: () => {
          onClose();
          openAi({ focusPanel: true });
        },
      },
    );

    const susOptions: CommandOption[] = SUS_DOCUMENTS_CATALOG.map((doc) => ({
      id: `sus-${doc.id}`,
      group: "Formulários SUS",
      title: doc.shortTitle,
      subtitle: `${doc.system} • ${doc.description}`,
      badge: doc.badge,
      icon: "description",
      action: () => {
        if (onSelectSusDoc) {
          onSelectSusDoc(doc.id);
        } else {
          onSelectTab("sus");
        }
        onClose();
      },
    }));

    const bedOptions: CommandOption[] = hospitalBeds.map((bed) => ({
      id: `bed-${bed.id}`,
      group: "Leitos Hospitalares (MOD-03)",
      title: `Leito ${bed.wardAndBed} — ${bed.patientNameOrInitials || "Paciente Internado"}`,
      subtitle: `${bed.diagnosticHypotheses?.[0]?.diseaseAndDate || "Enfermaria Clínica"} • DIH: ${bed.dihDateBr || "—"}`,
      badge: "MOD-03",
      icon: "local_hospital",
      action: () => {
        if (onSelectHospitalBed) {
          onSelectHospitalBed(bed.id);
        } else {
          onSelectTab("hospital");
        }
        onClose();
      },
    }));

    const unifiedProtocolOptions: CommandOption[] = UNIFIED_CLINICAL_PROTOCOLS.map((prot) => ({
      id: `prot-path-${prot.id}`,
      group: "Prescrições e Protocolos",
      title: prot.name,
      subtitle: `${prot.category}${prot.cid10 ? ` (${prot.cid10})` : ""} • ${prot.firstLineSummary}`,
      badge: prot.cid10 || prot.category,
      icon: "clinical_notes",
      action: () => {
        if (onSelectProtocol) {
          onSelectProtocol({ protocolId: prot.id, subTab: "patologias" });
        } else {
          onSelectTab("presc_comum");
        }
        onClose();
      },
    }));

    const emergencyProtocolOptions: CommandOption[] = CLINICAL_PROTOCOLS.map((em) => ({
      id: `prot-em-${em.id}`,
      group: "Urgência & Volêmia",
      title: `Urgência: ${em.title}`,
      subtitle: `${em.ruleFormula} • ${em.routeDilution}`,
      badge: "Urgência",
      icon: "emergency",
      action: () => {
        if (onSelectProtocol) {
          onSelectProtocol({ subTab: "urgencia" });
        } else {
          onSelectTab("presc_comum");
        }
        onClose();
      },
    }));

    const v3Options = buildCommandPaletteV3Options({
      patientsWs,
      onSelectTab,
      onSelectPatientsSubTab,
      onClose,
    });

    return [
      ...navOptions,
      ...v3Options,
      ...bedOptions,
      ...unifiedProtocolOptions,
      ...emergencyProtocolOptions,
      ...susOptions,
    ];
  }, [
    hospitalBeds,
    onClose,
    onOpenDoctorModal,
    onOpenPatientModal,
    onSelectHospitalBed,
    onSelectPatientsSubTab,
    onSelectProtocol,
    onSelectSusDoc,
    onSelectTab,
    openAi,
    patientsWs,
  ]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return allOptions.slice(0, 15);
    }
    const matchedNonMeds = allOptions.filter(
      (opt) =>
        opt.title.toLowerCase().includes(q) ||
        opt.subtitle.toLowerCase().includes(q) ||
        opt.group.toLowerCase().includes(q) ||
        (opt.badge && opt.badge.toLowerCase().includes(q)),
    );
    const matchedScores: CommandOption[] = searchScoreboardCatalog(query, "ALL")
      .slice(0, 8)
      .map((scoreItem) => ({
        id: `score-${scoreItem.id}`,
        group: "Escores Clínicos (Scoreboard)",
        title: `${scoreItem.acronym} — ${scoreItem.name}`,
        subtitle: scoreItem.summary,
        badge: scoreItem.hasInfusionProtocol ? "Escore + BIC" : "Escore CDSS",
        icon: "monitor_heart",
        action: () => {
          if (onSelectScore) {
            onSelectScore(scoreItem.id);
          } else {
            onSelectTab("scores");
          }
          onClose();
        },
      }));
    const matchedMeds: CommandOption[] = searchUnifiedMedicationsFuzzy(
      UNIFIED_MEDICATIONS,
      query,
      "all",
    )
      .slice(0, 10)
      .map((med) => ({
        id: `med-${med.id}`,
        group: "Medicamentos (RENAME/SUS)",
        title: med.name,
        subtitle: `${med.defaultPosology} (${med.defaultQuantity})`,
        badge: med.route,
        icon: "pill",
        action: () => {
          onUsarMedicamento(med);
          onClose();
        },
      }));
    return [...matchedNonMeds, ...matchedScores, ...matchedMeds].slice(0, 20);
  }, [allOptions, onClose, onSelectScore, onSelectTab, onUsarMedicamento, query]);

  useEffect(() => {
    void query;
    setSelectedIndex(0);
  }, [query]);

  if (!isOpen) return null;

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) =>
        filteredOptions.length > 0 ? (prev + 1) % filteredOptions.length : 0,
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) =>
        filteredOptions.length > 0
          ? (prev - 1 + filteredOptions.length) % filteredOptions.length
          : 0,
      );
    } else if (e.key === "Enter" && filteredOptions[selectedIndex]) {
      e.preventDefault();
      filteredOptions[selectedIndex].action();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Busca Rápida e Navegação Global"
      data-state="idle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
      className="fixed inset-0 z-[1200] flex items-start justify-center pt-12 sm:pt-20 px-3 sm:px-4 bg-[var(--modal-scrim-bg)] animate-backdrop-fade no-print"
    >
      <div
        ref={dialogRef}
        className="w-full max-w-2xl tactile-modal modal-content modal-surface-spring overflow-hidden"
      >
        {/* Barra de Pesquisa */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--hairline)] bg-transparent focus-within:ring-2 focus-within:ring-inset focus-within:ring-[var(--accent-focus)]">
          <Icon name="search" size={20} className="text-[var(--ink-clinical)] shrink-0" />
          <input
            ref={inputRef}
            id="global-command-palette-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Ex.: APAC, Amoxicilina, Kit Dengue, Calculadora Pediátrica..."
            aria-label="Pesquisar módulo, guia SUS, kit de plantão ou medicamento"
            className="w-full bg-transparent text-sm sm:text-base font-medium text-[var(--text-main)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Limpar busca"
              className="btn-tactile-icon touch-target"
            >
              <Icon name="close" size={16} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar busca rápida"
            className="btn-tactile-secondary touch-target min-w-[44px] min-h-[44px] px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center justify-center"
          >
            ESC
          </button>
        </div>

        {/* Lista de Resultados */}
        <div
          role="listbox"
          aria-label="Resultados da busca rápida"
          className="max-h-[62vh] overflow-y-auto custom-scrollbar p-2 space-y-1 bg-transparent"
        >
          {filteredOptions.length === 0 ? (
            <div className="p-8 text-center text-xs sm:text-sm text-[var(--text-muted)]">
              Nenhum módulo, kit ou medicamento encontrado para{" "}
              <strong className="text-[var(--text-main)]">"{query}"</strong>.
            </div>
          ) : (
            filteredOptions.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={item.action}
                  className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer border ${
                    isSelected
                      ? "bg-[var(--surface-card-lit)] border-[var(--accent-primary-border)] ring-1 ring-[var(--accent-focus)]/20 text-[var(--ink-primary)]"
                      : "bg-transparent hover:bg-[var(--surface-hover)] border-transparent text-[var(--ink-secondary)]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                        isSelected
                          ? "bg-[var(--primary)] text-white border-transparent"
                          : "bg-[var(--surface-chip-muted)] text-[var(--ink-clinical)] border-[var(--hairline)]"
                      }`}
                    >
                      <Icon name={item.icon} size={18} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs sm:text-sm font-bold text-[var(--text-main)] truncate">
                          {item.title}
                        </span>
                        <span className="text-[11px] font-semibold text-[var(--text-muted)] hidden sm:inline">
                          • {item.group}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-muted)] truncate">{item.subtitle}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.badge && <Badge tone="info">{item.badge}</Badge>}
                    {item.shortcut && (
                      <Badge tone="neutral" tabular>
                        {item.shortcut}
                      </Badge>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Rodapé de Dicas de Teclado */}
        <div className="px-4 py-2.5 border-t border-[var(--hairline)] bg-[var(--surface-modal-subbar)] flex items-center justify-between text-xs text-[var(--text-muted)]">
          <div className="flex items-center gap-3">
            <span>
              <strong className="text-[var(--text-main)]">↑↓</strong> navegar
            </span>
            <span>
              <strong className="text-[var(--text-main)]">Enter</strong> abrir
            </span>
            <span>
              <strong className="text-[var(--text-main)]">Esc</strong> fechar
            </span>
          </div>
          <span className="hidden sm:inline clinical-tabular-nums">Atalhos: Alt+1..8 • Ctrl+K</span>
        </div>
      </div>
    </div>
  );
};
