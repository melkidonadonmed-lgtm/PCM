import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Badge } from "../components/ui/Badge";

const SRC_ROOT = path.resolve(__dirname, "..");

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(SRC_ROOT, relPath), "utf8");
}

describe("Wave 3 — Regressões de Contraste, Tokens OKLCH, A11y e Touch Targets (>= 44px)", () => {
  it("Badge emite role='alert' apenas em opt-in (liveAlert=true), evitando spam em leitores de tela para tags estáticas", () => {
    const staticDanger = renderToStaticMarkup(<Badge tone="danger">Tarja Preta</Badge>);
    expect(staticDanger).not.toContain('role="alert"');

    const liveDanger = renderToStaticMarkup(
      <Badge tone="danger" liveAlert>
        Erro crítico
      </Badge>,
    );
    expect(liveDanger).toContain('role="alert"');
  });

  it("NuwaOverlayAndToastHost garante alto contraste, focus-visible e min-h-[44px] no botão Desfazer sobre o toast escuro", () => {
    const src = readSrc("components/layout/NuwaOverlayAndToastHost.tsx");
    const undoBlock = src.match(/Desfazer última alteração do assistente[\s\S]{0,450}/)?.[0] ?? "";
    expect(undoBlock).toContain("min-h-[44px]");
    expect(undoBlock).toContain("text-white");
    expect(undoBlock).toContain("bg-white/15");
    expect(undoBlock).toContain("focus-visible:ring-2");
  });

  it("Gráficos SVG (HospitalAnalyticsDashboardSection e ScorePhysiologicalRadar) não usam hex fixo proibido ou #0f172a invisível no Dark Mode", () => {
    const analyticsSrc = readSrc("components/hospital/HospitalAnalyticsDashboardSection.tsx");
    expect(analyticsSrc).not.toContain("#0284c7");
    expect(analyticsSrc).not.toContain("#2563eb");
    expect(analyticsSrc).toContain("var(--ink-clinical)");
    expect(analyticsSrc).toContain("var(--ink-accent)");

    const radarSrc = readSrc("components/scores/ScorePhysiologicalRadar.tsx");
    expect(radarSrc).not.toContain("#0f172a");
    expect(radarSrc).not.toContain("#0F766E");
    expect(radarSrc).toContain("var(--surface-card)");
    expect(radarSrc).toContain("var(--ink-clinical)");
  });

  it("LgpdLocalModeNotice aceita darkMode dinâmico e AppWorkspaceAndModals propaga darkMode", () => {
    const noticeSrc = readSrc("components/lgpd/LgpdLocalModeNotice.tsx");
    expect(noticeSrc).not.toContain("darkMode={false}");
    expect(noticeSrc).toContain("darkMode?: boolean;");

    const workspaceSrc = readSrc("components/layout/AppWorkspaceAndModals.tsx");
    expect(workspaceSrc).toMatch(/<LgpdLocalModeNotice[\s\S]*?darkMode=\{darkMode\}/);
  });

  it("EditorSheetViewport mantém banners .no-print de cabeçalho/rodapé fora de #printable-a4-sheet e sem transição de box-shadow", () => {
    const viewportSrc = readSrc("components/editor/EditorSheetViewport.tsx");
    expect(viewportSrc).not.toContain("transition-[box-shadow]");
    expect(viewportSrc).not.toContain("transition-shadow");

    const sheetDef = viewportSrc.match(/const sheetNode = \([\s\S]*?\n {2}\);/)?.[0] ?? "";
    expect(sheetDef).toContain('id="printable-a4-sheet"');
    expect(sheetDef).not.toContain("Cabeçalho Ocultado");
    expect(sheetDef).not.toContain("Rodapé Ocultado");
    expect(viewportSrc).toContain("Cabeçalho Ocultado");
    expect(viewportSrc).toContain("Rodapé Ocultado");
  });

  it("Remove active:scale-95 e transition-[transform,box-shadow] nos controles auditados e elimina anel duplo em AiAssistantCards", () => {
    for (const rel of [
      "components/editor/EditorTopActionsBar.tsx",
      "components/PrintPreview.tsx",
      "components/PediatricCalculator.tsx",
      "components/CidSearchBar.tsx",
    ]) {
      const src = readSrc(rel);
      expect(src, rel).not.toContain("active:scale-95");
      expect(src, rel).not.toContain("transition-[transform,box-shadow]");
    }

    const aiCardsSrc = readSrc("components/ai/AiAssistantCards.tsx");
    expect(aiCardsSrc).not.toMatch(/focus-visible:outline-2[^\n"]*focus-visible:ring-2/);
  });

  it("Campos de formulário SUS utilizam --border-control (WCAG SC 1.4.11) e alvos de toque em chat/filtros atingem >= 44px", () => {
    const susSpecSrc = readSrc("components/sus/SusRegulatorySpecificFields.tsx");
    expect(susSpecSrc).not.toMatch(
      /<(?:input|textarea)[\s\S]{0,420}border-\[var\(--border-subtle\)\]/,
    );

    const susLmeSrc = readSrc("components/sus/SusLmeMedicationFieldsSection.tsx");
    expect(susLmeSrc).not.toMatch(/<input[\s\S]{0,420}border-\[var\(--border-subtle\)\]/);

    for (const rel of [
      "components/ui/ChatComposerBox.tsx",
      "components/protocols/ProtocolFiltersMenu.tsx",
      "components/ai/ClinicalAiAssistantPanel.tsx",
      "components/hospital/HospitalBedChatAndSciencePanel.tsx",
      "components/hospital/HospitalBedChatFeed.tsx",
    ]) {
      const src = readSrc(rel);
      expect(src, `${rel} não deve ter min-h-[36px]`).not.toContain("min-h-[36px]");
      expect(src, `${rel} não deve ter min-h-[40px]`).not.toContain("min-h-[40px]");
    }
  });
});
