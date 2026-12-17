import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { buildCertificateEditorHtml } from "../components/CertificateAndReferral";
import { PediatricCalculator } from "../components/PediatricCalculator";
import { ScoreBicInfusionCard } from "../components/scores/ScoreBicInfusionCard";
import { ToggleSwitch } from "../components/ui/ToggleSwitch";
import { DEFAULT_PATIENT } from "../hooks/usePrescriptionSession";
import { ApiClientError, createApiClient } from "../services/api/apiClient";
import {
  ALL_PRESCMED_STORAGE_KEYS,
  CLINICAL_SESSION_STORAGE_KEYS,
  lgpdConsentService,
} from "../services/lgpdConsentService";
import type { MedicalCertificate, PediatricMedication } from "../types";
import { formatarAtestadoWhatsAppTexto } from "../utils/compartilhamentoTexto";
import { calculatePediatricDose } from "../utils/doseCalculator";
import { NOREPINEPHRINE_PROTOCOL } from "../utils/scores/infusionEngine";
import { EMPTY_SUS_PATIENT_EXTRAS, isSusDraftPristine } from "../utils/susFormSync";

const REPO_ROOT = path.resolve(__dirname, "../..");
const SRC_ROOT = path.resolve(__dirname, "..");

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(SRC_ROOT, relPath), "utf8");
}

describe("Wave 5A — Pre-Commit Hardening (P0/P1 Runtime, LGPD, Clínico & UI)", () => {
  it("P0-1: apiClient.streamChat cancela o reader SSE imediatamente ao abortar mid-stream sem disparar onEvent extra", async () => {
    let cancelCalled = false;
    let pushChunk: ((chunk: Uint8Array) => void) | null = null;
    const encoder = new TextEncoder();

    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('event: text_delta\ndata: {"text":"Oi"}\n\n'));
        pushChunk = (chunk) => {
          try {
            controller.enqueue(chunk);
          } catch {
            // stream já cancelado
          }
        };
      },
      cancel() {
        cancelCalled = true;
      },
    });

    const mockFetch: typeof fetch = async () =>
      new Response(body, {
        status: 200,
        headers: { "content-type": "text/event-stream" },
      });

    const client = createApiClient({
      baseUrl: "https://api.example.test",
      fetchFn: mockFetch,
      getIdToken: async () => "token-123",
      getAiConsentGranted: () => true,
      getAppCheckToken: async () => null,
      isOnline: () => true,
    });

    const callerCtrl = new AbortController();
    const receivedEvents: string[] = [];

    const streamPromise = client.streamChat(
      { sessionId: "sess-1", message: "Avaliar caso", history: [] },
      (ev) => {
        receivedEvents.push(ev.event);
        if (ev.event === "text_delta") {
          callerCtrl.abort();
          pushChunk?.(encoder.encode('event: text_delta\ndata: {"text":"NAO_DEVE_CHEGAR"}\n\n'));
        }
      },
      callerCtrl.signal,
    );

    await streamPromise;
    expect(cancelCalled).toBe(true);
    expect(receivedEvents).toEqual(["text_delta"]);
  });

  it("P0-1: apiClient.streamChat aplica watchdog de inatividade SSE (60s) e falha com 504", async () => {
    vi.useFakeTimers();
    try {
      let cancelCalled = false;
      const hangingStream = new ReadableStream<Uint8Array>({
        pull() {
          return new Promise(() => {});
        },
        cancel() {
          cancelCalled = true;
        },
      });

      const client = createApiClient({
        baseUrl: "https://api.example.test",
        fetchFn: async () =>
          new Response(hangingStream, {
            status: 200,
            headers: { "content-type": "text/event-stream" },
          }),
        getIdToken: async () => "token-123",
        getAiConsentGranted: () => true,
        getAppCheckToken: async () => null,
        isOnline: () => true,
      });

      const errPromise = client
        .streamChat({ sessionId: "sess-idle", message: "Teste", history: [] }, () => {})
        .catch((err) => err);

      await vi.advanceTimersByTimeAsync(60_500);
      const err = await errPromise;
      expect(cancelCalled).toBe(true);
      expect(err).toBeInstanceOf(ApiClientError);
      expect((err as ApiClientError).status).toBe(504);
    } finally {
      vi.useRealTimers();
    }
  });

  it("P0-2 & P0-3: separa chaves UID de auth/sync e higieniza chaves SUS offline + cursores no wipe LGPD", async () => {
    const authSrc = readSrc("services/cloud/cloudAuthService.ts");
    const syncSrc = readSrc("services/cloud/cloudSyncManager.ts");
    expect(authSrc).toContain("prescmed_cloud_auth_last_uid");
    expect(authSrc).not.toContain('"prescmed_cloud_last_uid"');
    expect(syncSrc).toContain('"prescmed_cloud_last_uid"');

    expect(CLINICAL_SESSION_STORAGE_KEYS).toContain("pcm_sus_patient_case_v4");
    expect(ALL_PRESCMED_STORAGE_KEYS).toContain("pcm_sus_doctor_unit_v4");
    expect(ALL_PRESCMED_STORAGE_KEYS).toContain("prescmed_cloud_auth_last_uid");

    const store = new Map<string, string>([
      ["pcm_sus_patient_case_v4", '{"nome":"Paciente"}'],
      ["prescmed_sus_draft", '{"viewMode":"form"}'],
      ["prescmed_vault_cursor_uidA", "12345"],
      ["prescmed_doctor_profile", '{"name":"Dra. Ana"}'],
    ]);
    const mockStorage = {
      get length() {
        return store.size;
      },
      key: (idx: number) => Array.from(store.keys())[idx] ?? null,
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
    };
    vi.stubGlobal("localStorage", mockStorage);
    vi.stubGlobal("window", { localStorage: mockStorage, dispatchEvent: () => true });
    try {
      await lgpdConsentService.sanitizeSharedShiftClinicalData();
      expect(store.has("pcm_sus_patient_case_v4")).toBe(false);
      expect(store.has("prescmed_sus_draft")).toBe(false);
      expect(store.has("prescmed_vault_cursor_uidA")).toBe(false);
      expect(store.has("prescmed_doctor_profile")).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }

    const lgpdHookSrc = readSrc("hooks/useAppThemeAndLgpdGovernance.ts");
    const sanitizeBlock =
      lgpdHookSrc.match(
        /const handleSanitizeShiftData[\s\S]*?const handleEraseAllLocalData/,
      )?.[0] ?? "";
    expect(sanitizeBlock).not.toContain("startNewConsultation()");

    const susSrc = readSrc("components/SusDocumentsFiller.tsx");
    expect(susSrc).toContain("CLINICAL_DATA_CLEARED_EVENT");
    expect(susSrc).toContain("ACTIVE_CONSULTATION_CLEARED_EVENT");
  });

  it("P0-4: public/formularios-sus-offline.html não chama localStorage.clear() e escapa HTML dinâmico contra XSS", () => {
    const html = fs.readFileSync(
      path.join(REPO_ROOT, "public/formularios-sus-offline.html"),
      "utf8",
    );
    expect(html).not.toContain("localStorage.clear()");
    expect(html).toContain("function escapeHtml(");
    expect(html).toMatch(/function showToast[\s\S]{0,600}text\.textContent\s*=/);
    expect(html).not.toMatch(/function showToast[\s\S]{0,600}innerHTML/);
  });

  it("P0-5: AiAssistantUiContext separa State/Actions e useNavigationSync consome apenas Actions estáveis", () => {
    const ctxSrc = readSrc("contexts/AiAssistantUiContext.tsx");
    expect(ctxSrc).toContain("AiAssistantUiStateContext");
    expect(ctxSrc).toContain("AiAssistantUiActionsContext");
    expect(ctxSrc).toContain("export function useAiAssistantUiActions");

    const navHookSrc = readSrc("hooks/useNavigationSync.ts");
    expect(navHookSrc).toContain("useAiAssistantUiActions");
    expect(navHookSrc).not.toMatch(/\buseAiAssistantUi\s*\(/);
  });

  it("P1-3 & dose fixa: bloqueia prescrição < 1 gota em pediatria e preserva durationDays em dose fixa", () => {
    const fixedMed: PediatricMedication = {
      id: "fixed-vit-d",
      category: "Suplemento",
      name: "Vitamina D",
      presentation: "200 UI/gota",
      concentrationMgPerMl: 0,
      standardDoseMgKg: 0,
      maxDoseMg: 0,
      unitType: "fixed",
      doseCustomLabel: "2 gotas",
      frequency: "1x ao dia",
      route: "Oral",
      observations: "Uso profilático",
      defaultDays: 30,
    };
    const fixedCalc = calculatePediatricDose(fixedMed, 8);
    expect(fixedCalc.formattedPrescriptionText).toContain("por 30 dias");

    const html = renderToStaticMarkup(
      React.createElement(PediatricCalculator, {
        darkMode: false,
        patient: { ...DEFAULT_PATIENT, name: "RN Teste", weightKg: 0.4 },
        onUpdatePatientWeight: () => {},
        onAddPrescriptionItem: () => {},
        onNavigateToPrescription: () => {},
      }),
    );
    expect(html).toContain("&lt; 1 gota");
    expect(html).toContain("Apresentação concentrada incompatível para este peso");
  });

  it("P1-8 & Atestado startDate: ScoreBicInfusionCard bloqueia peso desatualizado e atestado prioriza startDate", () => {
    const bicHtml = renderToStaticMarkup(
      React.createElement(ScoreBicInfusionCard, {
        protocol: NOREPINEPHRINE_PROTOCOL,
        patientWeightKg: 70,
        isWeightStale: true,
        weightStaleReason: "Peso registrado há mais de 30 dias",
        useGlobalWeight: true,
      }),
    );
    expect(bicHtml).toContain("Ajustar peso (esta droga)");
    expect(bicHtml).toContain("min-h-[44px]");
    expect(bicHtml).toContain("Sem peso");
    expect(bicHtml).toContain("Peso registrado há mais de 30 dias");

    const scoreDetailSrc = readSrc("components/scores/ScoreCalculatorDetailView.tsx");
    expect(scoreDetailSrc).toContain("isWeightStale={isWeightStale}");
    expect(scoreDetailSrc).toContain("weightStaleReason={weightStaleReason}");

    const cert: MedicalCertificate = {
      patientName: "Maria Silva",
      documentNumber: "123.456.789-00",
      daysOff: 2,
      startDate: "2026-12-20",
      endDate: "2026-12-21",
      date: "2026-12-17",
      periodText: "por motivo de doença",
      cid10Code: "J06.9",
      cid10Description: "Infecção aguda das vias aéreas superiores",
      includeCID: false,
      observations: "",
    };
    const certHtml = buildCertificateEditorHtml({ ...DEFAULT_PATIENT, name: "Maria Silva" }, cert);
    expect(certHtml).toContain("20/12/2026");
    expect(certHtml).not.toContain("J06.9");
  });

  it("P0-6..P0-9 & P1-9..P1-12: valida ToggleSwitch semântico, SegmentedControl refs, HospitalWard, Badge e CSS fallbacks", () => {
    const switchHtml = renderToStaticMarkup(
      React.createElement(ToggleSwitch, {
        id: "test-toggle",
        checked: true,
        onChange: () => {},
        tone: "clinical",
        ariaLabel: "Ativar modo clínico",
      }),
    );
    expect(switchHtml).toContain("var(--switch-track-clinical)");
    expect(switchHtml).toContain("dark:bg-[var(--surface-canvas)]");

    const segSrc = readSrc("components/ui/SegmentedControl.tsx");
    expect(segSrc).toContain("buttonRefs");

    const wardSrc = readSrc("components/hospital/HospitalWardModuleView.tsx");
    expect(wardSrc).not.toContain("pill-tactile-active");
    expect(wardSrc).toContain("nav-segmented-pill-active");
    expect(wardSrc).toContain("<nav");
    expect(wardSrc).toContain("<SegmentedControl");

    const editorStylesSrc = readSrc("components/editor/EditorStylesTabAndSaveModals.tsx");
    const editorDrawerSrc = readSrc("components/editor/EditorModelsAndStylesDrawer.tsx");
    expect(editorStylesSrc).not.toContain("bg-amber-600");
    expect(editorStylesSrc).not.toContain("bg-slate-600");
    expect(editorStylesSrc).not.toContain("bg-rose-700");
    expect(editorStylesSrc).toContain("badgeTone: BadgeTone");
    expect(editorDrawerSrc).toContain("<Badge tone={item.badgeTone}>");

    const workCtxSrc = readSrc("components/settings/WorkContextsTab.tsx");
    const sheetAppSrc = readSrc("components/settings/SheetAppearanceTab.tsx");
    expect(workCtxSrc).not.toMatch(/type="file"[\s\S]{0,120}className="hidden"/);
    expect(sheetAppSrc).not.toMatch(/type="file"[\s\S]{0,120}className="hidden"/);

    const acrylicCss = readSrc("styles/ai-acrylic.css");
    expect(acrylicCss).toContain("--ink-muted: oklch(0.360 0.018 248);");
    expect(acrylicCss).toContain("--ink-muted: oklch(0.920 0.004 268);");

    const visualCraftCss = readSrc("styles/visual-craft.css");
    expect(visualCraftCss).toContain("prefers-reduced-transparency: reduce");
    expect(visualCraftCss).toContain("@media print");
  });

  it("Round 2 Fixes (P1-R2-1/2 + BLOCKER-1/2 + MINOR-1..4): polaridade clara A4, CTA único no Editor, sem escrita no 1º dígito e zero re-persistência SUS", () => {
    // P1-R2-1: pinamento de polaridade clara na Folha A4 física em Dark Mode
    const a4Css = readSrc("styles/a4-and-editor.css");
    expect(a4Css).toContain(":is(.folha-a4, #printable-a4-sheet, .a4-editor-canvas)");
    expect(a4Css).toContain("--ink-clinical: oklch(0.395 0.068 186);");
    expect(a4Css).toContain("--accent-focus: oklch(0.420 0.055 248);");
    expect(a4Css).toContain("--status-danger: oklch(0.445 0.175 18);");

    // P1-R2-2: CTA único no Editor (filtros e toggles rebaixados para nav-segmented-pill-active)
    const editorDrawerSrc = readSrc("components/editor/EditorModelsAndStylesDrawer.tsx");
    expect(editorDrawerSrc.match(/btn-tactile-primary/g)?.length ?? 0).toBe(1);
    const editorToolbarSrc = readSrc("components/editor/EditorTextFormattingToolbar.tsx");
    expect(editorToolbarSrc).not.toContain("btn-tactile-primary");

    // BLOCKER-1: PediatricCalculator não chama confirmActivePediatricWeight no onChange de 1º dígito
    const pedSrc = readSrc("components/PediatricCalculator.tsx");
    const onChangeBlock = pedSrc.match(/id="peso-paciente"[\s\S]*?onBlur=/)?.[0] ?? "";
    expect(onChangeBlock).not.toContain("confirmActivePediatricWeight");
    expect(pedSrc).toContain("flushPendingTypedWeight");

    // BLOCKER-2: SusDocumentsFiller usa suppressSusPersistRef + isSusDraftPristine contra re-persistência em 2º commit
    const susSrc = readSrc("components/SusDocumentsFiller.tsx");
    expect(susSrc).toContain("suppressSusPersistRef");
    expect(susSrc).toContain("isSusDraftPristine");
    expect(
      isSusDraftPristine({
        viewMode: "list",
        selectedDocIds: [],
        susPatientExtras: EMPTY_SUS_PATIENT_EXTRAS,
        clinicOverride: {},
      }),
    ).toBe(true);
    expect(
      isSusDraftPristine({
        viewMode: "form",
        selectedDocIds: ["apac_principal"],
        susPatientExtras: EMPTY_SUS_PATIENT_EXTRAS,
        clinicOverride: {},
      }),
    ).toBe(false);

    // MINOR-1: updateSignatureDOM usa innerText sem escapeHtml duplo
    const offlineHtml = fs.readFileSync(
      path.join(REPO_ROOT, "public/formularios-sus-offline.html"),
      "utf8",
    );
    const updateSigBlock =
      offlineHtml.match(/function updateSignatureDOM\(\)[\s\S]{0,250}/)?.[0] ?? "";
    expect(updateSigBlock).not.toContain("escapeHtml(");

    // MINOR-2: formatarAtestadoWhatsAppTexto prioriza startDate sobre date
    const whatsText = formatarAtestadoWhatsAppTexto(
      {
        name: "Dra. Ana",
        crm: "12345",
        crmState: "RO",
        specialty: "Clínica Médica",
        rqe: "",
        clinicName: "",
        address: "",
        phone: "",
        email: "",
        cityState: "",
      },
      { ...DEFAULT_PATIENT, name: "Carlos Souza" },
      {
        patientName: "Carlos Souza",
        documentNumber: "123",
        daysOff: 2,
        startDate: "2026-12-22",
        endDate: "2026-12-23",
        date: "2026-12-17",
        periodText: "por motivo de doença",
        cid10Code: "J06.9",
        cid10Description: "IVAS",
        includeCID: false,
        observations: "",
      },
    );
    expect(whatsText).toContain("22/12/2026");
    expect(whatsText).not.toContain("17/12/2026");

    // MINOR-3: ScoreBicInfusionCard só mostra weightStaleReason quando isWeightStale === true
    const nonStaleZeroWeightBic = renderToStaticMarkup(
      React.createElement(ScoreBicInfusionCard, {
        protocol: NOREPINEPHRINE_PROTOCOL,
        patientWeightKg: 0,
        isWeightStale: false,
        weightStaleReason: "Motivo antigo vencido",
        useGlobalWeight: true,
      }),
    );
    expect(nonStaleZeroWeightBic).not.toContain("Motivo antigo vencido");
    expect(nonStaleZeroWeightBic).toContain("Sem peso, sem dose");
  });
});
