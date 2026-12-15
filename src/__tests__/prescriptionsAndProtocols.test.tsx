import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  formatProtocolApplyBanner,
  PrescriptionsAndProtocolsView,
} from "../components/PrescriptionsAndProtocolsView";
import { ProtocolCompactRow } from "../components/protocols/ProtocolCompactRow";
import { ProtocolDetailDrawer } from "../components/protocols/ProtocolDetailDrawer";
import {
  ProtocolPathologyCard,
  resolveProtocolSanitaryBadge,
} from "../components/protocols/ProtocolPathologyCard";
import { CLINICAL_PROTOCOLS, PEDIATRIC_MEDICATIONS } from "../data/pediatricMeds";
import { UNIFIED_CLINICAL_PROTOCOLS } from "../data/protocols";
import { parseTabFromHash } from "../hooks/useNavigationSync";
import type { Patient } from "../types";
import { classificarReceita } from "../utils/isSpecialControlOrAntibiotic";
import { notificacaoExigida } from "../utils/notificacaoDeReceita";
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
  it("consolida exatamente 57 patologias únicas em ordem alfabética rigorosa pt-BR e sem duplicidades", () => {
    expect(UNIFIED_CLINICAL_PROTOCOLS).toHaveLength(57);

    const ids = UNIFIED_CLINICAL_PROTOCOLS.map((p) => p.id);
    expect(new Set(ids).size).toBe(57);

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

  it("valida expansão HAS 4 drogas, ITU gestante, DM2 SBD, DM1 basal-bolus e DM Gestacional", () => {
    const has = UNIFIED_CLINICAL_PROTOCOLS.find((p) => p.id === "has")!;
    const itu = UNIFIED_CLINICAL_PROTOCOLS.find((p) => p.id === "itu-cistite")!;
    const dm2 = UNIFIED_CLINICAL_PROTOCOLS.find((p) => p.id === "dm2")!;
    const dm1 = UNIFIED_CLINICAL_PROTOCOLS.find((p) => p.id === "dm1");
    const dmg = UNIFIED_CLINICAL_PROTOCOLS.find((p) => p.id === "dm-gestacional");

    // 1. HAS: escalonamento até 4ª droga (HAR) + seleção padrão segura única (nunca IECA + BRA)
    const hasMedIds = has.medications.map((m) => m.id);
    expect(hasMedIds).toEqual(
      expect.arrayContaining([
        "losartana-50",
        "enalapril-10",
        "anlodipino-5",
        "losartana-hctz",
        "olmesartana-anlodipino-20-5",
        "olmesartana-anlodipino-hctz",
        "clortalidona-25",
        "espironolactona-25",
        "eplerenona-25",
        "clonidina-0-100",
      ]),
    );
    expect(getDefaultSelectedMedicationIds(has, 0)).toEqual(["losartana-50"]);
    expect(has.clinicalWarning).toMatch(/IECA\s*\+\s*BRA/i);
    expect(has.clinicalWarning).toMatch(/gesta[cç][aã]o/i);

    // 2. ITU: adendo gestante com cefalexina/amoxi-clav, alerta 36–37 semanas e urocultura controle
    const cefalexinaGestante = itu.medications.find((m) => m.id === "cefalexina-gestante");
    const amoxiClavGestante = itu.medications.find((m) => m.id === "amoxi-clav-gestante");
    expect(cefalexinaGestante).toBeDefined();
    expect(cefalexinaGestante?.defaultSelected).toBe(false);
    expect(cefalexinaGestante?.isSpecialControl).toBeUndefined();
    expect(amoxiClavGestante).toBeDefined();
    expect(amoxiClavGestante?.defaultSelected).toBe(false);
    expect(amoxiClavGestante?.isSpecialControl).toBeUndefined();
    expect(getDefaultSelectedMedicationIds(itu, 0)).toEqual(["nitrofurantoina-100"]);
    const ituFullText = [
      itu.clinicalWarning || "",
      ...itu.topics.flatMap((t) => [...t.bullets, t.callout?.text || ""]),
    ].join(" ");
    expect(ituFullText).toMatch(/36[–-]37 semanas/i);
    expect(ituFullText).toMatch(/urocultura de controle/i);
    expect(ituFullText).toMatch(/Ceftriaxona EV/i);

    // 3. DM2 expandido SBD: iSGLT2, AR GLP-1, Tirzepatida, sulfonilureia, iDPP-4, basal
    const dm2MedIds = dm2.medications.map((m) => m.id);
    expect(dm2MedIds).toEqual(
      expect.arrayContaining([
        "metformina-500",
        "metformina-xr-500",
        "dapagliflozina-10",
        "empagliflozina-10",
        "semaglutida-sc",
        "tirzepatida-sc",
        "gliclazida-mr-30",
        "sitagliptina-100",
        "insulina-nph-basal",
      ]),
    );
    expect(getDefaultSelectedMedicationIds(dm2, 0)).toEqual(["metformina-500"]);

    // 4. DM1: basal-bolus obrigatório desde o diagnóstico (nunca oral isolado) + Glucagon resgate
    expect(dm1).toBeDefined();
    expect(dm1?.cid10).toBe("E10");
    expect(dm1?.category).toBe("Endocrinológica");
    expect(getDefaultSelectedMedicationIds(dm1!, 0)).toEqual([
      "insulina-glargina-dm1",
      "insulina-lispro-dm1",
    ]);
    expect(dm1?.medications.map((m) => m.id)).toEqual(
      expect.arrayContaining([
        "insulina-glargina-dm1",
        "insulina-lispro-dm1",
        "insulina-nph-dm1",
        "insulina-regular-dm1",
        "glucagon-dm1",
      ]),
    );
    expect(dm1?.clinicalWarning).toMatch(/hipoglicemiante oral isolado/i);

    // 5. DM Gestacional: categoria Obstétrica, NPH 1ª linha, metas 95 / 140 / 120 e TOTG pós-parto
    expect(dmg).toBeDefined();
    expect(dmg?.cid10).toBe("O24.4");
    expect(dmg?.category).toBe("Obstétrica");
    expect(getDefaultSelectedMedicationIds(dmg!, 0)).toEqual(["insulina-nph-dmg"]);
    expect(dmg?.medications.map((m) => m.id)).toEqual(
      expect.arrayContaining(["insulina-nph-dmg", "insulina-regular-dmg", "metformina-dmg"]),
    );
    const dmgFullText = [
      dmg!.firstLineSummary,
      dmg!.clinicalWarning || "",
      ...dmg!.topics.flatMap((t) => [...t.bullets, t.callout?.text || ""]),
    ].join(" ");
    expect(dmgFullText).toContain("< 95");
    expect(dmgFullText).toContain("< 140");
    expect(dmgFullText).toContain("< 120");
    expect(dmgFullText).toMatch(/6[–-]12 semanas/i);
  });

  it("valida travas clínicas críticas, regimes sanitários e pediatria nos novos blocos (A, B, C e 14 recorrentes)", () => {
    const byId = new Map(UNIFIED_CLINICAL_PROTOCOLS.map((p) => [p.id, p]));

    // 1. Invariante sanitário global nos 57 protocolos: antimicrobiano puro NUNCA recebe isSpecialControl: true
    for (const protocol of UNIFIED_CLINICAL_PROTOCOLS) {
      for (const med of protocol.medications) {
        const regimeSemFlag = classificarReceita({ name: med.name });
        if (regimeSemFlag === "antimicrobiano") {
          expect(
            med.isSpecialControl,
            `${protocol.id}:${med.id} antimicrobiano com isSpecialControl`,
          ).not.toBe(true);
        }
      }
    }

    // 2. Pediatria ("Sem peso, sem dose") em Anemia Ferropriva e Otite Média Aguda
    const anemia = byId.get("anemia-ferropriva")!;
    const oma = byId.get("otite-media-aguda")!;
    expect(anemia).toBeDefined();
    expect(oma).toBeDefined();
    const anemiaPedMed = anemia.medications.find(
      (m) => m.pediatricMedId === "sulfato-ferroso-tratamento",
    )!;
    expect(resolveProtocolMedicationPreview(anemiaPedMed, 0).hasCalculatedDose).toBe(false);
    expect(resolveProtocolMedicationPreview(anemiaPedMed, 15).hasCalculatedDose).toBe(true);
    const omaPedAmox = oma.medications.find(
      (m) => m.pediatricMedId === "amoxicilina-250-altas-doses",
    )!;
    const omaCap80 = buildProtocolPrescriptionItem(omaPedAmox, oma, 80, () => "oma-80");
    expect(omaCap80.doseCalculatedText).toContain("1000 mg");
    expect(omaCap80.instructions).not.toContain("1.000");

    // 3. Travas de teratogenicidade, contraindicações absolutas e regimes Portaria 344/98
    const enxaqueca = byId.get("enxaqueca")!;
    expect(enxaqueca.clinicalWarning).toMatch(/aura/i);
    expect(enxaqueca.clinicalWarning).toMatch(/estrog[eê]nio/i);

    const epilepsia = byId.get("epilepsia")!;
    expect(epilepsia.clinicalWarning).toMatch(/valproato/i);
    expect(epilepsia.clinicalWarning).toMatch(/idade f[eé]rtil/i);

    const dorToracica = byId.get("dor-toracica-sca")!;
    expect(dorToracica.clinicalWarning).toMatch(/PDE-?5|sildenafila/i);

    const preEclampsia = byId.get("pre-eclampsia")!;
    expect(preEclampsia.clinicalWarning).toMatch(/IECA/i);
    expect(preEclampsia.clinicalWarning).toMatch(/sublingual/i);

    const psoriase = byId.get("psoriase")!;
    expect(psoriase.clinicalWarning).toMatch(/corticoide sist[eê]mico/i);
    expect(psoriase.clinicalWarning).toMatch(/acitretina/i);
    const acitretinaMed = psoriase.medications.find((m) => /acitretina/i.test(m.name))!;
    expect(notificacaoExigida(acitretinaMed)?.lista).toBe("C2");

    const tinha = byId.get("tinha-dermatofitoses")!;
    expect(tinha.clinicalWarning).toMatch(/corticoide/i);

    const sifilis = byId.get("sifilis")!;
    expect(sifilis.clinicalWarning).toMatch(/gestante/i);
    expect(sifilis.clinicalWarning).toMatch(/penicilina/i);

    const pep = byId.get("pep-hiv")!;
    expect(pep.clinicalWarning).toMatch(/72\s*h/i);
    const pepArv = pep.medications.find((m) => /dolutegravir/i.test(m.name))!;
    expect(classificarReceita(pepArv)).toBe("controle_especial");
    expect(notificacaoExigida(pepArv)?.lista).toBe("C4");

    const prep = byId.get("prep-hiv")!;
    expect(prep.clinicalWarning).toMatch(/mulheres cis/i);
    expect(prep.clinicalWarning).toMatch(/estradiol/i);

    const hanseniase = byId.get("hanseniase")!;
    const pqtuMed = hanseniase.medications.find((m) => /rifampicina/i.test(m.name))!;
    const talidomidaMed = hanseniase.medications.find((m) => /talidomida/i.test(m.name))!;
    expect(classificarReceita(pqtuMed)).toBe("antimicrobiano");
    expect(notificacaoExigida(talidomidaMed)?.lista).toBe("C3");

    const leish = byId.get("leishmaniose")!;
    const miltefosinaMed = leish.medications.find((m) => /miltefosina/i.test(m.name))!;
    expect(miltefosinaMed.isSpecialControl).toBe(true);
    expect(classificarReceita(miltefosinaMed)).toBe("controle_especial");

    const rubeola = byId.get("rubeola")!;
    expect(rubeola.clinicalWarning).toMatch(/notifica[cç][aã]o compuls[oó]ria imediata/i);

    // 4. Extras recorrentes presentes e íntegros (14 protocolos)
    const recurrentIds = [
      "celulite-erisipela-impetigo",
      "conjuntivite-aguda",
      "corrimento-uretral-cervicite",
      "dislipidemia-prevencao-cv",
      "dpoc",
      "drge-dispepsia",
      "escabiose-pediculose",
      "gota-aguda",
      "insuficiencia-cardiaca-icfer",
      "osteoporose",
      "parasitoses-intestinais",
      "rinite-alergica",
      "rinossinusite-bacteriana-aguda",
      "tdm-tag",
    ];
    for (const id of recurrentIds) {
      expect(byId.has(id), `Protocolo recorrente ausente: ${id}`).toBe(true);
    }
    expect(byId.get("insuficiencia-cardiaca-icfer")!.clinicalWarning).toMatch(/36\s*horas/i);
    expect(byId.get("tdm-tag")!.clinicalWarning).toMatch(/suic[ií]dio|bipolar/i);

    // 5. Regressões críticas da auditoria clínica final
    const hordeolo = byId.get("hordeolo-calazio")!;
    const tobradex = hordeolo.medications.find((m) => m.id === "tobramicina-dexa-pomada")!;
    expect(tobradex).toBeDefined();
    expect(tobradex.defaultSelected).toBe(false);
    expect(getDefaultSelectedMedicationIds(hordeolo, 0)).not.toContain("tobramicina-dexa-pomada");
    expect(getDefaultSelectedMedicationIds(hordeolo, 15)).not.toContain("tobramicina-dexa-pomada");

    const rsba = byId.get("rinossinusite-bacteriana-aguda")!;
    const amoxiClavRsbaPed = rsba.medications.find((m) => m.id === "amoxi-clav-rsba-ped")!;
    expect(amoxiClavRsbaPed).toBeDefined();
    expect(amoxiClavRsbaPed.pediatricMedId).toBe("amoxi-clav-400-altas-doses");

    const parasitoses = byId.get("parasitoses-intestinais")!;
    const metroGiardiaPed = parasitoses.medications.find((m) => m.id === "metronidazol-susp-ped")!;
    expect(metroGiardiaPed).toBeDefined();
    expect(metroGiardiaPed.pediatricMedId).toBe("metronidazol-susp-giardiase");
    const metro20kg = buildProtocolPrescriptionItem(
      metroGiardiaPed,
      parasitoses,
      20,
      () => "metro-20",
    );
    expect(metro20kg.doseCalculatedText).toBe("2,5 mL (100 mg)");
    expect(metro20kg.doseCalculatedText).not.toContain("200 mg");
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
      drawerHtml.match(/aria-expanded="true"[^>]*aria-controls="protocol-topic-panel-has-/g) ?? [];
    expect(expandedTrueInTopics).toHaveLength(0);

    // Compatibilidade de hash legado
    expect(parseTabFromHash("#protocols")).toBe("presc_comum");
    expect(parseTabFromHash("#presc_comum")).toBe("presc_comum");
  });

  it("classifica selos sanitários dos protocolos via resolveProtocolSanitaryBadge", () => {
    const byId = new Map(UNIFIED_CLINICAL_PROTOCOLS.map((p) => [p.id, p]));

    expect(resolveProtocolSanitaryBadge(byId.get("hiv-sida")!)).toEqual({
      label: "ARV • C4 (SICLOM)",
      tone: "info",
    });
    expect(resolveProtocolSanitaryBadge(byId.get("hanseniase")!)).toEqual({
      label: "Lista C3",
      tone: "danger",
    });
    expect(resolveProtocolSanitaryBadge(byId.get("psoriase")!)).toEqual({
      label: "Lista C2",
      tone: "danger",
    });
    expect(resolveProtocolSanitaryBadge(byId.get("enxaqueca")!)).toEqual({
      label: "Controle Especial • C1",
      tone: "warning",
    });
    expect(resolveProtocolSanitaryBadge(byId.get("epilepsia")!)).toEqual({
      label: "Notif. B1",
      tone: "warning",
    });
    expect(resolveProtocolSanitaryBadge(byId.get("amigdalite-bacteriana")!)).toEqual({
      label: "RDC 471 (2 vias)",
      tone: "clinical",
    });
    expect(resolveProtocolSanitaryBadge(byId.get("has")!)).toBeNull();
  });

  it("inicia ProtocolPathologyCard recolhido (só cabeçalho) e colapsa checklist acima de 3 itens quando expandido (HAS = 10 meds)", () => {
    const hasProtocol = UNIFIED_CLINICAL_PROTOCOLS.find((p) => p.id === "has")!;
    expect(hasProtocol.medications).toHaveLength(10);
    const baseProps = {
      protocol: hasProtocol,
      patientWeight: adultNoWeightPatient.weightKg,
      selectedMedIds: new Set(["losartana-50"]),
      justAdded: false,
      onToggleMed: vi.fn(),
      onApplyProtocol: vi.fn(),
      onOpenProtocol: vi.fn(),
    };

    const collapsedCardHtml = renderToStaticMarkup(<ProtocolPathologyCard {...baseProps} />);
    expect(collapsedCardHtml).toContain("protocol-card-cv");
    expect(collapsedCardHtml).toContain('data-expanded="false"');
    expect(collapsedCardHtml).toContain('aria-expanded="false"');
    expect(collapsedCardHtml).toContain('id="protocol-card-panel-has" hidden=""');
    expect(collapsedCardHtml).toContain("satin-matte");
    expect(collapsedCardHtml).not.toContain("panel-recessed");

    const expandedCardHtml = renderToStaticMarkup(
      <ProtocolPathologyCard {...baseProps} defaultExpanded={true} />,
    );
    expect(expandedCardHtml).toContain('data-expanded="true"');
    expect(expandedCardHtml).toContain("Ver +7 opções terapêuticas");
    expect(expandedCardHtml.match(/<li[^>]*hidden=""/g) ?? []).toHaveLength(7);
  });

  it("renderiza ProtocolCompactRow, trilho lateral A–Z, lista de filtros aplicáveis, atalho /, densidade Cards/Lista A–Z e feedback contextual", () => {
    const amigdalite = UNIFIED_CLINICAL_PROTOCOLS.find((p) => p.id === "amigdalite-bacteriana")!;
    const compactRowHtml = renderToStaticMarkup(
      <ProtocolCompactRow
        protocol={amigdalite}
        selectedCount={2}
        justAdded={false}
        onApplyProtocol={vi.fn()}
        onOpenProtocol={vi.fn()}
      />,
    );

    expect(compactRowHtml).toContain("protocol-card-cv");
    expect(compactRowHtml).toContain('data-density="compact"');
    expect(compactRowHtml).toContain("RDC 471 (2 vias)");
    expect(compactRowHtml).toContain("Aplicar (2)");
    expect(compactRowHtml).toContain("Ver protocolo");
    expect(compactRowHtml).toContain("min-h-[44px]");

    const cardsViewHtml = renderToStaticMarkup(
      <PrescriptionsAndProtocolsView
        patient={adultNoWeightPatient}
        onAddPrescriptionItems={vi.fn()}
        onNavigateToPrescription={vi.fn()}
      />,
    );

    const infectoCount = UNIFIED_CLINICAL_PROTOCOLS.filter(
      (p) => p.category === "Infectológica",
    ).length;
    expect(cardsViewHtml).not.toContain("scroll-fade-x");
    expect(cardsViewHtml).toContain("Filtros aplicáveis");
    expect(cardsViewHtml).toContain("Regime sanitário");
    expect(cardsViewHtml).toContain("Público clínico");
    expect(cardsViewHtml).toContain('data-rail-letter="A"');
    expect(cardsViewHtml).toContain('id="protocol-letter-A"');
    expect(cardsViewHtml).toContain("satin-soft");
    expect(cardsViewHtml).toMatch(/Todas<\/span><span[^>]*>57<\/span>/);
    expect(cardsViewHtml).toMatch(
      new RegExp(`Infectológica</span><span[^>]*>${infectoCount}</span>`),
    );
    expect(cardsViewHtml).toContain(">Cards<");
    expect(cardsViewHtml).toContain(">Lista A–Z<");
    expect(cardsViewHtml).toContain('aria-pressed="true"');
    expect(cardsViewHtml).toContain("<kbd");
    expect(cardsViewHtml).toContain(">/<");

    const compactViewHtml = renderToStaticMarkup(
      <PrescriptionsAndProtocolsView
        patient={adultNoWeightPatient}
        initialViewDensity="compact"
        onAddPrescriptionItems={vi.fn()}
        onNavigateToPrescription={vi.fn()}
      />,
    );
    expect(compactViewHtml).toContain('data-density="compact"');
    expect(compactViewHtml).toContain("Aplicar (2)");

    const appliedItems = buildSelectedProtocolItems(
      amigdalite,
      ["amox-adulto", "dipirona-adulto"],
      0,
      (i) => `rx-${i}`,
    );
    expect(formatProtocolApplyBanner("Amigdalite Bacteriana", appliedItems)).toBe(
      "Amigdalite Bacteriana: 2 itens adicionados à receita (1 antimicrobiano 2 vias + 1 receita simples)",
    );
  });
});
