import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  PrescriptionsAndProtocolsView,
  resolveProtocolNavigationTransition,
} from "../components/PrescriptionsAndProtocolsView";
import { UrgencyProtocolsPanel } from "../components/protocols/UrgencyProtocolsPanel";
import { CLINICAL_PROTOCOLS, PEDIATRIC_MEDICATIONS } from "../data/pediatricMeds";
import { UNIFIED_CLINICAL_PROTOCOLS } from "../data/protocols";
import type { DoctorProfile, Patient } from "../types";
import { formatarReceitaWhatsAppTexto } from "../utils/compartilhamentoTexto";
import { buildDosePrescriptionText } from "../utils/doseCalculator";
import {
  buildProtocolPrescriptionItem,
  type ProtocolNavigationLocalState,
  resolveProtocolMedicationPreview,
} from "../utils/protocolPrescriptionBuilder";

const sampleDoctor: DoctorProfile = {
  name: "Dra. Ana Paula",
  crm: "123456",
  crmState: "SP",
  specialty: "Clínica Médica",
  cityState: "São Paulo - SP",
  phone: "(11) 3333-4444",
  email: "ana@clinica.example",
};

const pediatricPatient: Patient = {
  id: "pat-15",
  name: "Lucas Silva",
  weightKg: 15,
  gender: "male",
  allergies: [],
};

describe("Hidratação Dengue Grupo A (MS 6ª ed., 2024) — Cards Separados Adulto e Pediatria", () => {
  const dengueAdulto = CLINICAL_PROTOCOLS.find((p) => p.id === "dengue-grupo-a");
  const denguePediatria = CLINICAL_PROTOCOLS.find((p) => p.id === "dengue-grupo-a-pediatria");

  it("calcula exatamente 60 mL/kg/dia para Dengue Grupo A Adulto (≥ 13 anos)", () => {
    if (!dengueAdulto) throw new Error("Protocolo dengue-grupo-a ausente");
    expect(dengueAdulto.ruleFormula).toContain("60 mL/kg/dia");

    const calc70 = dengueAdulto.calculateVolume(70);
    expect(calc70.volumeText).toBe("4.200 mL/dia");
    expect(calc70.detail).toContain("SRO: 1.400 mL");
    expect(calc70.detail).toContain("Líquidos caseiros: 2.800 mL");

    const calc50 = dengueAdulto.calculateVolume(50);
    expect(calc50.volumeText).toBe("3.000 mL/dia");
    expect(calc50.detail).toContain("SRO: 1.000 mL");
    expect(calc50.detail).toContain("Líquidos caseiros: 2.000 mL");
  });

  it("calcula 130 / 100 / 80 mL/kg/dia por faixa de peso em Dengue Grupo A Pediatria (< 13 anos)", () => {
    if (!denguePediatria) throw new Error("Protocolo dengue-grupo-a-pediatria ausente");
    expect(denguePediatria.ruleFormula).toContain("130");
    expect(denguePediatria.ruleFormula).toContain("100");
    expect(denguePediatria.ruleFormula).toContain("80 mL/kg/dia");

    // ≤ 10 kg -> 130 mL/kg/dia
    const calc10 = denguePediatria.calculateVolume(10);
    expect(calc10.volumeText).toBe("1.300 mL/dia");
    expect(calc10.detail).toContain("130 mL/kg/dia");

    // > 10 a 20 kg -> 100 mL/kg/dia
    const calc15 = denguePediatria.calculateVolume(15);
    expect(calc15.volumeText).toBe("1.500 mL/dia");
    expect(calc15.detail).toContain("100 mL/kg/dia");

    const calc20 = denguePediatria.calculateVolume(20);
    expect(calc20.volumeText).toBe("2.000 mL/dia");
    expect(calc20.detail).toContain("100 mL/kg/dia");

    // > 20 kg (< 13 anos) -> 80 mL/kg/dia
    const calc25 = denguePediatria.calculateVolume(25);
    expect(calc25.volumeText).toBe("2.000 mL/dia");
    expect(calc25.detail).toContain("80 mL/kg/dia");

    const calc30 = denguePediatria.calculateVolume(30);
    expect(calc30.volumeText).toBe("2.400 mL/dia");
    expect(calc30.detail).toContain("80 mL/kg/dia");
  });

  it("renderiza ambos os cards separados (Adulto e Pediatria) em UrgencyProtocolsPanel sem contradição", () => {
    const html70 = renderToStaticMarkup(<UrgencyProtocolsPanel patientWeight={70} />);
    expect(html70).toContain("Dengue Grupo A — Adulto");
    expect(html70).toContain("Dengue Grupo A — Pediatria");
    expect(html70).toContain("4.200 mL/dia");
  });
});

describe("Paridade Clínica entre Prévia, Receita e WhatsApp nos Protocolos com Peso", () => {
  it("na rinite alérgica com peso informado, mantém 14 dias e frequência do protocolo em prévia, receita e WhatsApp", () => {
    const rinite = UNIFIED_CLINICAL_PROTOCOLS.find((p) => p.id === "rinite-alergica");
    if (!rinite) throw new Error("Protocolo rinite-alergica ausente");
    const desloratadina = rinite.medications.find((m) => m.id === "desloratadina-xarope-rinite");
    if (!desloratadina) throw new Error("Item desloratadina-xarope-rinite ausente");

    const preview = resolveProtocolMedicationPreview(desloratadina, 15);
    const item = buildProtocolPrescriptionItem(desloratadina, rinite, 15, () => "rinite-1");
    const whatsappText = formatarReceitaWhatsAppTexto({
      items: [item],
      doctor: sampleDoctor,
      patient: pediatricPatient,
      regimesComItens: ["simples"],
      porRegime: { simples: [item], antimicrobiano: [], controle_especial: [] },
    });

    expect(item.durationDays).toBe(14);
    expect(item.frequencyText).toBe("1x ao dia à noite");
    expect(preview.resolvedPosology).toBe(item.instructions);
    expect(item.instructions).toContain("1x ao dia à noite por 14 dias.");
    expect(item.instructions).not.toContain("7 dias");
    expect(whatsappText).toContain("1x ao dia à noite por 14 dias.");
    expect(whatsappText).not.toContain("7 dias");
  });

  it("concilia frequência e duração sem duplicar cláusulas 'por X dias' em todos os 57 protocolos", () => {
    const duplicatedDurationRegex = /por\s+\d+(?:\s+a\s+\d+)?\s+dias?\s+por\s+\d+\s+dias?/i;

    for (const protocol of UNIFIED_CLINICAL_PROTOCOLS) {
      for (const med of protocol.medications) {
        if (!med.pediatricMedId) continue;
        const pedMed = PEDIATRIC_MEDICATIONS.find((p) => p.id === med.pediatricMedId);
        if (!pedMed) throw new Error(`pediatricMedId ausente: ${med.pediatricMedId}`);
        const preview = resolveProtocolMedicationPreview(med, 15);
        const item = buildProtocolPrescriptionItem(med, protocol, 15, () => `id-${med.id}`);

        expect(preview.resolvedPosology, `${protocol.id}:${med.id}`).toBe(item.instructions);
        expect(item.frequencyText, `${protocol.id}:${med.id}`).toBe(
          med.frequencyText.trim() || pedMed.frequency,
        );
        expect(item.durationDays, `${protocol.id}:${med.id}`).toBe(
          med.durationDays ?? pedMed.defaultDays,
        );
        expect(item.instructions, `${protocol.id}:${med.id}`).not.toMatch(duplicatedDurationRegex);
      }
    }

    // Casos adversariais de formatação direta (singular 1 dia, duração já presente, duração 0)
    expect(
      buildDosePrescriptionText({
        dosePhrase: "Administrar 5 mL (250 mg)",
        route: "Oral",
        frequencyText: "1x ao dia",
        durationDays: 1,
      }),
    ).toBe("Administrar 5 mL (250 mg) por via oral, 1x ao dia por 1 dia.");

    expect(
      buildDosePrescriptionText({
        dosePhrase: "Administrar 5 mL (250 mg)",
        route: "Oral",
        frequencyText: "de 8 em 8 horas por 10 dias.",
        durationDays: 10,
      }),
    ).toBe("Administrar 5 mL (250 mg) por via oral, de 8 em 8 horas por 10 dias.");

    expect(
      buildDosePrescriptionText({
        dosePhrase: "Administrar 5 mL (250 mg)",
        route: "Oral",
        frequencyText: "dose única",
        durationDays: 1,
      }),
    ).toBe("Administrar 5 mL (250 mg) por via oral, dose única.");
  });
});

describe("Navegação Incremental da Paleta de Comandos (Reabertura de Drawer e Subaba)", () => {
  it("reabre o mesmo protocolo após fechamento do Drawer e reaplica a mesma subaba de urgência", () => {
    let state: ProtocolNavigationLocalState = {
      subTab: "patologias",
      activeDrawerProtocolId: null,
      searchQuery: "",
      selectedCategory: "Todas",
      selectedLetter: "Todas",
    };

    // 1. Primeira seleção do protocolo "has"
    const req1 = { requestId: 1, protocolId: "has", query: null, subTab: "patologias" as const };
    const next1 = resolveProtocolNavigationTransition(state, req1, 0);
    if (!next1) throw new Error("Transição req1 não aplicada");
    expect(next1.activeDrawerProtocolId).toBe("has");
    expect(next1.subTab).toBe("patologias");
    state = next1;

    // Re-executar o mesmo requestId não reaplica (idempotente após consumo)
    expect(resolveProtocolNavigationTransition(state, req1, 1)).toBeNull();

    // 2. Usuário fecha o Drawer localmente e seleciona o MESMO protocolo "has" na paleta
    state = { ...state, activeDrawerProtocolId: null };
    const req2 = { requestId: 2, protocolId: "has", query: null, subTab: "patologias" as const };
    const next2 = resolveProtocolNavigationTransition(state, req2, 1);
    if (!next2) throw new Error("Transição req2 não aplicada");
    expect(next2.activeDrawerProtocolId).toBe("has");
    state = next2;

    // 3. Usuário seleciona Urgência, alterna localmente para Patologias, e seleciona Urgência de novo
    const req3 = { requestId: 3, protocolId: null, query: null, subTab: "urgencia" as const };
    const next3 = resolveProtocolNavigationTransition(state, req3, 2);
    if (!next3) throw new Error("Transição req3 não aplicada");
    expect(next3.subTab).toBe("urgencia");
    expect(next3.activeDrawerProtocolId).toBeNull();
    state = { ...next3, subTab: "patologias" };

    const req4 = { requestId: 4, protocolId: null, query: null, subTab: "urgencia" as const };
    const next4 = resolveProtocolNavigationTransition(state, req4, 3);
    expect(next4?.subTab).toBe("urgencia");
  });

  it("inicializa PrescriptionsAndProtocolsView respeitando navigationRequest da paleta", () => {
    const drawerHtml = renderToStaticMarkup(
      <PrescriptionsAndProtocolsView
        patient={pediatricPatient}
        navigationRequest={{ requestId: 1, protocolId: "has", query: null, subTab: "patologias" }}
        onAddPrescriptionItems={vi.fn()}
        onNavigateToPrescription={vi.fn()}
      />,
    );
    expect(drawerHtml).toContain("Hipertensão Arterial Sistêmica");

    const urgencyHtml = renderToStaticMarkup(
      <PrescriptionsAndProtocolsView
        patient={pediatricPatient}
        navigationRequest={{ requestId: 2, protocolId: null, query: null, subTab: "urgencia" }}
        onAddPrescriptionItems={vi.fn()}
        onNavigateToPrescription={vi.fn()}
      />,
    );
    expect(urgencyHtml).toContain("Dengue Grupo A — Adulto");
    expect(urgencyHtml).toContain("Dengue Grupo A — Pediatria");
  });
});
