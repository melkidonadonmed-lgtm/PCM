import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CERTIFICATE_PERIOD_OPTIONS } from "../../shared/contracts/ai";
import { buildCertificateEditorHtml } from "../components/CertificateAndReferral";
import { DocumentoClinico } from "../components/documento/DocumentoClinico";
import { HospitalLabsAndAnalyticsPanel } from "../components/hospital/HospitalLabsAndAnalyticsPanel";
import { parseSemicolonList } from "../components/hospital/useSemicolonListDraft";
import { buildBlankCertificate } from "../hooks/patientEncounterSessionHelpers";
import { DEFAULT_DOCTOR, DEFAULT_PATIENT } from "../hooks/usePrescriptionSession";
import { validateCertificateOrReferralCard } from "../utils/ai/a2uiDocumentHelpers";
import {
  formatarAtestadoWhatsAppTexto,
  formatarEncaminhamentoWhatsAppTexto,
} from "../utils/compartilhamentoTexto";
import { dataLocalISO } from "../utils/documentoClinico";
import { createEmptyHospitalBedRecord } from "../utils/hospital/hospitalMultimodalIngestor";

describe("Onda 1 — Regressões Clínicas YMYL e Integridade de Dados", () => {
  it("BUG-P1-03: atestado A2UI calcula retorno como startDate + daysOff e preserva comparecimento (daysOff = 0)", () => {
    const oneDay = validateCertificateOrReferralCard(
      {
        cardType: "certificate_or_referral",
        kind: "certificate",
        daysOff: 1,
        startDateIso: "2026-10-10",
        periodText: "por motivo de doença e necessidade de repouso",
        includeCID: false,
        observations: "Repouso domiciliar. CID J06.9",
      },
      { ...DEFAULT_PATIENT, name: "Maria Silva" },
    );
    expect(oneDay.kind).toBe("certificate");
    if (oneDay.kind === "certificate") {
      expect(oneDay.certificate.startDate).toBe("2026-10-10");
      expect(oneDay.certificate.endDate).toBe("2026-10-11");
      expect(oneDay.certificate.includeCID).toBe(false);
      expect(oneDay.certificate.observations).not.toContain("J06.9");
    }

    const attendanceOnly = validateCertificateOrReferralCard(
      {
        cardType: "certificate_or_referral",
        kind: "certificate",
        daysOff: 0,
        startDateIso: "2026-10-10",
        periodText: "para fins de comparecimento a consulta médica e realização de exames",
        includeCID: false,
        observations: "Comparecimento matutino.",
      },
      { ...DEFAULT_PATIENT, name: "João Souza" },
    );
    expect(attendanceOnly.kind).toBe("certificate");
    if (attendanceOnly.kind === "certificate") {
      expect(attendanceOnly.certificate.daysOff).toBe(0);
      expect(attendanceOnly.certificate.endDate).toBe("2026-10-10");
    }
  });

  it("BUG-P1-04: buildBlankCertificate usa opção canônica, daysOff = 0 não vira '1 dia' e datas ISO viram dd/MM/yyyy", () => {
    const blank = buildBlankCertificate();
    expect(CERTIFICATE_PERIOD_OPTIONS).toContain(blank.periodText);
    expect(blank.cityDateText).toBe("");

    const attendanceCert = {
      ...blank,
      patientName: "Ana Paula",
      documentNumber: "123.456.789-00",
      daysOff: 0,
      startDate: "2026-10-10",
      endDate: "2026-10-10",
      date: "2026-10-10",
      periodText: "para fins de comparecimento a consulta médica e realização de exames",
      includeCID: false,
    };

    const editorHtml = buildCertificateEditorHtml(DEFAULT_PATIENT, attendanceCert);
    expect(editorHtml).toContain("compareceu a atendimento médico");
    expect(editorHtml).not.toContain("1 (um) dia");
    expect(editorHtml).toContain("10/10/2026");
    expect(editorHtml).not.toContain("2026-10-10");

    const sheetHtml = renderToStaticMarkup(
      React.createElement(DocumentoClinico, {
        tipo: "certificate",
        doctor: { ...DEFAULT_DOCTOR, name: "Dr. Teste", crm: "12345" },
        patient: { ...DEFAULT_PATIENT, name: "Ana Paula" },
        certificate: attendanceCert,
      }),
    );
    expect(sheetHtml).toContain("compareceu sob meus cuidados médicos profissionais");
    expect(sheetHtml).not.toContain("1 (um) dia(s)");

    const whatsappCert = formatarAtestadoWhatsAppTexto(
      DEFAULT_DOCTOR,
      DEFAULT_PATIENT,
      attendanceCert,
    );
    expect(whatsappCert).toContain("10/10/2026");
    expect(whatsappCert).not.toContain("2026-10-10");

    const whatsappRef = formatarEncaminhamentoWhatsAppTexto(DEFAULT_DOCTOR, DEFAULT_PATIENT, {
      patientName: "Ana Paula",
      documentNumber: "",
      destinationSpecialty: "Cardiologia",
      reason: "Avaliação",
      clinicalSummary: "Resumo",
      relevantExams: "",
      hypothesisCID: "",
      priority: "eletivo",
      date: "2026-10-10",
    });
    expect(whatsappRef).toContain("10/10/2026");
    expect(whatsappRef).not.toContain("2026-10-10");
  });

  it("BUG-P1-01 & BUG-P1-10: parseSemicolonList separa corretamente e HospitalLabsAndAnalyticsPanel usa data local atual", () => {
    expect(parseSemicolonList("Nega tabagismo; Mora com esposa; ")).toEqual([
      "Nega tabagismo",
      "Mora com esposa",
    ]);

    const [y, m, d] = dataLocalISO().split("-");
    const expectedBr = `${d}/${m}/${y}`;
    const bed = createEmptyHospitalBedRecord("Enf 01");
    const html = renderToStaticMarkup(
      React.createElement(HospitalLabsAndAnalyticsPanel, {
        mode: "longitudinal_labs",
        bedRecord: bed,
        onUpdateBedRecord: () => {},
      }),
    );
    expect(html).toContain(`value="${expectedBr}"`);
    expect(html).not.toContain('value="24/10/2026"');
  });

  it("BUG-P1-02 & BUG-P1-05: trava pós-commit na limpeza LGPD, PSA L/T 0% sem coerção e EPARADA usando effectiveWeightKg", () => {
    const repoSrc = path.resolve(__dirname, "..");
    const sessionSrc = fs.readFileSync(
      path.join(repoSrc, "hooks/usePrescriptionSession.ts"),
      "utf8",
    );
    expect(sessionSrc).not.toContain("queueMicrotask");
    expect(sessionSrc).toContain("clearPersistEpoch");

    const oncoSrc = fs.readFileSync(
      path.join(repoSrc, "components/scores/OncologyScreeningSubPanel.tsx"),
      "utf8",
    );
    expect(oncoSrc).not.toContain("|| 20");
    expect(oncoSrc).not.toContain("|| 50");
    expect(oncoSrc).toContain("min={0}");

    const eparadaPanelSrc = fs.readFileSync(
      path.join(repoSrc, "components/scores/EparadaAndScreeningPanel.tsx"),
      "utf8",
    );
    expect(eparadaPanelSrc).not.toContain("weightKg: patientWeightKg");
    expect(eparadaPanelSrc).toContain("weightKg: effectiveWeightKg");
  });
});
