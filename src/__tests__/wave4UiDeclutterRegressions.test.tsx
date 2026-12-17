import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PageHeader } from "../components/ui/PageHeader";
import { SegmentedControl } from "../components/ui/SegmentedControl";

const SRC_ROOT = path.resolve(__dirname, "..");

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(SRC_ROOT, relPath), "utf8");
}

describe("Wave 4 — Desaturação Visual, Hierarquia de Títulos/CTAs e Deduplicação de Shell/Módulos", () => {
  it("PageHeader e SegmentedControl renderizam hierarquia enxuta, acessibilidade tablist/toggle e alvos >= 44px", () => {
    const headerHtml = renderToStaticMarkup(
      <PageHeader
        title="Prescrição Médica"
        subtitle="Atendimento Local"
        icon="medication"
        actions={<span>Ação</span>}
      />,
    );
    expect(headerHtml).toContain("<h1");
    expect(headerHtml).toContain("Prescrição Médica");
    expect(headerHtml).toContain("text-sm font-semibold");

    const segHtml = renderToStaticMarkup(
      <SegmentedControl
        mode="tablist"
        ariaLabel="Subseções"
        value="a"
        onChange={vi.fn()}
        options={[
          { id: "a", label: "Aba A", buttonId: "tab-a", ariaControls: "panel-a" },
          { id: "b", label: "Aba B", buttonId: "tab-b", ariaControls: "panel-b" },
        ]}
      />,
    );
    expect(segHtml).toContain('role="tablist"');
    expect(segHtml).toContain('role="tab"');
    expect(segHtml).toContain('aria-selected="true"');
    expect(segHtml).toContain("nav-segmented-tray");
    expect(segHtml).toContain("nav-segmented-pill-active");
    expect(segHtml).toContain("min-h-[44px]");
    expect(segHtml).not.toContain("btn-tactile-primary");
  });

  it("Shell elimina duplicação de Auth/LGPD/App entre Header e Sidebar e oculta ConsultationReadinessBar em prescription/pediatric_calc/hospital", () => {
    const sidebarSrc = readSrc("components/Sidebar.tsx");
    expect(sidebarSrc).toMatch(/className="sm:hidden w-full"[\s\S]*?<SidebarCloudAuthCard/);

    const footerSrc = readSrc("components/SidebarKitsAndFooterSection.tsx");
    expect(footerSrc).toMatch(/id="btn-sidebar-lgpd-security"[\s\S]{0,120}sm:hidden/);
    expect(footerSrc).toMatch(/id="btn-sidebar-install-pwa"[\s\S]{0,220}2xl:hidden/);

    const workspaceSrc = readSrc("components/layout/AppWorkspaceAndModals.tsx");
    expect(workspaceSrc).toContain('activeTab !== "prescription"');
    expect(workspaceSrc).toContain('activeTab !== "pediatric_calc"');
    expect(workspaceSrc).toContain('activeTab !== "hospital"');
  });

  it("PrintPreview usa <h1>, PatientsHubView alinha max-w-7xl e abas/filtros não abusam de btn-tactile-primary", () => {
    const printSrc = readSrc("components/PrintPreview.tsx");
    expect(printSrc).toContain("<h1");
    expect(printSrc).toContain("Emitir documento");
    expect(printSrc).toContain("<SegmentedControl");

    const patientsSrc = readSrc("components/patients/PatientsHubView.tsx");
    expect(patientsSrc).toContain("max-w-7xl");
    expect(patientsSrc).not.toContain("max-w-6xl");
    expect(patientsSrc).toContain("<PageHeader");
    expect(patientsSrc).toContain("<SegmentedControl");
    expect(patientsSrc).not.toContain("btn-tactile-primary");

    const editorStylesSrc = readSrc("components/editor/EditorStylesTabAndSaveModals.tsx");
    expect(
      (editorStylesSrc.match(/btn-tactile-primary/g) ?? []).length,
      "EditorStylesTabAndSaveModals deve manter no máximo 1 CTA primário (Salvar Modelo)",
    ).toBeLessThanOrEqual(1);

    const eparadaSrcCheck = readSrc("components/scores/EparadaAndScreeningPanel.tsx");
    expect(
      (eparadaSrcCheck.match(/btn-tactile-primary/g) ?? []).length,
      "EparadaAndScreeningPanel deve manter no máximo 1 CTA primário (Iniciar RCP)",
    ).toBeLessThanOrEqual(1);

    for (const rel of [
      "components/protocols/ProtocolCompactRow.tsx",
      "components/hospital/HospitalAnalyticsDashboardSection.tsx",
      "components/hospital/HospitalWardCensusGrid.tsx",
    ]) {
      const src = readSrc(rel);
      expect(src, `${rel} não deve repetir btn-tactile-primary`).not.toContain(
        "btn-tactile-primary",
      );
    }
  });

  it("MOD-01/02/03 suprimem títulos/botões espelhados, corrigem clipping de posologia, sticky top-20 e removem jargões internos", () => {
    const hubSrc = readSrc("components/ClinicalDocumentsHub.tsx");
    expect(hubSrc.match(/embedded=\{true\}/g)?.length).toBe(2);

    const composerSrc = readSrc("components/prescription/MedicationComposerCard.tsx");
    expect(composerSrc).not.toContain("h-11 min-h-[44px] py-3 px-3");
    expect(composerSrc).toContain("overflow-y-auto");
    expect(composerSrc).toContain("Adicionar medicamento");

    const modelsSrc = readSrc("components/prescription/PrescriptionModelsModal.tsx");
    expect(modelsSrc).not.toContain("+ Criar modelo");

    const urgencySrc = readSrc("components/protocols/UrgencyProtocolsPanel.tsx");
    expect(urgencySrc).not.toContain("Escores & BIC (114)");

    const scoreboardSrc = readSrc("components/scores/ScoreboardModuleView.tsx");
    expect(scoreboardSrc).not.toContain("Buscar ({SCOREBOARD_TOTAL_COUNT})");
    expect(scoreboardSrc).toContain("useGlobalWeight={true}");

    const scoreDetailSrc = readSrc("components/scores/ScoreCalculatorDetailView.tsx");
    expect(scoreDetailSrc).toContain("sticky top-20");
    expect(scoreDetailSrc).not.toContain("sticky top-4");

    const eparadaSrc = readSrc("components/scores/EparadaAndScreeningPanel.tsx");
    expect(eparadaSrc).not.toContain("Cálculo determinístico");

    const bridgeSrc = readSrc("components/scores/ScoreExportAndBedBridgeCard.tsx");
    expect(bridgeSrc).not.toContain('id="score-hospital-bed-select"');

    const wardSrc = readSrc("components/hospital/HospitalWardModuleView.tsx");
    expect(wardSrc).not.toContain("Leito Ativo: EF/LT");

    const admSrc = readSrc("components/hospital/HospitalAdmissionIdentitySection.tsx");
    expect(admSrc).not.toContain("Importar via IA / Documento");

    const paletteSrc = readSrc("components/layout/CommandPaletteModal.tsx");
    expect(paletteSrc).not.toContain("painel acrílico");

    const vaultSrc = readSrc("components/vault/VaultLgpdSection.tsx");
    expect(vaultSrc).not.toContain("Ligado (ON) —");
    expect(vaultSrc).not.toContain("Desligado (OFF) —");

    const patientModalSrc = readSrc("components/PatientModal.tsx");
    expect(patientModalSrc).not.toContain("font-bold uppercase");
  });
});
