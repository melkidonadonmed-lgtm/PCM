import { readFileSync } from "node:fs";
import path from "node:path";
import type { Editor } from "@tiptap/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { resolvePwaManualChunk } from "../../vite.config";
import { AiSanitaryRegimeBadges } from "../components/ai/AiPrescriptionSafetyBanners";
import { EditorTextFormattingToolbar } from "../components/editor/EditorTextFormattingToolbar";
import { htmlDoEditorMontado, isEditorReady } from "../components/editor/editorConfigAndFormatters";
import { HospitalBedChatAndSciencePanel } from "../components/hospital/HospitalBedChatAndSciencePanel";
import { normalizeNavigationTarget } from "../config/navigation";
import { cloudAuthService, formatCloudAuthErrorMessage } from "../services/cloud/cloudAuthService";
import { resolveFirebaseAuthDomain } from "../services/cloud/firebaseClient";
import { buildAnonymousClinicalContext } from "../utils/ai/clinicalContextBuilder";
import { createPiiRedactionSession } from "../utils/ai/piiRedactor";

describe("Sanitization Hardening — Editor A4, Auth/Cookies, BuildKit & PII Context", () => {
  it("bloqueia crash TypeError(null.nodes) quando editor Tiptap está destruído (schema=null) durante startTransition", () => {
    const destroyedEditor = {
      isDestroyed: true,
      schema: null,
      getHTML: () => {
        throw new TypeError("Cannot read properties of null (reading 'nodes')");
      },
      getText: () => {
        throw new TypeError("Cannot read properties of null (reading 'nodes')");
      },
      can: () => {
        throw new TypeError("Cannot read properties of null (reading 'nodes')");
      },
      isActive: () => {
        throw new TypeError("Cannot read properties of null (reading 'nodes')");
      },
    } as unknown as Editor;

    expect(isEditorReady(destroyedEditor)).toBe(false);
    expect(isEditorReady(null)).toBe(false);
    expect(isEditorReady({ isDestroyed: false, schema: { nodes: {} } })).toBe(true);
    expect(htmlDoEditorMontado(destroyedEditor as never)).toBeNull();

    const toolbarHtml = renderToStaticMarkup(
      <EditorTextFormattingToolbar
        editor={destroyedEditor}
        baseFontSize={12}
        setBaseFontSize={() => {}}
        regimesNaConsulta={[]}
        activeLoadedRecipeType="simples"
        itensPorRegime={{ simples: [], antimicrobiano: [], controle_especial: [] }}
        handleLoadActivePrescription={() => {}}
        viaLayout="1-via"
      />,
    );
    expect(toolbarHtml).toContain("Formatação de texto");
    expect(toolbarHtml).toContain('aria-disabled="true"');

    const editorViewSrc = readFileSync(
      path.resolve("src/components/DocumentEditorView.tsx"),
      "utf8",
    );
    expect(editorViewSrc).toContain("immediatelyRender: false");
    expect(editorViewSrc).toContain("const EDITOR_EXTENSIONS =");
  });

  it("resolve authDomain same-origin em precmed.web.app, protege /__/ no Workbox e preserva generatedCatalogIndex.json no Dockerfile.dockerignore", () => {
    expect(resolveFirebaseAuthDomain(undefined, "precmed.web.app")).toBe("precmed.web.app");
    expect(resolveFirebaseAuthDomain(undefined, "precmed.firebaseapp.com")).toBe(
      "precmed.firebaseapp.com",
    );
    expect(resolveFirebaseAuthDomain("custom.auth.local", "precmed.web.app")).toBe(
      "custom.auth.local",
    );
    expect(resolveFirebaseAuthDomain(undefined, "localhost")).toBe(
      "agent-md-506215.firebaseapp.com",
    );

    expect(formatCloudAuthErrorMessage({ code: "auth/missing-initial-state" })).toContain(
      "cookies",
    );
    expect(formatCloudAuthErrorMessage({ code: "auth/popup-blocked" })).toContain("popups");
    expect(formatCloudAuthErrorMessage(null)).toContain("Não foi possível concluir");

    expect(
      resolvePwaManualChunk(
        "/app/node_modules/react-dom/cjs/react-dom-server.browser.production.js",
      ),
    ).toBe("vendor-react-ssr");
    expect(resolvePwaManualChunk("/app/node_modules/react-dom/client.js")).toBe("vendor-react");

    const viteSrc = readFileSync(path.resolve("vite.config.ts"), "utf8");
    expect(viteSrc).toContain("/^\\/__\\//");

    const dockerignoreSrc = readFileSync(path.resolve("Dockerfile.dockerignore"), "utf8");
    expect(dockerignoreSrc).toContain("!server/src/data/generatedCatalogIndex.json");
  });

  it("normaliza rotas legadas via normalizeNavigationTarget e redige PII em campos livres de prescrição no contexto IA", () => {
    expect(normalizeNavigationTarget("sus")).toEqual({
      activeTab: "documents",
      documentsSubTab: "sus",
    });
    expect(normalizeNavigationTarget("protocols")).toEqual({ activeTab: "presc_comum" });
    expect(normalizeNavigationTarget("editor")).toEqual({ activeTab: "editor" });

    const pii = createPiiRedactionSession();
    const ctx = buildAnonymousClinicalContext({
      activeTab: "prescription",
      patient: {
        id: "p-1",
        name: "João Silva",
        weightKg: 70,
        weightCalcEnabled: false,
        birthDate: "1985-04-10",
        ageText: "41 anos (CPF 529.982.247-25)",
        gender: "male",
        allergies: [],
      },
      prescriptionItems: [
        {
          id: "item-1",
          name: "Amoxicilina 500 mg",
          presentation: "Enviar para joao.silva@exemplo.com",
          route: "Oral (11) 99876-5432",
          quantity: "1 caixa",
          doseCalculatedText: "CPF 529.982.247-25",
          instructions: "Tomar 1 cápsula de 8/8h por 7 dias.",
          frequencyText: "8/8h",
          scheduleInterval: "8/8h",
          scheduleTimes: ["08:00", "16:00", "00:00"],
          isContinuous: false,
        },
      ],
      selectedExams: [],
      piiSession: pii,
    });

    const serialized = JSON.stringify(ctx);
    expect(serialized).not.toContain("529.982.247-25");
    expect(serialized).not.toContain("joao.silva@exemplo.com");
    expect(serialized).not.toContain("99876-5432");
  });

  it("expõe isRestoringSession() pós-F5, botão Limpar conversa + badge Gemini Online em #hospital/ia e selo CFM 2.381/2024", () => {
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    };
    vi.stubGlobal("window", {});
    vi.stubGlobal("localStorage", mockStorage);
    try {
      expect(cloudAuthService.isRestoringSession()).toBe(false);
      store.set("prescmed_cloud_auth_active", "true");
      expect(cloudAuthService.isRestoringSession()).toBe(true);
      store.delete("prescmed_cloud_auth_active");
    } finally {
      vi.unstubAllGlobals();
    }

    const bed = {
      id: "bed-ux-1",
      wardAndBed: "110-15",
      patientNameOrInitials: "J.S.",
      stayDays: 4,
      allergiesText: "Dipirona",
      diagnosticHypotheses: ["PAC"],
      evolutions: [],
      labResults: [],
      imagingReports: [],
      scores: [],
      pendingItems: [],
      conducts: [],
      chatMessages: [
        {
          id: "m-off",
          role: "assistant" as const,
          channel: "bed_copilot" as const,
          content: "Resposta offline anterior.",
          createdAtIso: "2026-12-15T00:00:00.000Z",
          isOfflineFallback: true,
        },
        {
          id: "m-on",
          role: "assistant" as const,
          channel: "bed_copilot" as const,
          content: "Análise clínica Gemini online.",
          createdAtIso: "2026-12-15T01:00:00.000Z",
          isOfflineFallback: false,
        },
      ],
      updatedAt: Date.now(),
    };

    const html = renderToStaticMarkup(
      <HospitalBedChatAndSciencePanel
        allBeds={[bed as never]}
        activeBed={bed as never}
        onSelectBed={() => {}}
        onUpdateBed={() => {}}
      />,
    );
    expect(html).toContain("Limpar conversa");
    expect(html).toContain("Modo Offline / Local");
    expect(html).toContain("Gemini Online");

    const cardsSrc = readFileSync(path.resolve("src/components/ai/AiAssistantCards.tsx"), "utf8");
    expect(cardsSrc).toContain("Sigilo CFM 2.381/2024 (Sem CID)");

    const simplesBadgeHtml = renderToStaticMarkup(
      <AiSanitaryRegimeBadges hasSimples hasControleEspecial={false} hasAntimicrobiano={false} />,
    );
    expect(simplesBadgeHtml).toContain("Receita Simples • 1 via");

    const b1WarningHtml = renderToStaticMarkup(
      <AiSanitaryRegimeBadges
        hasControleEspecial
        hasAntimicrobiano={false}
        notificationWarnings={[
          {
            medName: "Clonazepam 2 mg",
            description: "Notificação de Receita B (azul) — Lista B1",
          },
        ]}
      />,
    );
    expect(b1WarningHtml).toContain("no-print");
    expect(b1WarningHtml).toContain("Clonazepam 2 mg");
    expect(b1WarningHtml).toContain("Lista B1");
  });
});
