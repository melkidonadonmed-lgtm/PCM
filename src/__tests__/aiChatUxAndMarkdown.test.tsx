import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AiGroundingCitation, AiReasoningMode } from "../../shared/contracts/ai";
import { AiSessionPicker, AiSessionPickerMenu } from "../components/ai/AiSessionPicker";
import { ClinicalAiAssistantPanel } from "../components/ai/ClinicalAiAssistantPanel";
import { CANONICAL_MATERIAL_SYMBOLS_SUBSET } from "../components/Icon";
import { AiAssistantUiProvider } from "../contexts/AiAssistantUiContext";
import {
  createDefaultCertificate,
  createDefaultReferral,
  DEFAULT_DOCTOR,
  DEFAULT_PATIENT,
} from "../hooks/usePrescriptionSession";
import type { LocalAiSessionRecord } from "../services/db";
import { DEFAULT_LGPD_CONSENT } from "../services/lgpdConsentService";
import { SafeClinicalMarkdown } from "../utils/ai/safeMarkdown";

const mockUseClinicalAiAssistant = vi.fn();

vi.mock("../hooks/useClinicalAiAssistant", () => ({
  useClinicalAiAssistant: (...args: unknown[]) => mockUseClinicalAiAssistant(...args),
}));

interface ReactElementLike {
  type: unknown;
  props?: Record<string, unknown>;
}

function collectElements(node: React.ReactNode, acc: ReactElementLike[] = []): ReactElementLike[] {
  if (
    node == null ||
    typeof node === "boolean" ||
    typeof node === "string" ||
    typeof node === "number"
  ) {
    return acc;
  }
  if (Array.isArray(node)) {
    for (const child of node) {
      collectElements(child, acc);
    }
    return acc;
  }
  if (React.isValidElement(node)) {
    const el = node as ReactElementLike;
    acc.push(el);
    if (el.props && "children" in el.props) {
      collectElements(el.props.children as React.ReactNode, acc);
    }
  }
  return acc;
}

function makeSession(
  id: string,
  title: string,
  updatedAt: number,
  turns: LocalAiSessionRecord["turns"] = [],
): LocalAiSessionRecord {
  return {
    id,
    title,
    turns,
    createdAt: updatedAt - 60_000,
    updatedAt,
  };
}

function createMockAiState(overrides: Record<string, unknown> = {}) {
  const activeSession = makeSession(
    "sess-1",
    "Pneumonia comunitária",
    Date.UTC(2026, 11, 14, 15, 30),
    [
      {
        role: "user",
        text: "Qual a conduta para PAC ambulatorial?",
        createdAtIso: "2026-12-14T15:30:00.000Z",
      },
      {
        role: "model",
        text: "### Conduta\nIniciar **amoxicilina 500 mg** VO 8/8h por 7 dias.\n- Reavaliar em 48h",
        createdAtIso: "2026-12-14T15:30:10.000Z",
      },
    ],
  );

  return {
    state: {
      activeTab: "prescription",
      doctor: DEFAULT_DOCTOR,
      patient: DEFAULT_PATIENT,
      activeContext: null,
      prescriptionItems: [],
      selectedExams: [],
      examIndication: "",
      certificate: createDefaultCertificate(),
      referral: createDefaultReferral(),
      lgpdConsent: { ...DEFAULT_LGPD_CONSENT, aiCloudProcessing: true },
      cloudUser: {
        uid: "doc-1",
        email: "med@prescmed.br",
        displayName: "Dr. Teste",
        photoURL: null,
      },
      activeHospitalBed: null,
      pendingSusDraft: null,
      canUndoAiAction: false,
    },
    actions: {
      openLgpdModal: vi.fn(),
    },
    sessions: [
      activeSession,
      makeSession("sess-2", "Otite média pediátrica", Date.UTC(2026, 11, 13, 10, 15), []),
    ],
    activeSession,
    composerText: "",
    setComposerText: vi.fn(),
    enableGrounding: true,
    setEnableGrounding: vi.fn(),
    reasoningMode: "fast" as AiReasoningMode,
    setReasoningMode: vi.fn(),
    piiRedactionEnabled: true,
    setPiiRedactionEnabled: vi.fn(),
    isStreaming: false,
    streamStatus: null,
    groundingWarning: null,
    streamingText: "",
    streamingCards: [],
    streamingCitations: [] as AiGroundingCitation[],
    isImportingDoc: false,
    isTranscribing: false,
    isRecording: false,
    recordingSec: 0,
    entitlements: {
      planTier: "pro",
      monthlyRequestLimit: 500,
      monthlyRequestsUsed: 12,
      dailyGroundingLimit: 50,
      dailyGroundingUsed: 3,
      maxUploadBytes: 15 * 1024 * 1024,
      maxAudioSeconds: 120,
      resetAtIso: "2027-01-01T00:00:00.000Z",
    },
    errorMessage: null,
    setErrorMessage: vi.fn(),
    canRetryLastMessage: false,
    isOnline: true,
    selectSession: vi.fn(),
    deleteSession: vi.fn(),
    startNewSession: vi.fn(),
    handleClearAllSessions: vi.fn(),
    abortActiveStream: vi.fn(),
    sendMessage: vi.fn(),
    retryLastMessage: vi.fn(),
    importDocument: vi.fn(),
    toggleRecording: vi.fn(),
    cancelRecording: vi.fn(),
    ...overrides,
  };
}

describe("Task 8 — UX do Chat Nüwa: SafeClinicalMarkdown, AiSessionPicker, Análise Profunda & Selos Científicos", () => {
  beforeEach(() => {
    mockUseClinicalAiAssistant.mockReset();
  });

  describe("1. SafeClinicalMarkdown — Renderização estruturada e blindagem XSS", () => {
    it("renderiza headings, negrito, itálico, código inline, listas ordenadas/não-ordenadas, tabela Markdown e link https:// sem expor ** cru", () => {
      const md = [
        "### Conduta",
        "Prescrever **amoxicilina 500 mg** com *ajuste renal* e código `J18.9`.",
        "",
        "- Hidratação oral abundante",
        "- Reavaliação em **48 horas**",
        "",
        "1. Solicitar radiografia de tórax",
        "2. Consultar [Diretriz MS](https://www.gov.br/saude)",
        "",
        "| Fármaco | Dose |",
        "| --- | --- |",
        "| Amoxicilina | 500 mg 8/8h |",
        "| Azitromicina | 500 mg 24/24h |",
      ].join("\n");

      const html = renderToStaticMarkup(<SafeClinicalMarkdown content={md} />);

      expect(html).toContain("<h3");
      expect(html).toContain("Conduta</h3>");
      expect(html).toContain("<strong");
      expect(html).toContain("amoxicilina 500 mg</strong>");
      expect(html).toContain("<em");
      expect(html).toContain("ajuste renal</em>");
      expect(html).toContain("<code");
      expect(html).toContain("J18.9</code>");
      expect(html).not.toContain("**");
      expect(html).toContain("<ul");
      expect(html).toContain("Hidratação oral abundante</li>");
      expect(html).toContain("<ol");
      expect(html).toContain("Solicitar radiografia de tórax</li>");
      expect(html).toContain('href="https://www.gov.br/saude"');
      expect(html).toContain('target="_blank"');
      expect(html).toContain('rel="noopener noreferrer"');
      expect(html).toContain("<table");
      expect(html).toContain("<thead");
      expect(html).toContain("Fármaco</th>");
      expect(html).toContain("500 mg 8/8h</td>");
    });

    it("escapa completamente tentativas adversariais de XSS (<script>, <img onerror>, javascript:, data:, http:)", () => {
      const xssPayload = [
        "Texto clínico <script>alert(1)</script>",
        "Imagem <img onerror=alert(1)> e <img src=x onerror=alert(2)>",
        "Link malicioso [clique aqui](javascript:alert(1))",
        "Data URI [payload](data:text/html,<script>alert(1)</script>)",
        "Link inseguro [http simples](http://inseguro.example.com)",
      ].join("\n");

      const html = renderToStaticMarkup(<SafeClinicalMarkdown content={xssPayload} />);

      expect(html).not.toContain("<script>");
      expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
      expect(html).not.toContain("<img");
      expect(html).toContain("&lt;img onerror=alert(1)&gt;");
      expect(html).not.toContain("<a ");
      expect(html).not.toContain('href="javascript:');
      expect(html).not.toContain("javascript:alert");
      expect(html).not.toContain('href="data:');
      expect(html).not.toContain('href="http://');
      expect(html).toContain("clique aqui");
      expect(html).toContain("http simples");

      const src = fs.readFileSync(path.resolve(__dirname, "../utils/ai/safeMarkdown.tsx"), "utf8");
      expect(src).not.toContain("dangerouslySetInnerHTML");
    });

    it("termina sem loop infinito em marcadores parciais de streaming SSE ('- ', '1. ', '### ', '> ', '| ')", () => {
      const partialChunks = [
        "- ",
        "1. ",
        "-   \n1.   ",
        "### ",
        "###   ",
        "> ",
        "| ",
        "- Item válido\n- ",
        "1. Passo inicial\n2.   ",
        "```\nconst x = 1;",
      ];

      for (const chunk of partialChunks) {
        const html = renderToStaticMarkup(<SafeClinicalMarkdown content={chunk} />);
        expect(html).toContain("<div");
      }

      const mixedHtml = renderToStaticMarkup(
        <SafeClinicalMarkdown content={"- Item válido\n- \n1. Passo inicial\n2.   "} />,
      );
      expect(mixedHtml).toContain("Item válido</li>");
      expect(mixedHtml).toContain("Passo inicial</li>");
    });
  });

  describe("2. AiSessionPicker — Lista de sessões Dexie, seleção e exclusão individual", () => {
    it("exibe sessões salvas no Dexie com data formatada, marca sessão ativa e dispara onSelectSession e onDeleteSession", () => {
      const sessions = [
        makeSession("sess-a", "Crise asmática pediátrica", Date.UTC(2026, 11, 14, 14, 20), [
          { role: "user", text: "Salbutamol", createdAtIso: "2026-12-14T14:20:00.000Z" },
        ]),
        makeSession("sess-b", "Manejo HAS resistente", Date.UTC(2026, 11, 12, 9, 5), [
          { role: "user", text: "Losartana", createdAtIso: "2026-12-12T09:05:00.000Z" },
          { role: "model", text: "Conduta", createdAtIso: "2026-12-12T09:05:10.000Z" },
        ]),
      ];

      const onSelectSession = vi.fn();
      const onDeleteSession = vi.fn();
      const onClose = vi.fn();

      const openHtml = renderToStaticMarkup(
        <AiSessionPicker
          sessions={sessions}
          activeSessionId="sess-a"
          onSelectSession={onSelectSession}
          onDeleteSession={onDeleteSession}
          defaultOpen={true}
        />,
      );

      expect(openHtml).toContain("Crise asmática pediátrica");
      expect(openHtml).toContain("Manejo HAS resistente");
      expect(openHtml).toContain('aria-current="true"');
      expect(openHtml).toContain("min-h-[44px]");
      expect(openHtml).toMatch(/\d{2}\/\d{2}\/\d{4}/);

      // Inspecionar elementos do menu e disparar callbacks diretamente
      const menuTree = AiSessionPickerMenu({
        sessions,
        activeSessionId: "sess-a",
        onSelectSession,
        onDeleteSession,
        onClose,
      });
      const elements = collectElements(menuTree);

      const selectSessB = elements.find(
        (el) => el.type === "button" && el.props?.["data-session-select"] === "sess-b",
      );
      expect(selectSessB).toBeDefined();
      const onSelectClick = selectSessB?.props?.onClick;
      expect(typeof onSelectClick).toBe("function");
      if (typeof onSelectClick === "function") {
        (onSelectClick as () => void)();
      }
      expect(onSelectSession).toHaveBeenCalledWith("sess-b");
      expect(onClose).toHaveBeenCalledTimes(1);

      const deleteSessB = elements.find(
        (el) => el.type === "button" && el.props?.["data-session-delete"] === "sess-b",
      );
      expect(deleteSessB).toBeDefined();
      const stopPropagation = vi.fn();
      const onDeleteClick = deleteSessB?.props?.onClick;
      expect(typeof onDeleteClick).toBe("function");
      if (typeof onDeleteClick === "function") {
        (onDeleteClick as (ev: { stopPropagation: () => void }) => void)({
          stopPropagation,
        });
      }
      expect(stopPropagation).toHaveBeenCalledTimes(1);
      expect(onDeleteSession).toHaveBeenCalledWith("sess-b");
    });

    it("AiSessionPicker trata Escape sem propagar para o drawer pai", () => {
      const src = fs.readFileSync(
        path.resolve(__dirname, "../components/ai/AiSessionPicker.tsx"),
        "utf8",
      );
      expect(src).toContain("Escape");
      expect(src).toContain("stopPropagation");
      expect(src).toContain("min-h-[44px]");
    });
  });

  describe("3. ClinicalAiAssistantPanel — Toggle Análise Profunda, streamStatus, Tier 1/2 e groundingWarning", () => {
    it("exibe toggle Análise Profunda, pílula de streamStatus.label, badges Tier 1/Tier 2 e alerta de groundingWarning", () => {
      const citations: AiGroundingCitation[] = [
        {
          title: "PCDT Pneumonia Adquirida na Comunidade — MS 2026",
          url: "https://www.gov.br/saude/pcdt-pac",
          tier: "tier1_guideline",
          sourceLabel: "Ministério da Saúde",
        },
        {
          title: "NEJM Community-Acquired Pneumonia Review",
          url: "https://www.nejm.org/doi/full/10.1056/NEJMra2026",
          tier: "tier2_peer_reviewed",
          sourceLabel: "NEJM",
        },
        {
          title: "Link XSS descartado",
          url: "javascript:alert(1)",
          tier: "tier1_guideline",
        },
      ];

      mockUseClinicalAiAssistant.mockReturnValue(
        createMockAiState({
          reasoningMode: "deep",
          isStreaming: true,
          streamStatus: {
            phase: "web_search",
            label: "Consultando diretrizes oficiais...",
          },
          streamingText: "### Revisão Clínica\nAvaliar **CURB-65** antes da alta.",
          streamingCitations: citations,
          groundingWarning: {
            message: "Fontes comerciais foram filtradas para manter evidência científica.",
            filteredOutCount: 2,
          },
        }),
      );

      const html = renderToStaticMarkup(
        <AiAssistantUiProvider>
          <ClinicalAiAssistantPanel isOpen={true} onClose={vi.fn()} />
        </AiAssistantUiProvider>,
      );

      // Toggle Análise Profunda ativo
      expect(html).toContain("Análise Profunda");
      expect(html).toContain('data-testid="nuwa-deep-mode-toggle"');
      expect(html).toMatch(/data-testid="nuwa-deep-mode-toggle"[^>]*aria-pressed="true"/);
      expect(html).toMatch(/aria-pressed="true"[^>]*data-active="true"/);

      // Pílula de streamStatus.label durante streaming
      expect(html).toContain('data-testid="nuwa-stream-status-pill"');
      expect(html).toContain("Consultando diretrizes oficiais...");

      // Markdown seguro no conteúdo em streaming e turnos
      expect(html).toContain("Revisão Clínica</h3>");
      expect(html).toContain("CURB-65</strong>");
      expect(html).not.toContain("**CURB-65**");

      // Badges Tier 1 (Diretriz Oficial) e Tier 2 (Periódico Revisado)
      expect(html).toContain("Diretriz Oficial");
      expect(html).toContain("Periódico Revisado");
      expect(html).toContain('href="https://www.gov.br/saude/pcdt-pac"');
      expect(html).toContain('href="https://www.nejm.org/doi/full/10.1056/NEJMra2026"');
      expect(html).not.toContain("Link XSS descartado");
      expect(html).not.toContain("javascript:alert");

      // Alerta groundingWarning
      expect(html).toContain('data-testid="nuwa-grounding-warning"');
      expect(html).toContain("Fontes comerciais foram filtradas para manter evidência científica.");
      expect(html).toContain("2 fonte(s)");
    });

    it("mantém teto <= 600 linhas nos arquivos criados/modificados e usa apenas ícones canônicos", () => {
      const canonical = new Set<string>(CANONICAL_MATERIAL_SYMBOLS_SUBSET);
      const checkedFiles = [
        "../utils/ai/safeMarkdown.tsx",
        "../components/ai/AiSessionPicker.tsx",
        "../components/ai/AiCitationsBar.tsx",
        "../components/ai/ClinicalAiAssistantPanel.tsx",
      ];

      for (const rel of checkedFiles) {
        const fullPath = path.resolve(__dirname, rel);
        const src = fs.readFileSync(fullPath, "utf8");
        expect(src.split(/\r?\n/).length, rel).toBeLessThanOrEqual(600);
        for (const match of src.matchAll(/<Icon\s+name="([^"]+)"/g)) {
          expect(canonical.has(match[1]), `${rel}: ícone não canônico ${match[1]}`).toBe(true);
        }
      }
    });
  });
});
