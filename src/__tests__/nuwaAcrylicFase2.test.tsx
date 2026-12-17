import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ClinicalAiAssistantPanel } from "../components/ai/ClinicalAiAssistantPanel";
import { Header } from "../components/Header";
import { CommandPaletteModal } from "../components/layout/CommandPaletteModal";
import { AiToastSlot } from "../components/ui/AiToastSlot";
import { AI_BRAND } from "../config/aiBrand";
import { ClinicalSessionProvider } from "../contexts/ClinicalSessionContext";
import {
  createDefaultCertificate,
  createDefaultReferral,
  DEFAULT_DOCTOR,
  DEFAULT_PATIENT,
} from "../hooks/usePrescriptionSession";
import { DEFAULT_LGPD_CONSENT } from "../services/lgpdConsentService";

describe("Fase 2 — Contexto Nüwa, Gatilho na Topbar, Acrílico Lazy & Toasts Unificados", () => {
  it("Header renderiza #btn-header-nuwa-ai sem utilitário Tailwind backdrop-blur e com aria-controls do painel Nüwa", () => {
    const headerHtml = renderToStaticMarkup(
      <Header
        darkMode={false}
        onToggleDarkMode={vi.fn()}
        onGoHome={vi.fn()}
        onToggleSidebar={vi.fn()}
        isSidebarOpen={true}
        activeTab="prescription"
        onSelectTab={vi.fn()}
        onOpenCommandPalette={vi.fn()}
        onOpenLgpdModal={vi.fn()}
      />,
    );

    expect(headerHtml).toContain('id="btn-header-nuwa-ai"');
    expect(headerHtml).toContain(`aria-controls="${AI_BRAND.panelId}"`);
    expect(headerHtml).toContain('aria-expanded="false"');
    expect(headerHtml).toContain(AI_BRAND.name);
    expect(headerHtml).toContain("Alt+N");
    expect(headerHtml).not.toContain("backdrop-blur");
    expect(headerHtml).not.toContain("focus-visible:outline-none");
  });

  it("CommandPaletteModal inclui Alt+N após Alt+1..7 preservando ordem crescente", () => {
    const paletteHtml = renderToStaticMarkup(
      <CommandPaletteModal
        isOpen={true}
        onClose={vi.fn()}
        onSelectTab={vi.fn()}
        onSelectScore={vi.fn()}
        onSelectSusDoc={vi.fn()}
        onUsarMedicamento={vi.fn()}
        onOpenPatientModal={vi.fn()}
        onOpenDoctorModal={vi.fn()}
      />,
    );

    expect(paletteHtml).toContain(AI_BRAND.fullTitle);
    const alt7Idx = paletteHtml.indexOf("Alt+7");
    const altNIdx = paletteHtml.indexOf("Alt+N");
    expect(alt7Idx).toBeGreaterThan(-1);
    expect(altNIdx).toBeGreaterThan(alt7Idx);
  });

  it("ai-acrylic.css usa tokens OKLCH puros com fallbacks de acessibilidade e fica fora de src/index.css", () => {
    const acrylicCss = fs.readFileSync(path.resolve(__dirname, "../styles/ai-acrylic.css"), "utf8");
    const indexCss = fs.readFileSync(path.resolve(__dirname, "../index.css"), "utf8");

    expect(indexCss).not.toContain("ai-acrylic");
    expect(acrylicCss).not.toMatch(/rgba\(\s*0\s*,\s*0\s*,\s*0/i);
    expect(acrylicCss).not.toMatch(/oklch\(\s*0\s+0\s+0/i);
    expect(acrylicCss).toContain("mask-composite: exclude");
    expect(acrylicCss).toContain("-webkit-mask-composite: xor");
    expect(acrylicCss).toContain("@supports not ((mask-composite: exclude)");
    expect(acrylicCss).toContain("@supports not ((backdrop-filter: blur(1px))");
    expect(acrylicCss).toContain("@media (prefers-reduced-transparency: reduce)");
    expect(acrylicCss).toContain(':root[data-fx="reduced"]');
    expect(acrylicCss).toContain("@media (prefers-contrast: more)");
    expect(acrylicCss).toContain("@media (forced-colors: active)");
    expect(acrylicCss).toContain("@media (pointer: coarse)");
    expect(acrylicCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(acrylicCss.split(/\r?\n/).length).toBeLessThanOrEqual(220);
  });

  it("todos os 4 emissores de Toast usam .ai-toast + data-ai-open (via AiToastSlot sem re-render da FolhaA4) e não sobram menções antigas a Copiloto IA", () => {
    const slotHtml = renderToStaticMarkup(
      <AiToastSlot role="status" ariaLive="polite">
        <span>Salvo</span>
      </AiToastSlot>,
    );
    expect(slotHtml).toContain("ai-toast");
    expect(slotHtml).toContain("no-print");
    expect(slotHtml).toContain('data-ai-open="false"');

    const overlaysSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/layout/AppGlobalModalsAndOverlays.tsx"),
      "utf8",
    );
    const nuwaHostSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/layout/NuwaOverlayAndToastHost.tsx"),
      "utf8",
    );
    expect(nuwaHostSrc).toContain("ai-toast");
    expect(nuwaHostSrc).toContain("data-ai-open");
    expect(overlaysSrc).not.toContain("Copiloto");
    expect(nuwaHostSrc).not.toContain("Copiloto");

    const leafToastFiles = [
      "../components/DocumentEditorView.tsx",
      "../components/PrescriptionBuilder.tsx",
      "../components/SusDocumentsFiller.tsx",
    ];
    for (const rel of leafToastFiles) {
      const src = fs.readFileSync(path.resolve(__dirname, rel), "utf8");
      expect(src, rel).toContain("<AiToastSlot");
      expect(src, rel).not.toContain("useAiAssistantUi");
      expect(src, rel).not.toContain("Copiloto");
    }

    const cardsSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/ai/AiAssistantCards.tsx"),
      "utf8",
    );
    const panelSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/ai/ClinicalAiAssistantPanel.tsx"),
      "utf8",
    );
    expect(cardsSrc).toContain("AI_BRAND.name");
    expect(cardsSrc).not.toContain("Copiloto");
    expect(panelSrc).not.toContain("Copiloto");
    expect(panelSrc.toLowerCase()).not.toContain("copiloto");
    expect(panelSrc).toContain("lg:bottom-0");
    expect(panelSrc).toContain("lg:bottom-4");
    expect(panelSrc).toContain("touch-target btn-tactile-icon");
    // Apenas <textarea> usa surface-ai-recessed
    expect(panelSrc.match(/surface-ai-recessed/g)?.length).toBe(1);

    const headerSrc = fs.readFileSync(path.resolve(__dirname, "../components/Header.tsx"), "utf8");
    expect(headerSrc).toContain("bg-none bg-[var(--surface-clinical-subtle)]");
  });

  it("ClinicalAiAssistantPanel usa ícone mic canônico, backdrop/scroll-lock no drawer, botão Entrar com Google e preserva rascunho ao minimizar", () => {
    const unauthHtml = renderToStaticMarkup(
      React.createElement(
        ClinicalSessionProvider,
        {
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
            lgpdConsent: { ...DEFAULT_LGPD_CONSENT, aiCloudProcessing: false },
            cloudUser: null,
            activeHospitalBed: null,
            pendingSusDraft: null,
            canUndoAiAction: false,
          },
          actions: {
            setPatient: () => {},
            setPrescriptionItems: () => {},
            addPrescriptionItems: () => {},
            replacePrescriptionItems: () => {},
            updatePrescriptionItems: () => {},
            removePrescriptionItems: () => {},
            setSelectedExams: () => {},
            mergeExams: () => {},
            setExamIndication: () => {},
            setCertificate: () => {},
            setReferral: () => {},
            applySusFormDraft: () => {},
            consumePendingSusDraft: () => {},
            applyHospitalBedAction: () => {},
            openScoreCalculator: () => {},
            setActiveEditorSnapshot: () => {},
            getActiveEditorSnapshot: () => null,
            undoLastAiAction: () => {},
            selectTab: () => {},
            navigateToPrint: () => {},
            navigateToEditor: () => {},
            navigateToEditorWithHtml: () => {},
            openLgpdModal: () => {},
            showToast: () => {},
            startNewConsultation: () => {},
          },
        },
        React.createElement(ClinicalAiAssistantPanel, { isOpen: true, onClose: () => {} }),
      ),
    );

    expect(unauthHtml).toContain('data-testid="nuwa-drawer-backdrop"');
    expect(unauthHtml).toContain("overscroll-contain");
    expect(unauthHtml).toContain("Entrar com Google");
    expect(unauthHtml).toContain(">mic<");
    expect(unauthHtml).not.toContain(">clinical_notes<");
    expect(unauthHtml).toMatch(/<textarea[^>]*>.*<\/textarea>/s);
    // <textarea> não fica travado (sem disabled) quando falta login/LGPD, permitindo digitar antes de conectar
    expect(unauthHtml).not.toMatch(/<textarea[^>]*\sdisabled(?:=|\s|>)/);

    const panelSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/ai/ClinicalAiAssistantPanel.tsx"),
      "utf8",
    );
    const composerSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/ui/ChatComposerBox.tsx"),
      "utf8",
    );
    expect(panelSrc).toContain("pointerdown");
    expect(panelSrc).toContain("document.body.style.overflow");
    expect(panelSrc).toContain("<ChatComposerBox");
    expect(composerSrc).toContain("stop_circle");
    expect(composerSrc).toContain("tactile-dropdown");
    expect(panelSrc).toContain("retryLastMessage");

    const nuwaHostSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/layout/NuwaOverlayAndToastHost.tsx"),
      "utf8",
    );
    expect(nuwaHostSrc).toContain("hasOpenedAi");
  });
});
