import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ConsultationReadinessBar } from "../components/bento/ConsultationReadinessBar";
import { ConfirmationModal } from "../components/ConfirmationModal";
import { ContextSwitcher } from "../components/ContextSwitcher";
import { DoctorProfileModal } from "../components/DoctorProfileModal";
import { Header } from "../components/Header";
import { Icon, resolveIconName } from "../components/Icon";
import { MobileBottomNav } from "../components/MobileBottomNav";
import { PatientModal } from "../components/PatientModal";
import { PediatricCalculator } from "../components/PediatricCalculator";
import { Sidebar } from "../components/Sidebar";
import { PRESCMED_TOKENS } from "../config/tokens";
import { isBenignPopupAuthError } from "../services/cloud/cloudAuthService";
import type { DoctorProfile, Patient, WorkContext } from "../types";

const mockContext: WorkContext = {
  id: "ctx-sus",
  name: "UBS Vila Mariana",
  sphere: "municipal",
  clinicName: "Secretaria Municipal de Saúde",
  clinicAddress: "Rua Domingos de Morais, 100",
  cnes: "1234567",
  logoAlignment: "left",
  watermarkType: "sus_double",
  doctorCredentials: {
    crm: "123456",
    uf: "SP",
    specialty: "Clínica Médica",
  },
  documentFormatting: {
    headerType: "standard",
    prescriptionViaCount: 1,
    showCnesOnHeader: true,
    referralModel: "sus_regulation",
    examHeaderTitle: "SOLICITAÇÃO DE EXAMES",
  },
  createdAt: 1700000000000,
  updatedAt: 1700000000000,
};

const emptyDoctor: DoctorProfile = {
  name: "",
  crm: "",
  crmState: "SP",
  specialty: "",
  clinicName: "",
  address: "",
  cityState: "",
  phone: "",
  email: "",
  showSignature: true,
};

const emptyPatient: Patient = {
  id: "pat-empty",
  name: "",
  weightKg: 0,
  gender: "other",
  allergies: [],
};

describe("Design Interface Médica Minimalista (v3.0.0) — Regressão Mobile & Precisão Clínica", () => {
  it("resolve aliases clínicos críticos (sus, guias_sus, verified) e blinda o container do ícone com overflow-hidden", () => {
    expect(resolveIconName("sus")).toBe("local_hospital");
    expect(resolveIconName("guias_sus")).toBe("clinical_notes");
    expect(resolveIconName("verified")).toBe("verified_user");
    expect(resolveIconName("arrow_downward")).toBe("expand_more");

    const html = renderToStaticMarkup(<Icon name="sus" size="xs" />);
    expect(html).toContain("local_hospital");
    expect(html).toContain("overflow-hidden");
  });

  it("mantém contraste escuro nos seletores institucionais (ContextSwitcher) dentro da Sidebar Navy", () => {
    const html = renderToStaticMarkup(
      <ContextSwitcher
        contexts={[mockContext]}
        activeContext={mockContext}
        onSwitchContext={vi.fn()}
      />,
    );
    expect(html).toContain("bg-[var(--sidebar-chip-bg)]");
    expect(html).toContain("text-[var(--sidebar-text-primary)]");
    expect(html).toContain("Local de Atuação");
  });

  it("exibe os 5 destinos no MobileBottomNav sem truncamento artificial max-w-16", () => {
    const html = renderToStaticMarkup(
      <MobileBottomNav
        activeTab="prescription"
        onSelectTab={vi.fn()}
        prescriptionCount={2}
        selectedExamsCount={1}
        patientWeight={18}
        onOpenMenu={vi.fn()}
      />,
    );
    expect(html).not.toContain("max-w-16");
    expect(html).toContain("whitespace-nowrap");
    expect(html).toContain("Documentos");
    expect(html).toContain('id="mobile-nav-hospital"');
    expect(html).toContain("Hospitalar");
    expect(html).not.toContain('id="mobile-nav-pediatric_calc"');
  });

  it("renderiza badges de categoria na Calculadora Pediátrica em linha única (inline-flex whitespace-nowrap) e controles compactos de peso", () => {
    const html = renderToStaticMarkup(
      <PediatricCalculator
        darkMode={false}
        patient={{ ...emptyPatient, name: "Lucas", weightKg: 15 }}
        onUpdatePatientWeight={vi.fn()}
        onAddPrescriptionItem={vi.fn()}
        onNavigateToPrescription={vi.fn()}
      />,
    );
    expect(html).toContain("inline-flex items-center whitespace-nowrap");
    expect(html).toContain("scrollbar-none");
  });

  it("oculta o atalho de teclado Ctrl+K em telas mobile na ConsultationReadinessBar", () => {
    const html = renderToStaticMarkup(
      <ConsultationReadinessBar
        doctor={emptyDoctor}
        patient={emptyPatient}
        prescriptionCount={0}
        documentsCount={0}
        onOpenDoctorModal={vi.fn()}
        onOpenPatientModal={vi.fn()}
        onOpenCommandPalette={vi.fn()}
      />,
    );
    expect(html).toContain("hidden sm:inline-flex");
    expect(html).toContain("Ctrl+K");
  });

  it("aplica otimização de composição cromática no tema escuro (Regra 60-30-10, elevação modal-content e tokens OKLCH)", () => {
    expect(PRESCMED_TOKENS.cssVars.surfaceHover).toBe("var(--surface-hover)");
    expect(PRESCMED_TOKENS.cssVars.surfaceModal).toBe("var(--surface-modal)");
    expect(PRESCMED_TOKENS.cssVars.textSecondary).toBe("var(--text-secondary)");
    expect(PRESCMED_TOKENS.cssVars.oklchPrimary).toBe("var(--oklch-primary)");
    expect(PRESCMED_TOKENS.cssVars.oklchPrimaryHover).toBe("var(--oklch-primary-hover)");

    const sidebarDarkHtml = renderToStaticMarkup(
      <Sidebar
        darkMode={true}
        activeTab="prescription"
        onSelectTab={vi.fn()}
        isOpen={true}
        onToggleOpen={vi.fn()}
        doctor={emptyDoctor}
        patient={emptyPatient}
      />,
    );
    expect(sidebarDarkHtml).toContain("panel-navy");
    expect(sidebarDarkHtml).not.toContain("#1E293B");

    const confirmHtml = renderToStaticMarkup(
      <ConfirmationModal
        isOpen={true}
        title="Confirmar ação"
        description="Descrição secundária legível"
        darkMode={true}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(confirmHtml).toContain("modal-content");
    expect(confirmHtml).toContain("text-[var(--text-main)]");
    expect(confirmHtml).toContain("text-[var(--text-secondary)]");

    const patientModalHtml = renderToStaticMarkup(
      <PatientModal
        darkMode={true}
        patient={emptyPatient}
        onSavePatient={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(patientModalHtml).toContain("modal-content");

    const doctorModalHtml = renderToStaticMarkup(
      <DoctorProfileModal
        darkMode={true}
        doctor={emptyDoctor}
        onSaveDoctor={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(doctorModalHtml).toContain("modal-content");
    expect(doctorModalHtml).not.toContain("#0E1420");
  });

  it("aplica otimização de Tema Claro e Escuro (hierarquia tipográfica, glassmorphism 80% no Header, arredondamento em .card-surface, filtro anti-glare fora do A4 e COOP/Auth popup)", () => {
    expect(PRESCMED_TOKENS.cssVars.bgMain).toBe("var(--bg-main)");
    expect(PRESCMED_TOKENS.cssVars.textTitle).toBe("var(--text-title)");
    expect(PRESCMED_TOKENS.cssVars.textBody).toBe("var(--text-body)");

    const headerHtml = renderToStaticMarkup(
      <Header
        darkMode={false}
        onToggleDarkMode={vi.fn()}
        onToggleSidebar={vi.fn()}
        activeTab="prescription"
      />,
    );
    expect(headerHtml).toContain("bg-[var(--surface-card)]");
    expect(headerHtml).not.toContain("backdrop-blur-md");

    const indexCss = fs.readFileSync(path.resolve(__dirname, "../index.css"), "utf8");
    expect(indexCss).toContain("--surface-canvas: oklch(0.962 0.006 248);");
    expect(indexCss).toContain("--bg-main: var(--surface-canvas);");
    expect(indexCss).toContain("--text-title: var(--ink-primary);");
    expect(indexCss).toContain("--text-body: var(--ink-secondary);");
    expect(indexCss).toContain("--text-muted: var(--ink-muted);");
    expect(indexCss).toContain("line-height: 1.55;");
    expect(indexCss).toContain(
      ".dark img:not(:is(.a4-editor-canvas, #printable-a4-sheet, .folha-a4, #pcm-print-root) *)",
    );

    const nginxHeaders = fs.readFileSync(
      path.resolve(__dirname, "../../nginx-security-headers.conf"),
      "utf8",
    );
    expect(nginxHeaders).toContain('Cross-Origin-Opener-Policy "same-origin-allow-popups"');

    expect(isBenignPopupAuthError({ code: "auth/popup-closed-by-user" })).toBe(true);
    expect(isBenignPopupAuthError({ code: "auth/cancelled-popup-request" })).toBe(true);
    expect(isBenignPopupAuthError({ code: "auth/invalid-credential" })).toBe(false);
    expect(isBenignPopupAuthError(null)).toBe(false);
  });

  it("valida o contrato arquitetural DESIGN.md v8.0.0 (9 Eixos SSOT, Tokens em 3 Camadas OKLCH, Elevação em 3 Níveis e Adendos A–I)", () => {
    expect(PRESCMED_TOKENS.designMdVersion).toBe("8.0.0");
    expect(PRESCMED_TOKENS.complexityTier).toBe("tier_2_spa_feature_driven");
    expect(PRESCMED_TOKENS.spatialArchetypes).toContain("workbench_split_view");
    expect(PRESCMED_TOKENS.spatialArchetypes).toContain("folha_vetorial_impressao_a4");
    expect(PRESCMED_TOKENS.cssVars.elevationLow).toBe("var(--elevation-low)");
    expect(PRESCMED_TOKENS.cssVars.elevationMedium).toBe("var(--elevation-medium)");
    expect(PRESCMED_TOKENS.cssVars.elevationHigh).toBe("var(--elevation-high)");

    const designMd = fs.readFileSync(path.resolve(__dirname, "../../DESIGN.md"), "utf8");
    expect(designMd).toContain("design-md v8.0.0");
    expect(designMd).toContain("tier_2_spa_feature_driven");
    expect(designMd).toContain(":root.dark");
    expect(designMd).not.toMatch(/:\s*light-dark\(/);
    expect(designMd).toContain("color-mix(in oklab");
    expect(designMd).toContain("--elevation-low");
    expect(designMd).toContain("--elevation-medium");
    expect(designMd).toContain("--elevation-high");
    expect(designMd).toContain("@container cardComponent");
    expect(designMd).toContain("8.1. Adendo A");
    expect(designMd).toContain("8.9. Adendo I");
    expect(designMd).toContain("9. Matriz de Decisão Rápida de Arquitetura Visual");

    const globalsCss = fs.readFileSync(path.resolve(__dirname, "../styles/globals.css"), "utf8");
    expect(globalsCss).toContain("--primitive-navy-700");
    expect(globalsCss).toContain("--shadow-elevation-1");
    expect(globalsCss).toContain("--shadow-elevation-2");
    expect(globalsCss).toContain("--shadow-elevation-3");
    expect(globalsCss).toContain("--elevation-low");
    expect(globalsCss).toContain(".breadcrumbsList");
    expect(globalsCss).toContain(".cq-card");
    expect(globalsCss).toContain("container-type: inline-size;");
    expect(globalsCss).toContain(".posology-cq-grid");
    expect(PRESCMED_TOKENS.colors.primary).toBe("#243447");
    expect(PRESCMED_TOKENS.colors.clinical).toBe("#115E59");
  });

  it("impõe inputs rebaixados acetinados SC 1.4.11 >= 3:1, Obsidiana Acetinada monocromática no Dark Mode, skip-link e isolamento A4 em forced-colors/PDF", () => {
    const indexCss = fs.readFileSync(path.resolve(__dirname, "../index.css"), "utf8");
    const globalsCss = fs.readFileSync(path.resolve(__dirname, "../styles/globals.css"), "utf8");
    const darkThemeCss = fs.readFileSync(
      path.resolve(__dirname, "../styles/dark-theme.css"),
      "utf8",
    );
    const satinSurfaceCss = fs.readFileSync(
      path.resolve(__dirname, "../styles/satin-surface.css"),
      "utf8",
    );
    const tactileCss = fs.readFileSync(
      path.resolve(__dirname, "../styles/tactile-components.css"),
      "utf8",
    );
    const a4EditorCss = fs.readFileSync(
      path.resolve(__dirname, "../styles/a4-and-editor.css"),
      "utf8",
    );
    const pdfExportSrc = fs.readFileSync(
      path.resolve(__dirname, "../utils/renderSheetToPdf.ts"),
      "utf8",
    );
    const appSrc = fs.readFileSync(path.resolve(__dirname, "../App.tsx"), "utf8");
    const workspaceSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/layout/AppWorkspaceAndModals.tsx"),
      "utf8",
    );

    // Positivos: Satin Obsidian, SC 1.4.11 >= 3:1, platina monocromática no Dark, inputs rebaixados, skip-link e isolamento A4/PDF
    expect(indexCss).toContain("--border-control: oklch(0.575 0.020 248);");
    expect(indexCss).toContain("--ink-accent: oklch(0.300 0.036 248);");
    expect(darkThemeCss).toContain("--surface-canvas: oklch(0.155 0.004 268);");
    expect(darkThemeCss).toContain("--surface-card: oklch(0.188 0.005 268);");
    expect(darkThemeCss).toContain("--surface-card-lit: oklch(0.222 0.006 268);");
    expect(darkThemeCss).toContain("--border-control: oklch(0.540 0.008 268);");
    expect(darkThemeCss).toContain("--ink-accent: oklch(0.935 0.005 265);");
    expect(darkThemeCss).toContain("--ink-clinical: oklch(0.945 0.005 265);");
    expect(darkThemeCss).toContain("--surface-modal: var(--surface-card-lit);");
    expect(satinSurfaceCss).toContain("--surface-input-recessed: var(--satin-recessed);");
    expect(tactileCss).toContain("background-color: var(--surface-input-recessed);");
    expect(a4EditorCss).toContain("background-color: var(--surface-input-recessed);");
    expect(pdfExportSrc).toContain('setAttribute("data-mode", "light")');
    expect(pdfExportSrc).toContain('setAttribute("data-fx", "reduced")');
    expect(globalsCss).toContain("color: var(--ink-accent);");
    expect(globalsCss).toContain(".skip-link");
    expect(globalsCss).toContain("@media (prefers-reduced-transparency: reduce)");
    expect(globalsCss).toContain("@media (forced-colors: active)");
    expect(globalsCss).toContain("forced-color-adjust: none;");
    expect(appSrc).toContain('href="#conteudo-principal"');
    expect(workspaceSrc).toContain('id="conteudo-principal"');

    // Adversariais (rejeição determinística de regressões de entalhe lateral e croma azul/verde legado)
    expect(a4EditorCss).not.toMatch(
      /:placeholder-shown\s*\{\s*background-color:\s*var\(--surface-inset\)/,
    );
    expect(tactileCss).not.toContain("--accent-sky-dark");
    expect(tactileCss).not.toContain(".groove-divider");
    expect(globalsCss).not.toContain(".sidebar-active-bar");
    expect(globalsCss).not.toMatch(
      /\.breadcrumbsList\s+a\[aria-current="page"\][\s\S]{0,120}color:\s*var\(--brand-primary\)/,
    );
  });
});
