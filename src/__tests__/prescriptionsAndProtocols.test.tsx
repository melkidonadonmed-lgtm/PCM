import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PrescriptionsAndProtocolsView } from "../components/PrescriptionsAndProtocolsView";
import { ProtocolDetailDrawer } from "../components/protocols/ProtocolDetailDrawer";
import { CLINICAL_PROTOCOLS, PEDIATRIC_MEDICATIONS } from "../data/pediatricMeds";
import { UNIFIED_CLINICAL_PROTOCOLS } from "../data/protocols";
import { parseTabFromHash } from "../hooks/useNavigationSync";
import type { Patient } from "../types";
import {
  buildProtocolPrescriptionItem,
  buildSelectedProtocolItems,
  getDefaultSelectedMedicationIds,
  resolveProtocolMedicationPreview,
} from "../utils/protocolPrescriptionBuilder";

const adultNoWeightPatient: Patient = {
  id: "pat-0kg",
  name: "Paciente Adulto Sem Peso",
  weightKg: 0,
  gender: "female",
  allergies: [],
};

const pediatric15kgPatient: Patient = {
  id: "pat-15kg",
  name: "Paciente Pediátrico 15 kg",
  weightKg: 15,
  gender: "male",
  allergies: [],
};

describe("Prescrições e Protocolos Unificados (A–Z, Drawer Clínico e Diretrizes 2024–2026)", () => {
  it("consolida exatamente 12 patologias únicas em ordem alfabética rigorosa pt-BR e sem duplicidades", () => {
    expect(UNIFIED_CLINICAL_PROTOCOLS).toHaveLength(12);

    const ids = UNIFIED_CLINICAL_PROTOCOLS.map((p) => p.id);
    expect(new Set(ids).size).toBe(12);

    const names = UNIFIED_CLINICAL_PROTOCOLS.map((p) => p.name);
    for (let i = 1; i < names.length; i++) {
      expect(
        names[i - 1].localeCompare(names[i], "pt-BR", { sensitivity: "base" }),
      ).toBeLessThanOrEqual(0);
    }

    const gecaEntries = UNIFIED_CLINICAL_PROTOCOLS.filter((p) => p.id === "geca");
    const ituEntries = UNIFIED_CLINICAL_PROTOCOLS.filter((p) => p.id === "itu-cistite");
    expect(gecaEntries).toHaveLength(1);
    expect(ituEntries).toHaveLength(1);
  });

  it("valida referências pediátricas, 6 tópicos obrigatórios, ausência de emojis e zero separador de milhar em mg", () => {
    const validPedIds = new Set(PEDIATRIC_MEDICATIONS.map((m) => m.id));
    const expectedTopicOrder = [
      "fisiopatologia",
      "quadro_clinico",
      "exames",
      "conduta",
      "sinais_alarme",
      "referencias",
    ];
    const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    const thousandsMgRegex = /\d\.\d{3}\s*mg/i;

    for (const protocol of UNIFIED_CLINICAL_PROTOCOLS) {
      expect(protocol.topics.map((t) => t.id)).toEqual(expectedTopicOrder);

      for (const med of protocol.medications) {
        if (med.pediatricMedId) {
          expect(validPedIds.has(med.pediatricMedId), `${protocol.id}:${med.id}`).toBe(true);
        }
        const medStrings = [
          med.name,
          med.presentation,
          med.posology,
          med.frequencyText,
          med.instructions || "",
        ].join(" ");
        expect(medStrings).not.toMatch(thousandsMgRegex);
        expect(medStrings).not.toMatch(emojiRegex);
      }

      const protocolText = [
        protocol.name,
        protocol.firstLineSummary,
        protocol.clinicalWarning || "",
        protocol.reference,
        ...protocol.topics.flatMap((t) => [
          t.title,
          t.summary || "",
          ...t.bullets,
          t.callout?.text || "",
        ]),
      ].join(" ");

      expect(protocolText).not.toMatch(thousandsMgRegex);
      expect(protocolText).not.toMatch(emojiRegex);
    }
  });

  it('respeita "Sem peso, sem dose", tetos pediátricos e seleção padrão segura em alternativas mútuas', () => {
    const amigdalite = UNIFIED_CLINICAL_PROTOCOLS.find((p) => p.id === "amigdalite-bacteriana")!;
    const hasProtocol = UNIFIED_CLINICAL_PROTOCOLS.find((p) => p.id === "has")!;
    const ituProtocol = UNIFIED_CLINICAL_PROTOCOLS.find((p) => p.id === "itu-cistite")!;
    const candidiase = UNIFIED_CLINICAL_PROTOCOLS.find((p) => p.id === "candidiase-vulvovaginal")!;

    // 1. Sem peso: nunca seleciona opções pediátricas nem fabrica dose numérica
    const defaultsNoWeight = getDefaultSelectedMedicationIds(amigdalite, 0);
    expect(defaultsNoWeight).toEqual(["amox-adulto", "dipirona-adulto"]);

    const amoxPedOption = amigdalite.medications.find((m) => m.id === "amox-ped")!;
    const previewNoWeight = resolveProtocolMedicationPreview(amoxPedOption, 0);
    expect(previewNoWeight.hasCalculatedDose).toBe(false);
    expect(previewNoWeight.requiresWeight).toBe(true);

    const itemNoWeight = buildProtocolPrescriptionItem(amoxPedOption, amigdalite, 0, () => "id-0");
    expect(itemNoWeight.doseCalculatedText).toBe("Calcular por peso");
    expect(itemNoWeight.calculatedFromWeight).toBeUndefined();

    // 2. Com 15 kg: alterna automaticamente para itens pediátricos e calcula dose real
    const defaults15kg = getDefaultSelectedMedicationIds(amigdalite, 15);
    expect(defaults15kg).toEqual(["amox-ped", "dipirona-ped"]);

    const items15kg = buildSelectedProtocolItems(amigdalite, defaults15kg, 15, (i) => `ped-${i}`);
    expect(items15kg).toHaveLength(2);
    expect(items15kg[0].calculatedFromWeight).toBe(15);
    expect(items15kg[0].doseCalculatedText).toBe("5 mL (250,1 mg)");
    expect(items15kg[0].isSpecialControl).toBeUndefined();

    // 3. Teto de segurança (80 kg): máximo 1000 mg sem separador de milhar
    const itemCap80kg = buildProtocolPrescriptionItem(amoxPedOption, amigdalite, 80, () => "id-80");
    expect(itemCap80kg.doseCalculatedText).toBe("20 mL (1000 mg)");
    expect(itemCap80kg.instructions).not.toContain("1.000");

    // 4. Alternativas mútuas: HAS, ITU e Candidíase marcam apenas 1 opção de 1ª linha
    expect(getDefaultSelectedMedicationIds(hasProtocol, 0)).toEqual(["losartana-50"]);
    expect(getDefaultSelectedMedicationIds(ituProtocol, 0)).toEqual(["nitrofurantoina-100"]);
    expect(getDefaultSelectedMedicationIds(candidiase, 0)).toEqual(["miconazol-creme"]);
    expect(candidiase.clinicalWarning).toContain("CONTRAINDICADO na gestação");
  });

  it("reflete diretrizes atualizadas (HAS 2025, Dengue 6ª ed. 2024, GINA 2024/2025, SBD, Phoenix 2024)", () => {
    const has = UNIFIED_CLINICAL_PROTOCOLS.find((p) => p.id === "has")!;
    const dengue = UNIFIED_CLINICAL_PROTOCOLS.find((p) => p.id === "dengue-grupo-a")!;
    const asma = UNIFIED_CLINICAL_PROTOCOLS.find((p) => p.id === "asma-crise")!;
    const dm2 = UNIFIED_CLINICAL_PROTOCOLS.find((p) => p.id === "dm2")!;
    const choqueSeptico = CLINICAL_PROTOCOLS.find((p) => p.id === "choque-septico")!;

    expect(has.reference).toContain("2025");
    expect(has.firstLineSummary).toContain("< 130/80 mmHg");
    expect(dengue.reference).toContain("6ª ed., 2024");
    expect(asma.reference).toContain("GINA");
    expect(asma.clinicalWarning).toContain("Track 1");
    expect(dm2.reference).toContain("SBD 2024/2025");
    expect(choqueSeptico.condition).toContain("Phoenix 2024");
  });

  it("renderiza PrescriptionsAndProtocolsView sem catálogo SUS/RENAME duplicado e Drawer com 6 tópicos recolhidos por padrão", () => {
    const viewHtml = renderToStaticMarkup(
      <PrescriptionsAndProtocolsView
        patient={pediatric15kgPatient}
        prescriptionCount={3}
        onAddPrescriptionItems={vi.fn()}
        onNavigateToPrescription={vi.fn()}
        onNavigateToScores={vi.fn()}
      />,
    );

    expect(viewHtml).toContain('id="presc-comum-view"');
    expect(viewHtml).toContain("Prescrições e Protocolos");
    expect(viewHtml).toContain("Ver receita (3)");
    expect(viewHtml).toContain('id="protocol-search-input"');
    expect(viewHtml).toContain("Índice alfabético A a Z");
    expect(viewHtml).toContain("Ver protocolo");
    expect(viewHtml).toContain("btn-tactile-clinical");
    expect(viewHtml).toContain("btn-tactile-secondary");
    expect(viewHtml).toContain("p-3.5 sm:p-4");
    expect(viewHtml).toContain("gap-3");
    expect(viewHtml).not.toContain("tactile-card-interactive");
    expect(viewHtml).not.toContain("Medicamentos por classe (SUS/RENAME)");

    const hasProtocol = UNIFIED_CLINICAL_PROTOCOLS.find((p) => p.id === "has")!;
    const drawerHtml = renderToStaticMarkup(
      <ProtocolDetailDrawer
        protocol={hasProtocol}
        patientWeight={adultNoWeightPatient.weightKg}
        selectedMedIds={new Set(["losartana-50"])}
        prescriptionCount={2}
        hasPrev={true}
        hasNext={true}
        justAdded={false}
        onClose={vi.fn()}
        onPrev={vi.fn()}
        onNext={vi.fn()}
        onToggleMed={vi.fn()}
        onApplyProtocol={vi.fn()}
        onNavigateToPrescription={vi.fn()}
      />,
    );

    expect(drawerHtml).toContain('role="dialog"');
    expect(drawerHtml).not.toContain("backdrop-blur-");
    expect(drawerHtml).toContain("Fisiopatologia e Etiologia");
    expect(drawerHtml).toContain("Sinais e Sintomas Clínicos");
    expect(drawerHtml).toContain("Diagnóstico e Exames Complementares");
    expect(drawerHtml).toContain("Conduta Terapêutica");
    expect(drawerHtml).toContain("Sinais de Alarme e Critérios de Internação");
    expect(drawerHtml).toContain("Referências e Diretrizes Atualizadas");

    // Todos os 6 tópicos iniciam recolhidos (aria-expanded="false")
    const collapsedTopics =
      drawerHtml.match(/aria-controls="protocol-topic-panel-has-[^"]+"/g) ?? [];
    expect(collapsedTopics).toHaveLength(6);
    const expandedTrueInTopics =
      drawerHtml.match(
        /aria-expanded="true"[^>]*aria-controls="protocol-topic-panel-has-/g,
      ) ?? [];
    expect(expandedTrueInTopics).toHaveLength(0);

    // Compatibilidade de hash legado
    expect(parseTabFromHash("#protocols")).toBe("presc_comum");
    expect(parseTabFromHash("#presc_comum")).toBe("presc_comum");
  });
});
