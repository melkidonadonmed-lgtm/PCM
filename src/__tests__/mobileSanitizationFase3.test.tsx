import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AcoesDaReceita } from "../components/AcoesDaReceita";
import { EditorTopActionsBar } from "../components/editor/EditorTopActionsBar";
import type { DoctorProfile } from "../types";

const doctorSample: DoctorProfile = {
  name: "Dra. Clara Mendes",
  crm: "12345",
  crmState: "SP",
  specialty: "Clínica Médica",
  clinicName: "UBS Central",
  address: "Rua Saúde, 100",
  cityState: "São Paulo - SP",
  phone: "(11) 99999-0000",
  email: "clara@prescmed.br",
  showSignature: true,
};

function findUnguardedHoverLines(cssText: string): number[] {
  const lines = cssText.split(/\r?\n/);
  const mediaStack: Array<{ depth: number; isHoverMedia: boolean }> = [];
  const unguarded: number[] = [];
  let braceDepth = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (line.startsWith("@media") && line.includes("{")) {
      mediaStack.push({
        depth: braceDepth,
        isHoverMedia:
          /@media\s*\(\s*hover\s*:\s*hover\s*\)\s*and\s*\(\s*pointer\s*:\s*fine\s*\)/.test(line),
      });
    }

    if (line.includes(":hover")) {
      const insideHoverMedia = mediaStack.some((m) => m.isHoverMedia);
      if (!insideHoverMedia) {
        unguarded.push(i + 1);
      }
    }

    for (const ch of rawLine) {
      if (ch === "{") braceDepth += 1;
      else if (ch === "}") {
        braceDepth = Math.max(0, braceDepth - 1);
        while (mediaStack.length > 0 && braceDepth <= mediaStack[mediaStack.length - 1].depth) {
          mediaStack.pop();
        }
      }
    }
  }

  return unguarded;
}

describe("Fase 3 — Sanitização Mobile (390px), :hover em Toque, 100dvh & AcoesDaReceita", () => {
  it("AcoesDaReceita atenua Imprimir / Gerar PDF para secundário quando vazio sem desabilitar impressão em branco", () => {
    const emptyHtml = renderToStaticMarkup(
      <AcoesDaReceita
        itemsCount={0}
        isMedicoConfigurado={true}
        onNavigateToPrint={vi.fn()}
        onNavigateToEditor={vi.fn()}
        onSendWhatsApp={vi.fn()}
        onCopyText={vi.fn()}
      />,
    );
    expect(emptyHtml).toContain("btn-tactile-secondary");
    expect(emptyHtml).toContain("Imprimir / Gerar PDF");
    expect(emptyHtml).not.toMatch(/disabled=""[^>]*>[\s\S]*?Imprimir \/ Gerar PDF/);

    const filledHtml = renderToStaticMarkup(
      <AcoesDaReceita
        itemsCount={2}
        isMedicoConfigurado={true}
        onNavigateToPrint={vi.fn()}
        onNavigateToEditor={vi.fn()}
        onSendWhatsApp={vi.fn()}
        onCopyText={vi.fn()}
      />,
    );
    expect(filledHtml).toContain("btn-tactile-primary");
  });

  it("EditorTopActionsBar exibe rótulo contextual de retorno, preserva currentModel.title intacto e guarda history.back em pcmNavDepth", () => {
    const topHtml = renderToStaticMarkup(
      <EditorTopActionsBar
        doctor={doctorSample}
        currentModel={{ id: "m-custom", title: "Modelo Ambulatorial HAS", isPreset: false }}
        isEditingModelTitle={false}
        setIsEditingModelTitle={vi.fn()}
        tempModelTitle=""
        setTempModelTitle={vi.fn()}
        handleSaveCurrentModelTitle={vi.fn()}
        saveStatus="saved"
        lastSavedTime="14:00"
        isExportingPdf={false}
        savedTemplates={[]}
        returnTabLabel="Documentos"
        onNavigateBack={vi.fn()}
        syncWithActivePrescription={vi.fn()}
        handlePrint={vi.fn()}
        handleDownloadPdf={vi.fn()}
        handleLoadActivePrescription={vi.fn()}
        handleLoadActiveReferral={vi.fn()}
        handleLoadActiveCertificate={vi.fn()}
        handleStartNewDocument={vi.fn()}
        handleSaveModelDirectly={vi.fn()}
        setNewModelTitle={vi.fn()}
        setIsSaveModelModalOpen={vi.fn()}
        setIsModelsDrawerOpen={vi.fn()}
      />,
    );

    expect(topHtml).toContain('aria-label="Voltar para Documentos"');
    expect(topHtml).toContain("Documentos");
    expect(topHtml).toMatch(
      /<h1\b[^>]*><button\b[^>]*>[\s\S]*?>Modelo Ambulatorial HAS<\/span>[\s\S]*?<\/button><\/h1>/,
    );

    const topSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/editor/EditorTopActionsBar.tsx"),
      "utf8",
    );
    expect(topSrc).toContain("getInternalNavDepth() >= 1");
    expect(topSrc).toContain("window.history.back()");
  });

  it("index.css e App.tsx usam 100dvh / min-h-dvh e os 4 CSS isolam :hover em @media (hover: hover) and (pointer: fine)", () => {
    const indexCss = fs.readFileSync(path.resolve(__dirname, "../index.css"), "utf8");
    const appTsx = fs.readFileSync(path.resolve(__dirname, "../App.tsx"), "utf8");
    expect(indexCss).toContain("min-height: 100dvh;");
    expect(indexCss).not.toContain("100vh;");
    expect(appTsx).toContain("min-h-dvh");
    expect(appTsx).not.toContain("min-h-screen");

    const cssFiles = [
      "../styles/tactile-components.css",
      "../styles/satin-controls.css",
      "../styles/globals.css",
      "../styles/a4-and-editor.css",
    ];
    for (const rel of cssFiles) {
      const content = fs.readFileSync(path.resolve(__dirname, rel), "utf8");
      expect(content.split(/\r?\n/).length, rel).toBeLessThanOrEqual(600);
      expect(findUnguardedHoverLines(content), rel).toEqual([]);
    }

    const globalsCss = fs.readFileSync(path.resolve(__dirname, "../styles/globals.css"), "utf8");
    expect(globalsCss).toContain("max-width: 100%;");
    expect(globalsCss).toContain("overflow-x: auto;");
  });

  it("componentes de #editor e #hospital aplicam contenção min-w-0 max-w-full contra overflow horizontal em 390px", () => {
    const overflowTargets = [
      "../components/editor/EditorTextFormattingToolbar.tsx",
      "../components/hospital/HospitalWardModuleView.tsx",
      "../components/hospital/HospitalAnalyticsDashboardSection.tsx",
      "../components/hospital/HospitalWardCensusGrid.tsx",
    ];
    for (const rel of overflowTargets) {
      const src = fs.readFileSync(path.resolve(__dirname, rel), "utf8");
      expect(src, rel).toContain("min-w-0 max-w-full");
    }
  });
});
