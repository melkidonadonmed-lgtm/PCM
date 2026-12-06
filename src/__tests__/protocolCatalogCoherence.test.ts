import { describe, expect, it } from "vitest";
import { UNIFIED_MEDICATIONS } from "../data/medicationDatabase";
import { PEDIATRIC_MEDICATIONS } from "../data/pediatricMeds";
import { UNIFIED_CLINICAL_PROTOCOLS } from "../data/protocols";
import { classificarReceita } from "../utils/isSpecialControlOrAntibiotic";
import { notificacaoExigida } from "../utils/notificacaoDeReceita";

const DECIMAL_DOT_MG_REGEX = /\d+\.\d+\s*mg/i;
const THOUSANDS_DOT_MG_REGEX = /\d\.\d{3}\s*mg/i;
const GUIDELINE_YEAR_REGEX = /^202\d$/;
const EXPECTED_NOTIFICATION_LISTS = new Set(["A1", "A2", "A3", "B1", "B2", "C2", "C3", "C4"]);

function collectMgFormatViolations(
  sourceLabel: string,
  fields: Record<string, string | undefined>,
): string[] {
  const violations: string[] = [];
  for (const [fieldName, value] of Object.entries(fields)) {
    if (!value) continue;
    if (DECIMAL_DOT_MG_REGEX.test(value)) {
      violations.push(`${sourceLabel}.${fieldName} usa ponto decimal antes de mg: "${value}"`);
    }
    if (THOUSANDS_DOT_MG_REGEX.test(value)) {
      violations.push(
        `${sourceLabel}.${fieldName} usa separador de milhar antes de mg: "${value}"`,
      );
    }
  }
  return violations;
}

describe("Coerência Clínica e Sanitária dos Catálogos (Protocolos, Adulto e Pediatria)", () => {
  it("mantém 57 protocolos únicos com medicamentos presentes e guidelineYear no formato 202x", () => {
    expect(UNIFIED_CLINICAL_PROTOCOLS.length).toBe(57);
    expect(UNIFIED_MEDICATIONS.length).toBe(610);

    const ids = UNIFIED_CLINICAL_PROTOCOLS.map((protocol) => protocol.id);
    expect(new Set(ids).size).toBe(UNIFIED_CLINICAL_PROTOCOLS.length);

    for (const protocol of UNIFIED_CLINICAL_PROTOCOLS) {
      expect(
        protocol.medications.length,
        `Protocolo "${protocol.id}" não pode ter medications vazio`,
      ).toBeGreaterThan(0);
      expect(
        protocol.guidelineYear,
        `Protocolo "${protocol.id}" tem guidelineYear inválido: "${protocol.guidelineYear}"`,
      ).toMatch(GUIDELINE_YEAR_REGEX);
    }
  });

  it("proíbe ponto decimal ou separador de milhar antes de mg em protocolos, UNIFIED_MEDICATIONS e PEDIATRIC_MEDICATIONS", () => {
    const violations: string[] = [];

    for (const protocol of UNIFIED_CLINICAL_PROTOCOLS) {
      for (const med of protocol.medications) {
        violations.push(
          ...collectMgFormatViolations(`protocol[${protocol.id}].med[${med.id}]`, {
            name: med.name,
            presentation: med.presentation,
            quantity: med.quantity,
            posology: med.posology,
            frequencyText: med.frequencyText,
            instructions: med.instructions,
          }),
        );
      }
    }

    for (const med of UNIFIED_MEDICATIONS) {
      violations.push(
        ...collectMgFormatViolations(`unified[${med.id}]`, {
          name: med.name,
          activeIngredient: med.activeIngredient,
          defaultQuantity: med.defaultQuantity,
          defaultPosology: med.defaultPosology,
        }),
      );
    }

    for (const med of PEDIATRIC_MEDICATIONS) {
      violations.push(
        ...collectMgFormatViolations(`pediatric[${med.id}]`, {
          name: med.name,
          presentation: med.presentation,
          frequency: med.frequency,
          observations: med.observations,
          doseCustomLabel: med.doseCustomLabel,
        }),
      );
    }

    expect(violations).toEqual([]);
  });

  it("impede antimicrobianos de protocolo (RDC 471/2021) com isSpecialControl: true", () => {
    const violations: string[] = [];

    for (const protocol of UNIFIED_CLINICAL_PROTOCOLS) {
      for (const med of protocol.medications) {
        if (classificarReceita({ name: med.name }) === "antimicrobiano" && med.isSpecialControl) {
          violations.push(`${protocol.id}/${med.id} (${med.name})`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("classifica como controle_especial todo medicamento de protocolo que exige Notificação de Receita (Portaria 344/98)", () => {
    const violations: string[] = [];
    let matchedNotifiableCount = 0;

    for (const protocol of UNIFIED_CLINICAL_PROTOCOLS) {
      for (const med of protocol.medications) {
        const notificacao = notificacaoExigida(med);
        if (!notificacao) continue;

        matchedNotifiableCount += 1;
        expect(EXPECTED_NOTIFICATION_LISTS.has(notificacao.lista)).toBe(true);

        const regime = classificarReceita(med);
        if (regime !== "controle_especial") {
          violations.push(
            `${protocol.id}/${med.id} (${med.name}) exige Lista ${notificacao.lista}, mas classificou como "${regime}"`,
          );
        }
      }
    }

    expect(matchedNotifiableCount).toBeGreaterThan(0);
    expect(violations).toEqual([]);
  });

  it("rejeita casos adversariais de formatação em mg e entradas nulas nas funções sanitárias", () => {
    expect(collectMgFormatViolations("adversarial", { dose: "7.5 mg" })).toHaveLength(1);
    expect(collectMgFormatViolations("adversarial", { dose: "1.000 mg" })).toHaveLength(2);
    expect(collectMgFormatViolations("valido", { dose: "7,5 mg e 1000 mg" })).toEqual([]);

    expect(classificarReceita(undefined)).toBe("simples");
    expect(classificarReceita("")).toBe("simples");
    expect(notificacaoExigida(undefined)).toBeNull();
    expect(notificacaoExigida("")).toBeNull();
  });
});
