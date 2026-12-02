import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { EditorMobileWritingCanvas } from "../components/editor/EditorMobileWritingCanvas";
import { EditorModelsAndStylesDrawer } from "../components/editor/EditorModelsAndStylesDrawer";
import { EditorSheetConfigBar } from "../components/editor/EditorSheetConfigBar";
import { EditorSingleViaCanvas } from "../components/editor/EditorSingleViaCanvas";
import { EditorStylesDrawerTab } from "../components/editor/EditorStylesTabAndSaveModals";
import { EditorTextFormattingToolbar } from "../components/editor/EditorTextFormattingToolbar";
import { EditorTopActionsBar } from "../components/editor/EditorTopActionsBar";
import { EditorTwoViasCanvas } from "../components/editor/EditorTwoViasCanvas";
import { parseTabFromHash } from "../hooks/useNavigationSync";
import type { DoctorProfile, Patient } from "../types";

const doctorSample: DoctorProfile = {
  name: "Dra. Helena Costa",
  crm: "54321",
  crmState: "RO",
  specialty: "Clínica Médica",
  clinicName: "UBS Oswaldo Piana",
  address: "Av. Campos Sales, 100",
  cityState: "Porto Velho - RO",
  phone: "(69) 99999-0000",
  email: "helena@exemplo.med.br",
  showSignature: true,
};

const patientSample: Patient = {
  id: "pat-mobile-1",
  name: "Maria Teste",
  documentNumber: "123.456.789-00",
  weightKg: 18.5,
  gender: "female",
  allergies: [],
};

describe("Editor Mobile, Responsividade e Barreiras Regulatórias", () => {
  it("trava 1 Via com disabled e aviso regulatório quando isLayoutLockedByRegulation=true, e mantém liberado quando false", () => {
    const lockedHtml = renderToStaticMarkup(
      <EditorSheetConfigBar
        handleApplyStyle={vi.fn()}
        fontFamilyId="ibm-plex"
        onChangeFontFamily={vi.fn()}
        pageOrientation="landscape"
        onChangeOrientation={vi.fn()}
        viaLayout="2-vias"
        onChangeViaLayout={vi.fn()}
        hasLocalOverrides={false}
        onResetToContextDefaults={vi.fn()}
        headerConfig={{ showHeader: true, showFooter: true }}
        handleHeaderFieldChange={vi.fn()}
        handleLoadActivePrescription={vi.fn()}
        prescriptionItems={[]}
        docWatermark="none"
        handleWatermarkChange={vi.fn()}
        isLayoutLockedByRegulation={true}
      />,
    );
    expect(lockedHtml).toContain("Regime sanitário ativo: 2 vias em paisagem obrigatórias");
    expect(lockedHtml).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?<span>1 Via<\/span>/);

    const unlockedHtml = renderToStaticMarkup(
      <EditorSheetConfigBar
        handleApplyStyle={vi.fn()}
        fontFamilyId="ibm-plex"
        onChangeFontFamily={vi.fn()}
        pageOrientation="portrait"
        onChangeOrientation={vi.fn()}
        viaLayout="1-via"
        onChangeViaLayout={vi.fn()}
        hasLocalOverrides={false}
        onResetToContextDefaults={vi.fn()}
        headerConfig={{ showHeader: true, showFooter: true }}
        handleHeaderFieldChange={vi.fn()}
        handleLoadActivePrescription={vi.fn()}
        prescriptionItems={[]}
        docWatermark="none"
        handleWatermarkChange={vi.fn()}
        isLayoutLockedByRegulation={false}
      />,
    );
    expect(unlockedHtml).not.toContain("Regime sanitário ativo");
    expect(unlockedHtml).not.toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?<span>1 Via<\/span>/);
  });

  it("eleva Drawer Modelos (z-[60]) e Modal Salvar (z-[65]) acima da barra inferior e empilha card em Estilos no mobile", () => {
    const drawerHtml = renderToStaticMarkup(
      <EditorModelsAndStylesDrawer
        isModelsDrawerOpen={true}
        setIsModelsDrawerOpen={vi.fn()}
        drawerTab="estilos"
        setDrawerTab={vi.fn()}
        savedTemplates={[]}
        filteredSavedTemplates={[]}
        templateSearch=""
        setTemplateSearch={vi.fn()}
        applyPresetTemplate={vi.fn()}
        currentModel={{ id: null, title: "Rascunho", isPreset: false }}
        setNewModelTitle={vi.fn()}
        setIsSaveModelModalOpen={vi.fn()}
        editingTemplateId={null}
        setEditingTemplateId={vi.fn()}
        editingTemplateTitle=""
        setEditingTemplateTitle={vi.fn()}
        handleSaveRename={vi.fn()}
        handleStartRename={vi.fn()}
        handleDeleteTemplate={vi.fn()}
        handleApplyTemplate={vi.fn()}
        handleApplyStyle={vi.fn()}
        isSaveModelModalOpen={true}
        handleSaveAsTemplate={vi.fn()}
        newModelTitle=""
        onOpenConfigModal={vi.fn()}
      />,
    );
    expect(drawerHtml).toContain("z-[60]");
    expect(drawerHtml).toContain("z-[65]");
    expect(drawerHtml).toContain('role="tablist"');
    expect(drawerHtml).toContain('role="tab"');

    const stylesTabHtml = renderToStaticMarkup(
      <EditorStylesDrawerTab
        setIsModelsDrawerOpen={vi.fn()}
        handleApplyStyle={vi.fn()}
        onOpenConfigModal={vi.fn()}
      />,
    );
    expect(stylesTabHtml).toContain("flex-col sm:flex-row");
    expect(stylesTabHtml).toContain("w-full sm:w-auto");
    expect(stylesTabHtml).toContain("Personalizar padrão do local");
  });

  it("expõe toolbar WAI-ARIA, alvo >=44px no seletor de fonte, w-px e barra superior sem truncamento de título", () => {
    const topHtml = renderToStaticMarkup(
      <EditorTopActionsBar
        doctor={doctorSample}
        currentModel={{ id: "m1", title: "Receita de Antimicrobiano (Consulta)", isPreset: false }}
        isEditingModelTitle={false}
        setIsEditingModelTitle={vi.fn()}
        tempModelTitle=""
        setTempModelTitle={vi.fn()}
        handleSaveCurrentModelTitle={vi.fn()}
        saveStatus="saved"
        lastSavedTime="12:00"
        isExportingPdf={false}
        savedTemplates={[]}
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
    expect(topHtml).toContain('id="btn-editor-actions-menu"');
    expect(topHtml).toContain("editor-actions-popover");
    expect(topHtml).toContain("Receita de Antimicrobiano (Consulta)");
    expect(topHtml).toContain("grid-cols-4 sm:flex");
    expect(topHtml).toContain("<hr");

    const toolbarHtml = renderToStaticMarkup(
      <EditorTextFormattingToolbar
        editor={null}
        baseFontSize={11}
        setBaseFontSize={vi.fn()}
        regimesNaConsulta={[]}
        activeLoadedRecipeType={null}
        itensPorRegime={{ simples: [], antimicrobiano: [], controle_especial: [] }}
        handleLoadActivePrescription={vi.fn()}
        viaLayout="2-vias"
        isSheetConfigOpen={false}
        onToggleSheetConfig={vi.fn()}
      />,
    );
    expect(toolbarHtml).toContain('role="toolbar"');
    expect(toolbarHtml).toContain("editor-toolbar-scroller");
    expect(toolbarHtml).toContain("w-px");
    expect(toolbarHtml).toMatch(
      /id="editor-font-size-select"[^>]*min-w-\[44px\]|min-w-\[44px\][^>]*id="editor-font-size-select"/,
    );
  });

  it("renderiza escrita mobile legível (16px + <details>) e sanitiza payloads maliciosos no modo espelho readOnlyMirror", () => {
    const mobileWriteHtml = renderToStaticMarkup(
      <EditorMobileWritingCanvas
        editor={null}
        viaLayout="1-via"
        headerConfig={{
          clinicName: "UBS Oswaldo Piana",
          clinicAddress: "Av. Campos Sales, 100",
          badgeText: "RECEITUÁRIO",
          dateText: "02/12/2026",
          showHeader: true,
        }}
        patient={patientSample}
        regimeDuasVias="simples"
        handleHeaderFieldChange={vi.fn()}
        handleResetHeaderFromProfile={vi.fn()}
        onSwitchToPreview={vi.fn()}
      />,
    );
    expect(mobileWriteHtml).toContain("mobile-writing-canvas");
    expect(mobileWriteHtml).toContain("text-base");
    expect(mobileWriteHtml).toContain("<details");
    expect(mobileWriteHtml).toContain('for="mobile-header-clinic-name"');

    const maliciousHtml =
      '<p>Amoxicilina 500 mg</p><script>window.__xss=1</script><img src="x" onerror="alert(1)" />';

    const singleMirrorHtml = renderToStaticMarkup(
      <EditorSingleViaCanvas
        editor={null}
        pageOrientation="portrait"
        headerConfig={{ showHeader: true, showFooter: true }}
        logoConfig={{ position: "top-left", size: "md", visible: false }}
        patient={patientSample}
        handleHeaderFieldChange={vi.fn()}
        handleResetHeaderFromProfile={vi.fn()}
        handleChangeLogoPosition={vi.fn()}
        handleChangeLogoSize={vi.fn()}
        handleChangeSecondaryLogoSize={vi.fn()}
        readOnlyMirror={true}
        editorDomHtml={maliciousHtml}
      />,
    );
    expect(singleMirrorHtml).toContain("Amoxicilina 500 mg");
    expect(singleMirrorHtml).not.toContain("<script");
    expect(singleMirrorHtml).not.toContain("onerror");

    const twoViasMirrorHtml = renderToStaticMarkup(
      <EditorTwoViasCanvas
        editor={null}
        doctor={doctorSample}
        activeContext={null}
        headerConfig={{ showHeader: true, showFooter: true }}
        logoConfig={{ position: "top-left", size: "md", visible: false }}
        patient={patientSample}
        editorDomHtml={maliciousHtml}
        editorHtml={maliciousHtml}
        regime="antimicrobiano"
        fontFamilyId="ibm-plex"
        baseFontSize={11}
        readOnlyMirror={true}
      />,
    );
    expect(twoViasMirrorHtml).toContain("Amoxicilina 500 mg");
    expect(twoViasMirrorHtml).not.toContain("<script");
    expect(twoViasMirrorHtml).not.toContain("onerror");
  });

  it("preserva roteamento inicial #editor e respeita limite de linhas e zero !important no CSS", () => {
    expect(parseTabFromHash("#editor")).toBe("editor");
    expect(parseTabFromHash("#documents/sus")).toBe("sus");

    const a4Css = fs.readFileSync(path.resolve(__dirname, "../styles/a4-and-editor.css"), "utf8");
    expect(a4Css.split(/\r?\n/).length).toBeLessThanOrEqual(600);
    expect(a4Css).not.toContain(["!", "important"].join(""));
  });
});
