import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { resolveIconName } from "../components/Icon";
import { MedicationComposerCard } from "../components/prescription/MedicationComposerCard";
import { REGIME_INFO } from "../components/prescription/prescriptionComposerHelpers";
import { SusInteractiveVectorSheet } from "../components/sus/SusInteractiveVectorSheet";
import { SUS_DOCUMENTS_CATALOG } from "../data/susDocumentsCatalog";
import { DEFAULT_PATIENT } from "../hooks/usePrescriptionSession";
import { ApiClientError, createApiClient } from "../services/api/apiClient";
import { mergeImportedPatient } from "../utils/ai/a2uiDocumentHelpers";
import { dataLocalISO } from "../utils/documentoClinico";
import { sanitizeHtml } from "../utils/sanitizeHtml";
import { routeSusFieldUpdate } from "../utils/susFormSync";

describe("Onda 2 — Regressões de Runtime, Segurança, Confiabilidade e Higiene", () => {
  it("BUG-P1-08: timeout do apiClient (90s padrão / 115s FormData) funciona mesmo quando caller passa AbortSignal externo", async () => {
    vi.useFakeTimers();
    try {
      const hangingFetch: typeof fetch = (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        });

      const client = createApiClient({
        baseUrl: "https://api.example.test",
        fetchFn: hangingFetch,
        getIdToken: async () => "fake-token",
        getAiConsentGranted: () => true,
        getAppCheckToken: async () => null,
        isOnline: () => true,
      });

      const callerCtrl = new AbortController();
      const promise = client
        .postMultipart("/api/v1/ai/import-document", new FormData(), callerCtrl.signal)
        .catch((err) => err);

      await vi.advanceTimersByTimeAsync(115_500);
      const err = await promise;
      expect(err).toBeInstanceOf(ApiClientError);
      expect((err as ApiClientError).status).toBe(504);

      const entitlementsPromise = client.getEntitlements(callerCtrl.signal).catch((e) => e);
      await vi.advanceTimersByTimeAsync(90_500);
      const entitlementsErr = await entitlementsPromise;
      expect(entitlementsErr).toBeInstanceOf(ApiClientError);
      expect((entitlementsErr as ApiClientError).status).toBe(504);
    } finally {
      vi.useRealTimers();
    }
  });

  it("BUG-P1-09: MedicationComposerCard expõe gatilho clicável para a gaveta de Dose Pediátrica", () => {
    const html = renderToStaticMarkup(
      React.createElement(MedicationComposerCard, {
        searchInputRef: { current: null },
        editingItemId: null,
        selectedMedName: "",
        selectedRoute: "Uso Oral",
        selectedQuantity: "30 comprimidos",
        selectedPosology: "",
        selectedRegime: "simples",
        doseAmount: 1,
        doseUnit: "comprimido",
        doseFrequency: "8/8h",
        doseDays: 5,
        isContinuousDose: false,
        showSuggestions: false,
        highlightedSuggestionIndex: -1,
        searchSuggestions: [],
        notificacaoDoFormulario: null,
        regimeLabels: REGIME_INFO,
        onOpenPediatricDrawer: () => {},
        onCancelEdit: () => {},
        onMedNameChange: () => {},
        onFocusSearch: () => {},
        onBlurSearch: () => {},
        onMedInputKeyDown: () => {},
        onClearMedication: () => {},
        onSelectMedication: () => {},
        onHighlightSuggestion: () => {},
        onAtualizarConstrutor: () => {},
        onChangeRoute: () => {},
        onChangeQuantity: () => {},
        onChangePosology: () => {},
        onSubmitMedication: () => {},
      }),
    );
    expect(html).toContain("Dose pediátrica");
  });

  it("BUG-P1-17: public/formularios-sus-offline.html é 100% offline e sem CDN externo (CSP-safe)", () => {
    const htmlPath = path.resolve(__dirname, "../../public/formularios-sus-offline.html");
    const html = fs.readFileSync(htmlPath, "utf8");
    expect(html).not.toContain("cdn.tailwindcss.com");
    expect(html).not.toContain("fonts.googleapis.com");
    expect(html).not.toContain("fonts.gstatic.com");
  });

  it("P2 Segurança & Sanitização: bloqueia URL protocol-relative //evil.com, preserva whitespace-pre-wrap no SUS estático e rejeita peso negativo", () => {
    const cleaned = sanitizeHtml('<a href="//evil.example/phish">Clique</a><a href="/ok">OK</a>');
    expect(cleaned).not.toContain("//evil.example");
    expect(cleaned).toContain('href="/ok"');

    const negPatch = routeSusFieldUpdate("patientWeightKg", "-12");
    expect(negPatch).toEqual({
      kind: "patient",
      patch: { weightKg: 0, weightMeasuredAtIso: "" },
      weightDraft: "-12",
    });

    const posPatch = routeSusFieldUpdate("patientWeightKg", "18,5");
    expect(posPatch).toEqual({
      kind: "patient",
      patch: { weightKg: 18.5, weightMeasuredAtIso: dataLocalISO() },
      weightDraft: "18,5",
    });

    const merged = mergeImportedPatient(DEFAULT_PATIENT, { weightKg: 14 }, []);
    expect(merged.weightKg).toBe(14);
    expect(merged.weightMeasuredAtIso).toBe(dataLocalISO());

    const docItem = SUS_DOCUMENTS_CATALOG[0];
    const staticHtml = renderToStaticMarkup(
      React.createElement(SusInteractiveVectorSheet, {
        docItem,
        formData: {
          doctorName: "Dr. Teste",
          doctorCrm: "12345",
          doctorCrmState: "RO",
          doctorSpecialty: "Clínica",
          doctorCnes: "1234567",
          doctorClinicName: "UBS",
          patientName: "Paciente",
          patientCns: "",
          patientCpf: "",
          patientBirthDate: "",
          patientAge: "",
          patientGender: "male",
          patientMotherName: "",
          patientPhone: "",
          patientAddress: "",
          patientNeighborhood: "",
          patientCity: "",
          patientState: "",
          patientCep: "",
          clinicalJustification: "Linha 1\nLinha 2",
        },
        onFieldChange: () => {},
        staticPrintMode: true,
      }),
    );
    expect(staticHtml).toContain("whitespace-pre-wrap");
  });

  it("P2 Aliases & Invariantes Estruturais: scale/edit sem sombreamento, noopener em window.open e STORAGE_QUOTA_EXCEEDED_EVENT conectado", () => {
    expect(resolveIconName("scale")).toBe("scale");
    expect(resolveIconName("edit")).toBe("edit");

    const srcDir = path.resolve(__dirname, "..");
    const appSrc = fs.readFileSync(path.join(srcDir, "App.tsx"), "utf8");
    expect(appSrc).toContain("STORAGE_QUOTA_EXCEEDED_EVENT");

    const modalSrc = fs.readFileSync(
      path.join(srcDir, "components/hospital/HospitalMultimodalImportModal.tsx"),
      "utf8",
    );
    expect(modalSrc).not.toContain('new TextDecoder("utf-8"');
    expect(modalSrc).not.toContain('<Icon name="call"');
    expect(modalSrc).toContain('<Icon name="mic"');

    const chatSrc = fs.readFileSync(
      path.join(srcDir, "components/hospital/HospitalBedChatAndSciencePanel.tsx"),
      "utf8",
    );
    expect(chatSrc).not.toContain('extractedExams.join(", ")');
    expect(chatSrc).toContain(".webp");

    for (const rel of [
      "components/PrescriptionBuilder.tsx",
      "components/CertificateAndReferral.tsx",
      "components/PrintPreview.tsx",
      "components/ReferralFormSection.tsx",
      "utils/downloadPdf.ts",
    ]) {
      const content = fs.readFileSync(path.join(srcDir, rel), "utf8");
      const withoutComments = content.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*/g, "");
      const openCalls = [...withoutComments.matchAll(/window\.open\([\s\S]*?\);/g)].map(
        (m) => m[0],
      );
      expect(openCalls.length, `${rel} deve conter window.open`).toBeGreaterThan(0);
      for (const call of openCalls) {
        expect(call, `${rel} deve passar noopener,noreferrer`).toContain("noopener,noreferrer");
      }
    }
  });
});
