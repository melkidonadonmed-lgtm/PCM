import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ClinicalDocumentsHub } from "../components/ClinicalDocumentsHub";
import { HospitalEvolutionFormPanel } from "../components/hospital/HospitalEvolutionFormPanel";
import { HospitalWardModuleView } from "../components/hospital/HospitalWardModuleView";
import { Icon } from "../components/Icon";
import { PrescriptionsAndProtocolsView } from "../components/PrescriptionsAndProtocolsView";
import { PrescribedItemsList } from "../components/prescription/PrescribedItemsList";
import { ScoreboardModuleView } from "../components/scores/ScoreboardModuleView";
import { Badge, type BadgeTone } from "../components/ui/Badge";
import { IconMedallion } from "../components/ui/IconMedallion";
import { PRESCMED_TOKENS } from "../config/tokens";
import { UNIFIED_CLINICAL_PROTOCOLS } from "../data/protocols";
import type {
  DoctorProfile,
  MedicalCertificate,
  MedicalReferral,
  Patient,
  PrescriptionItem,
} from "../types";
import { DEFAULT_HOSPITAL_BEDS_SEED } from "../utils/hospital/hospitalMultimodalIngestor";
import {
  getDefaultSelectedMedicationIds,
  protocolMedicationKey,
} from "../utils/protocolPrescriptionBuilder";

const SRC_ROOT = path.resolve(__dirname, "..");
const REPO_ROOT = path.resolve(SRC_ROOT, "..");

function walkFiles(dir: string, exts: readonly string[]): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

const sampleDoctor: DoctorProfile = {
  name: "Dra. Helena Vasconcelos",
  crm: "123456",
  crmState: "SP",
  specialty: "Clínica Médica",
  clinicName: "Hospital Central",
  address: "Av. Paulista, 1000",
  cityState: "São Paulo - SP",
  phone: "(11) 3000-0000",
  email: "helena@prescmed.local",
  showSignature: true,
};

const samplePatient: Patient = {
  id: "pat-audit-1",
  name: "Carlos Eduardo Almeida",
  weightKg: 72,
  ageText: "54 anos",
  gender: "male",
  allergies: [],
};

const sampleCertificate: MedicalCertificate = {
  patientName: samplePatient.name,
  documentNumber: "123.456.789-00",
  daysOff: 3,
  startDate: "2026-11-30",
  endDate: "2026-12-02",
  periodText: "por motivo de saúde",
  includeCID: false,
  cid10Code: "",
  cid10Description: "",
  observations: "Repouso clínico",
};

const sampleReferral: MedicalReferral = {
  patientName: samplePatient.name,
  documentNumber: "123.456.789-00",
  destinationSpecialty: "Cardiologia",
  reason: "Avaliação ambulatorial",
  clinicalSummary: "HAS compensada em acompanhamento.",
  relevantExams: "ECG normal",
  hypothesisCID: "I10",
  priority: "eletivo",
};

const simpleRxItem: PrescriptionItem = {
  id: "rx-audit-1",
  name: "Dipirona Sódica 500 mg",
  presentation: "Comprimido",
  route: "Oral",
  quantity: "1 caixa",
  doseCalculatedText: "1 comprimido",
  frequencyText: "de 6 em 6 horas se dor ou febre",
  scheduleInterval: "6/6h",
  scheduleTimes: ["06:00", "12:00", "18:00", "00:00"],
  durationDays: 5,
  instructions: "Tomar 1 comprimido VO de 6/6h se dor ou febre.",
  isContinuous: false,
  isSpecialControl: false,
  regimeReceita: "simples",
};

describe("Visual Craft Layer (5 Eixos) & Token Contract Audit", () => {
  it("valida --in-oklab, máscaras horizontais, visual-craft.css, dark-theme.css, forced-colors, scrollbar fallback e PRESCMED_TOKENS", () => {
    const readCss = (rel: string) => fs.readFileSync(path.join(SRC_ROOT, rel), "utf8");
    const indexCss = readCss("index.css");
    const globalsCss = readCss("styles/globals.css");
    const darkThemeCss = readCss("styles/dark-theme.css");
    const tactileCss = readCss("styles/tactile-components.css");
    const satinCss = readCss("styles/satin-controls.css");
    const visualCraftCss = readCss("styles/visual-craft.css");
    const satinSurfaceCss = readCss("styles/satin-surface.css");
    const a4EditorCss = readCss("styles/a4-and-editor.css");

    expect(a4EditorCss).toContain(".folha-a4-shadow");
    expect(globalsCss).toContain("--in-oklab: ;");
    expect(globalsCss).toContain("@supports (background: linear-gradient(in oklab, white, black))");
    expect(globalsCss).toContain("--in-oklab: in oklab;");

    for (const cssContent of [
      indexCss,
      globalsCss,
      tactileCss,
      satinCss,
      visualCraftCss,
      satinSurfaceCss,
    ]) {
      const gradients180 = cssContent.match(/linear-gradient\(\s*180deg[^)]*\)/g) ?? [];
      expect(gradients180.length).toBeGreaterThan(0);
      for (const grad of gradients180) {
        expect(grad).toContain("var(--in-oklab)");
      }
    }

    const scrollMasks = tactileCss.match(/mask-image:\s*linear-gradient\([^;]+;/g) ?? [];
    expect(scrollMasks.length).toBe(4);
    for (const mask of scrollMasks) {
      expect(mask).toContain("linear-gradient(to right,");
      expect(mask).not.toContain("180deg");
    }

    const lightBlock = visualCraftCss.match(/:root\s*\{[\s\S]*?\n\s*\}/)?.[0] ?? "";
    const darkBlock =
      visualCraftCss.match(
        /:root\.dark,\s*\.dark:is\(\.dark\),\s*:root\[data-mode="dark"\],\s*\[data-theme="dark"\]:is\(\[data-theme="dark"\]\)\s*\{[\s\S]*?\n\s*\}/,
      )?.[0] ?? "";
    const requiredVisualCraftTokens = [
      "--panel-border",
      "--control-border",
      "--surface-recessed",
      "--icon-primary",
      "--icon-secondary",
      "--icon-muted",
      "--icon-clinical",
      "--icon-accent",
      "--icon-info",
      "--icon-warning",
      "--icon-danger",
      "--icon-sun",
      "--icon-on-navy",
      "--icon-on-navy-active",
      "--status-dot-clinical",
      "--status-dot-info",
    ];
    for (const token of requiredVisualCraftTokens) {
      expect(lightBlock).toContain(`${token}:`);
      expect(darkBlock).toContain(`${token}:`);
    }
    expect(visualCraftCss).toContain(".card-surface");
    expect(visualCraftCss).toContain(":not(.bg-transparent)");
    expect(visualCraftCss).toContain(".tactile-card-interactive:not(.bg-transparent)");
    expect(visualCraftCss).toContain(".icon-medallion");
    expect(visualCraftCss).toContain(".nav-segmented-tray");

    expect(darkThemeCss).toContain("--ink-warning:");
    expect(darkThemeCss).toContain("--color-warning: var(--ink-warning);");
    expect(darkThemeCss).toContain("--btn-primary-active:");
    expect(darkThemeCss).toContain("--scrollbar-thumb: oklch(0.620 0.006 268 / 0.62);");
    expect(darkThemeCss).toContain("--accent-rose-subtle: oklch(0.208 0.036 18);");
    expect(darkThemeCss).toContain("--accent-amber-subtle: oklch(0.215 0.026 74);");
    expect(darkThemeCss).toMatch(
      /--shadow-elevation-1:[\s\S]*0 1px 2px oklch\(0\.08 0\.008 268 \/ 0\.56\)/,
    );
    expect(darkThemeCss).not.toContain("oklch(0 0 0 /");
    expect(visualCraftCss).not.toMatch(/\.nav-segmented-tray[\s\S]{0,120}--bench-recess-shadow/);

    expect(satinSurfaceCss).toContain("feTurbulence");
    expect(satinSurfaceCss).toContain('data-fx="reduced"');
    expect(satinSurfaceCss).toContain("prefers-reduced-transparency");
    expect(satinSurfaceCss).toContain("forced-colors: active");
    expect(satinSurfaceCss).not.toContain("prefers-color-scheme: dark");

    expect(globalsCss).toMatch(
      /@media \(forced-colors: active\)\s*\{[\s\S]*:focus-visible\s*\{\s*outline:\s*2px solid Highlight;/,
    );
    expect(tactileCss).toMatch(
      /@supports not \(scrollbar-color: auto\)\s*\{\s*:root,\s*\.custom-scrollbar/,
    );

    expect(PRESCMED_TOKENS.colors.neutral).toBe("#F2F4F8");
    expect(PRESCMED_TOKENS.colors.obsidian).toBe("#0B0C0E");
    expect(PRESCMED_TOKENS.radii).toEqual({
      badge: "6px",
      sm: "6px",
      control: "10px",
      md: "10px",
      card: "16px",
      lg: "16px",
      full: "9999px",
    });
    expect(PRESCMED_TOKENS.cssVars.inOklab).toBe("var(--in-oklab)");
    expect(PRESCMED_TOKENS.cssVars.surfaceRecessed).toBe("var(--surface-recessed)");
    expect(PRESCMED_TOKENS.cssVars.panelBorder).toBe("var(--panel-border)");
    expect(PRESCMED_TOKENS.cssVars.controlBorder).toBe("var(--control-border)");
    expect(PRESCMED_TOKENS.cssVars.inkWarning).toBe("var(--ink-warning)");
    expect(PRESCMED_TOKENS.cssVars.iconOnNavyActive).toBe("var(--icon-on-navy-active)");
    expect(PRESCMED_TOKENS.oklch.light.iconInfo).toBe("oklch(0.390 0.052 248)");
    expect(PRESCMED_TOKENS.oklch.dark.iconDanger).toBe("oklch(0.800 0.110 18)");
  });

  it("renderiza Badge em 6 tons OKLCH distintos, IconMedallion e Icon semântico", () => {
    const tones: BadgeTone[] = ["neutral", "info", "clinical", "warning", "danger", "navy"];
    const expectedSurfaceByTone: Record<BadgeTone, string> = {
      neutral: "bg-[var(--surface-chip-muted)]",
      info: "bg-[var(--surface-info-subtle)]",
      clinical: "bg-[var(--surface-clinical-subtle)]",
      warning: "bg-[var(--accent-amber-subtle)]",
      danger: "bg-[var(--accent-rose-subtle)]",
      navy: "bg-[var(--sidebar-surface-bg)]",
    };
    const dotTones = new Set<BadgeTone>(["info", "clinical", "warning", "danger"]);

    const renderedTones = tones.map((tone) => {
      const html = renderToStaticMarkup(<Badge tone={tone}>Tag {tone}</Badge>);
      expect(html).toContain(expectedSurfaceByTone[tone]);
      expect(html).not.toContain("dark:bg-[#1E293B]");
      if (dotTones.has(tone)) {
        expect(html).toContain("w-1.5 h-1.5 rounded-full");
      } else {
        expect(html).not.toContain("w-1.5 h-1.5 rounded-full");
      }
      return expectedSurfaceByTone[tone];
    });
    expect(new Set(renderedTones).size).toBe(6);

    const medallionHtml = renderToStaticMarkup(<IconMedallion icon="medication" tone="clinical" />);
    expect(medallionHtml).toContain("icon-medallion--clinical");
    expect(medallionHtml).toContain("font-size:18px");
    expect(medallionHtml).toContain("medication");

    const iconHtml = renderToStaticMarkup(<Icon name="vaccines" tone="clinical" />);
    expect(iconHtml).toContain("color:var(--icon-clinical)");
    expect(iconHtml).toContain("vaccines");
  });

  it("valida ClinicalDocumentsHub, HospitalWardModuleView, ScoreboardModuleView, HospitalEvolutionFormPanel e PrescribedItemsList", () => {
    const docsHubHtml = renderToStaticMarkup(
      <ClinicalDocumentsHub
        darkMode={false}
        patient={samplePatient}
        doctor={sampleDoctor}
        certificate={sampleCertificate}
        onUpdateCertificate={vi.fn()}
        referral={sampleReferral}
        onUpdateReferral={vi.fn()}
        selectedExams={[]}
        onUpdateSelectedExams={vi.fn()}
        clinicalIndication=""
        onUpdateClinicalIndication={vi.fn()}
        onNavigateToPrint={vi.fn()}
      />,
    );
    expect(docsHubHtml).toContain('id="clinical-documents-hub"');
    expect(docsHubHtml).toContain("bg-none");
    expect(docsHubHtml).toContain("nav-segmented-tray");
    expect(docsHubHtml).toContain("nav-segmented-pill-active");
    expect(docsHubHtml).not.toContain("bg-white/20 text-white");
    expect(docsHubHtml).toContain(">Exportar<");
    expect(docsHubHtml).toContain(">PDF<");
    expect(docsHubHtml).not.toContain("Enviar no WhatsApp");
    expect(docsHubHtml).not.toContain("Visualizar &amp; Baixar PDF");

    const wardHtml = renderToStaticMarkup(
      <HospitalWardModuleView
        darkMode={false}
        doctor={sampleDoctor}
        patient={samplePatient}
        onSendToA4Editor={vi.fn()}
      />,
    );
    expect(wardHtml).toContain("icon-medallion");
    expect(wardHtml).toContain("nav-segmented-tray");

    const scoreHtml = renderToStaticMarkup(<ScoreboardModuleView patient={samplePatient} />);
    expect(scoreHtml).toContain("icon-medallion");
    expect(scoreHtml).toContain("nav-segmented-tray");

    const seedBed = {
      ...DEFAULT_HOSPITAL_BEDS_SEED[1],
      currentMedicationsAndDevices: [
        {
          id: "med-curr-1",
          nameAndDetails: "Ceftriaxona 1 g EV 12/12h",
          kind: "medication" as const,
          durationAndDates: "D2/D7",
          status: "em_uso" as const,
        },
      ],
      previousMedicationsAndDevices: [
        {
          id: "med-prev-1",
          nameAndDetails: "Dipirona 1 g EV 6/6h",
          kind: "medication" as const,
          durationAndDates: "Suspensa",
          status: "fez_uso" as const,
        },
      ],
    };
    const evolutionHtml = renderToStaticMarkup(
      <HospitalEvolutionFormPanel
        bedRecord={seedBed}
        doctor={sampleDoctor}
        onUpdateBedRecord={vi.fn()}
        onOpenMultimodalModal={vi.fn()}
        onSendToA4Editor={vi.fn()}
      />,
    );
    expect(evolutionHtml).toContain("Suspender → Fez Uso");
    expect(evolutionHtml).toMatch(/<button[^>]*min-h-\[44px\][^>]*>Suspender → Fez Uso<\/button>/);
    const removeMedButtons =
      evolutionHtml.match(
        /<button[^>]*aria-label="Remover (?:Ceftriaxona|Dipirona)[^"]*"[^>]*>/g,
      ) ?? [];
    expect(removeMedButtons).toHaveLength(2);
    for (const btnTag of removeMedButtons) {
      expect(btnTag).toContain("min-h-[44px]");
    }

    const rxHtml = renderToStaticMarkup(
      <PrescribedItemsList
        items={[simpleRxItem]}
        editingItemId={null}
        regimesComItens={["simples"]}
        porRegime={{ simples: [simpleRxItem], antimicrobiano: [], controle_especial: [] }}
        itensEmDuasVias={0}
        regimeLabels={{
          simples: { rotulo: "Receita simples", detalhe: "1 via", tituloTexto: "RECEITA" },
          antimicrobiano: { rotulo: "Antimicrobiano", detalhe: "2 vias", tituloTexto: "ATB" },
          controle_especial: { rotulo: "Controle especial", detalhe: "2 vias", tituloTexto: "344" },
        }}
        savedModelsCount={0}
        isDoctorConfigured={true}
        copiedSuccess={false}
        onOpenModelsModal={vi.fn()}
        onOpenSaveModelModal={vi.fn()}
        onOpenCreateCustomModel={vi.fn()}
        onStartEdit={vi.fn()}
        onEscalateItemRegime={vi.fn()}
        onMoveItem={vi.fn()}
        onRemoveItem={vi.fn()}
        onNavigateToPrint={vi.fn()}
        onSendWhatsApp={vi.fn()}
        onCopyText={vi.fn()}
      />,
    );
    expect(rxHtml).not.toContain("Emitir como antimicrobiano");
    expect(rxHtml).not.toContain("Emitir como controle especial");
    const itemActionButtons =
      rxHtml.match(/<button[^>]*aria-label="(?:Editar|Mover|Remover)[^"]*"[^>]*>/g) ?? [];
    expect(itemActionButtons).toHaveLength(4);
    for (const btn of itemActionButtons) {
      expect(btn).toContain("min-h-[44px]");
    }

    // PrescriptionsAndProtocolsView: caixas seletoras individuais e botões táteis
    const prescComumHtml = renderToStaticMarkup(
      <PrescriptionsAndProtocolsView
        patient={samplePatient}
        prescriptionCount={1}
        onAddPrescriptionItems={vi.fn()}
        onNavigateToPrescription={vi.fn()}
      />,
    );
    const prot0 = UNIFIED_CLINICAL_PROTOCOLS[0];
    const checkboxMatches = prescComumHtml.match(/<input[^>]*type="checkbox"[^>]*>/g) ?? [];
    expect(checkboxMatches.length).toBeGreaterThanOrEqual(prot0.medications.length);
    for (const med of prot0.medications) {
      const escapedName = med.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      expect(prescComumHtml).toMatch(new RegExp(`aria-label="Selecionar ${escapedName}"`));
    }
    expect(prescComumHtml).toContain("btn-tactile-clinical");
    expect(prescComumHtml).toContain("btn-tactile-secondary");

    const defaultIds = getDefaultSelectedMedicationIds(prot0, samplePatient.weightKg);
    expect(defaultIds.length).toBeGreaterThan(0);
    expect(protocolMedicationKey(prot0.id, prot0.medications[0].id)).toBe(
      `${prot0.id}::${prot0.medications[0].id}`,
    );
  });

  it("aplica guardas adversariais globais (zero dark:border-strong, !important, light-dark, hex legado, Vaccines, backdrop-blur no Header, dark: na FolhaA4 e teto de 600 linhas)", () => {
    const componentFiles = walkFiles(path.join(SRC_ROOT, "components"), [".ts", ".tsx"]);
    for (const filePath of componentFiles) {
      const content = fs.readFileSync(filePath, "utf8");
      if (filePath.endsWith(".tsx")) {
        expect(content, filePath).not.toContain("dark:border-strong");
        expect(content, filePath).not.toContain("dark:focus-visible:ring-teal-");
      }
      expect(content, filePath).not.toContain("bg-[#27354A]");
      expect(content, filePath).not.toContain("bg-[#1E293B]");
    }

    const sidebarSrc = fs.readFileSync(path.join(SRC_ROOT, "components/Sidebar.tsx"), "utf8");
    expect(sidebarSrc).not.toContain("sidebar-active-bar");

    const tokensSrc = fs.readFileSync(path.join(SRC_ROOT, "config/tokens.ts"), "utf8");
    expect(tokensSrc).not.toContain("oklch(0.840 0.110 180)");
    expect(tokensSrc).not.toContain("oklch(0.860 0.045 245)");

    const scoreFiles = walkFiles(path.join(SRC_ROOT, "components/scores"), [".ts", ".tsx"]);
    for (const filePath of scoreFiles) {
      const content = fs.readFileSync(filePath, "utf8");
      expect(content, filePath).not.toMatch(/\bVaccines\b/);
    }

    const cssFiles = walkFiles(SRC_ROOT, [".css"]);
    for (const filePath of cssFiles) {
      const content = fs.readFileSync(filePath, "utf8");
      expect(content, filePath).not.toContain("!important");
      expect(content, filePath).not.toContain("light-dark(");
      expect(content, filePath).not.toContain("sidebar-active-bar");
      expect(content, filePath).not.toContain("oklch(0.840 0.110 180)");
      expect(content, filePath).not.toContain("oklch(0.860 0.045 245)");
    }

    const designMd = fs.readFileSync(path.join(REPO_ROOT, "DESIGN.md"), "utf8");
    expect(designMd).not.toContain("!important");
    expect(designMd).not.toMatch(/:\s*light-dark\(/);

    const headerSrc = fs.readFileSync(path.join(SRC_ROOT, "components/Header.tsx"), "utf8");
    expect(headerSrc).toContain("bg-[var(--surface-card)]");
    expect(headerSrc).not.toContain("backdrop-blur-md");

    const tactileCssSrc = fs.readFileSync(
      path.join(SRC_ROOT, "styles/tactile-components.css"),
      "utf8",
    );
    expect(tactileCssSrc).toContain("background-clip: padding-box");
    expect(tactileCssSrc).not.toContain("border-top-color:");
    expect(tactileCssSrc).not.toContain("border-bottom-color:");

    const satinCss = fs.readFileSync(path.join(SRC_ROOT, "styles/satin-controls.css"), "utf8");
    expect(satinCss).toContain("background-clip: padding-box");
    expect(satinCss).not.toContain("border-top-color:");
    expect(satinCss).not.toContain("border-bottom-color:");
    expect(satinCss).toMatch(
      /\.btn-tactile-toolbar:is\(\[aria-pressed="true"\],\s*\[data-active="true"\]\)\s*\{[^}]*border-color:\s*var\(--control-border\)/,
    );

    const folhaA4Src = fs.readFileSync(
      path.join(SRC_ROOT, "components/documento/FolhaA4.tsx"),
      "utf8",
    );
    expect(folhaA4Src).not.toContain("dark:");

    const allSrcFiles = walkFiles(SRC_ROOT, [".ts", ".tsx", ".css"]);
    for (const filePath of allSrcFiles) {
      const lineCount = fs.readFileSync(filePath, "utf8").split(/\r?\n/).length;
      expect(lineCount, `${filePath} (${lineCount} lines)`).toBeLessThanOrEqual(600);
    }
  });
});
