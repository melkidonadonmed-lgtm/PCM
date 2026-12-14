import { readFileSync } from "node:fs";
import path from "node:path";
import type React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ClinicalDocumentsHub } from "../components/ClinicalDocumentsHub";
import { FolhaA4 } from "../components/documento/FolhaA4";
import { PatientQuickCard } from "../components/prescription/PatientQuickCard";
import { SusCatalogListView } from "../components/sus/SusCatalogListView";
import { SusInteractiveVectorSheet } from "../components/sus/SusInteractiveVectorSheet";
import { SusFormHeaderBar } from "../components/sus/SusSheetPreviewAndActionsColumn";
import {
  AiAssistantUiProvider,
  NuwaDockedWorkspaceContainer,
  useAiAssistantUi,
} from "../contexts/AiAssistantUiContext";
import { SUS_DOCUMENTS_CATALOG, timbreDoDocumentoSus } from "../data/susDocumentsCatalog";
import {
  createDefaultCertificate,
  createDefaultReferral,
  DEFAULT_DOCTOR,
  DEFAULT_PATIENT,
} from "../hooks/usePrescriptionSession";
import type { SusFilledFormData } from "../types";

const SAMPLE_SUS_DATA: SusFilledFormData = {
  doctorName: "Dra. Helena Vasconcelos",
  doctorCrm: "8842",
  doctorCrmState: "RO",
  doctorSpecialty: "Clínica Médica",
  doctorClinicName: "USF Osvaldo Piana",
  doctorCnes: "2678942",
  doctorCpf: "123.456.789-00",
  doctorCns: "700999888777666",
  patientName: "Maria de Oliveira Santos",
  patientCns: "704111222333444",
  patientCpf: "555.444.333-22",
  patientBirthDate: "12/08/1980",
  patientAge: "46 anos",
  patientGender: "female",
  patientSex: "F",
  patientMotherName: "Tereza Santos",
  patientPhone: "(69) 99211-3344",
  patientAddress: "Av. Sete de Setembro, 1200",
  patientNeighborhood: "Centro",
  patientCity: "Porto Velho",
  patientState: "RO",
  patientCep: "76801-096",
  sigtapCode: "02.07.01.006-4",
  procedureName: "Ressonância Magnética de Coluna Lombossacra",
  procedureQuantity: "1",
  cid10Code: "M54.5",
  cid10Description: "Dor lombar baixa",
  clinicalJustification: "Lombociatalgia refratária há 8 semanas.",
};

const UiContextProbe: React.FC = () => {
  const ctx = useAiAssistantUi();
  return (
    <div
      data-probe-open={String(ctx.isAiOpen)}
      data-probe-mode={ctx.layoutMode}
      data-has-setter={String(typeof ctx.setLayoutMode === "function")}
    />
  );
};

describe("Onda 0 — Regressões Visuais e Estruturais Pós-Merge", () => {
  it("expõe layoutMode em AiAssistantUiContext e aplica reflow lateral no workspace quando docked", () => {
    const ctxSrc = readFileSync(path.resolve("src/contexts/AiAssistantUiContext.tsx"), "utf8");
    const panelSrc = readFileSync(
      path.resolve("src/components/ai/ClinicalAiAssistantPanel.tsx"),
      "utf8",
    );
    const appSrc = readFileSync(path.resolve("src/App.tsx"), "utf8");

    expect(ctxSrc).toContain("layoutMode");
    expect(ctxSrc).toContain("setLayoutMode");
    expect(panelSrc).toContain("top-[65px]");
    expect(appSrc).toContain("lg:pr-[436px]");
    expect(appSrc).toContain("xl:pr-[436px]");

    // Comportamento renderizado: default drawer fechado NÃO aplica reflow lateral
    const closedHtml = renderToStaticMarkup(
      <AiAssistantUiProvider>
        <UiContextProbe />
        <NuwaDockedWorkspaceContainer className="workspace-base">
          <span>Conteúdo</span>
        </NuwaDockedWorkspaceContainer>
      </AiAssistantUiProvider>,
    );
    expect(closedHtml).toContain('data-probe-open="false"');
    expect(closedHtml).toContain('data-probe-mode="drawer"');
    expect(closedHtml).toContain('data-has-setter="true"');
    expect(closedHtml).toContain('data-nuwa-docked="false"');
    expect(closedHtml).not.toContain("lg:pr-[436px]");
    expect(closedHtml).not.toContain("xl:pr-[436px]");

    // Caso adversarial: drawer aberto NÃO aplica reflow lateral
    const openDrawerHtml = renderToStaticMarkup(
      <AiAssistantUiProvider initialIsOpen={true} initialLayoutMode="drawer">
        <NuwaDockedWorkspaceContainer className="workspace-base">
          <span>Conteúdo</span>
        </NuwaDockedWorkspaceContainer>
      </AiAssistantUiProvider>,
    );
    expect(openDrawerHtml).toContain('data-nuwa-docked="false"');
    expect(openDrawerHtml).not.toContain("lg:pr-[436px]");
    expect(openDrawerHtml).not.toContain("xl:pr-[436px]");

    // Caso docked aberto: aplica reflow lateral lg:pr-[436px] e xl:pr-[436px] (vence xl:px-6 em 1440px)
    const openDockedHtml = renderToStaticMarkup(
      <AiAssistantUiProvider initialIsOpen={true} initialLayoutMode="docked">
        <NuwaDockedWorkspaceContainer className="workspace-base">
          <span>Conteúdo</span>
        </NuwaDockedWorkspaceContainer>
      </AiAssistantUiProvider>,
    );
    expect(openDockedHtml).toContain('data-nuwa-docked="true"');
    expect(openDockedHtml).toContain("lg:pr-[436px]");
    expect(openDockedHtml).toContain("xl:pr-[436px]");
  });

  it("evita colisão de breadcrumbs mobile, botão aninhado no catálogo SUS, clipping no header SUS e overflow no zoom 100% da FolhaA4", () => {
    const globalsCss = readFileSync(path.resolve("src/styles/globals.css"), "utf8");
    const susList = readFileSync(path.resolve("src/components/sus/SusCatalogListView.tsx"), "utf8");
    const susHeader = readFileSync(
      path.resolve("src/components/sus/SusSheetPreviewAndActionsColumn.tsx"),
      "utf8",
    );
    const folhaA4 = readFileSync(path.resolve("src/components/documento/FolhaA4.tsx"), "utf8");
    const quickCard = readFileSync(
      path.resolve("src/components/prescription/PatientQuickCard.tsx"),
      "utf8",
    );

    expect(globalsCss).toMatch(/\.breadcrumbsList\s+li\s*\{[^}]*flex:\s*0\s+0\s+auto/);
    expect(susList).not.toContain('role="button"');
    expect(susHeader).toContain("min-w-0 flex-1");
    expect(folhaA4).toContain("max-h-[72dvh]");
    expect(quickCard).toContain('placeholder="Peso"');
  });

  it("renderiza SusCatalogListView sem controles interativos aninhados e SusFormHeaderBar sem clipping horizontal", () => {
    const apacDoc = SUS_DOCUMENTS_CATALOG.find((d) => d.id === "apac_principal");
    if (!apacDoc) throw new Error("apac_principal ausente no catálogo SUS");
    const catalogHtml = renderToStaticMarkup(
      <SusCatalogListView
        darkMode={false}
        selectedCategory="todos"
        searchTerm=""
        selectedDocIds={["apac_principal"]}
        filteredCatalog={SUS_DOCUMENTS_CATALOG}
        onSelectCategory={vi.fn()}
        onSearchTermChange={vi.fn()}
        onToggleDocSelection={vi.fn()}
        onStartFillingSingle={vi.fn()}
        onStartFillingMultiple={vi.fn()}
      />,
    );

    expect(catalogHtml).toContain("<article");
    expect(catalogHtml).not.toContain('role="button"');
    expect(catalogHtml).toContain(`aria-label="Selecionar ${apacDoc.shortTitle}"`);
    expect(catalogHtml).toContain(`aria-label="Preencher ${apacDoc.shortTitle}"`);
    // Garante ausência de <button> aninhado dentro de outro <button>
    expect(catalogHtml).not.toMatch(/<button\b[^>]*>(?:(?!<\/button>).)*<button\b/s);

    const headerHtml = renderToStaticMarkup(
      <SusFormHeaderBar
        currentDocItem={apacDoc}
        selectedDocIds={["apac_principal", "lme_medicamentos"]}
        activeFormDocId="apac_principal"
        onBackToList={vi.fn()}
        onSelectActiveDocId={vi.fn()}
      />,
    );
    expect(headerHtml).toContain("min-w-0 flex-1");
    expect(headerHtml).toContain("line-clamp-2 sm:line-clamp-1");
    expect(headerHtml).not.toContain("truncate max-w-lg");
  });

  it("mantém numeração sequencial sem saltos na APAC Principal e evita quebra da célula UF", () => {
    const apacPrincipal = SUS_DOCUMENTS_CATALOG.find((d) => d.id === "apac_principal");
    if (!apacPrincipal) throw new Error("apac_principal ausente no catálogo SUS");
    const apacHtml = renderToStaticMarkup(
      <SusInteractiveVectorSheet
        docItem={apacPrincipal}
        formData={SAMPLE_SUS_DATA}
        timbre={timbreDoDocumentoSus(apacPrincipal)}
        onFieldChange={vi.fn()}
      />,
    );

    // APAC Principal não tem Bloco 4 de programa: seções seguem 1 -> 2 -> 3 -> 4 -> 5
    expect(apacHtml).toContain("3. Procedimento Solicitado");
    expect(apacHtml).toContain("4. Justificativa Clínica");
    expect(apacHtml).toContain("5. Identificação do Profissional Solicitante");
    expect(apacHtml).not.toContain("6. Identificação do Profissional Solicitante");
    // Campos seguem 20 -> 21 -> 22 -> 23 -> 24 (UF) -> 25 -> 26 -> 27 sem salto 20 -> 24
    expect(apacHtml).toContain("20 - Descrição da Hipótese Diagnóstica");
    expect(apacHtml).toContain("21 - Relato Clínico Detalhado");
    expect(apacHtml).toContain("24 - UF");
    expect(apacHtml).not.toContain("24 - Relato Clínico Detalhado");
    // Rótulo de UF em colSpan=1 não quebra em 2 linhas
    expect(apacHtml).toMatch(/whitespace-nowrap[^>]*>24 - UF<\/span>/);

    // APAC Complementar preserva Bloco 4 (21..23) -> Bloco 5 (24) -> Bloco 6 (25..30)
    const apacComp = SUS_DOCUMENTS_CATALOG.find((d) => d.id === "apac_complementar");
    if (!apacComp) throw new Error("apac_complementar ausente no catálogo SUS");
    const compHtml = renderToStaticMarkup(
      <SusInteractiveVectorSheet
        docItem={apacComp}
        formData={SAMPLE_SUS_DATA}
        timbre={timbreDoDocumentoSus(apacComp)}
        onFieldChange={vi.fn()}
      />,
    );
    expect(compHtml).toContain("4. Parâmetros Técnicos");
    expect(compHtml).toContain("5. Justificativa Clínica");
    expect(compHtml).toContain("6. Identificação do Profissional Solicitante");
    expect(compHtml).toContain("21 - Creatinina Sérica (mg/dL)");
    expect(compHtml).toContain("24 - Relato Clínico Detalhado");
    expect(compHtml).toMatch(/whitespace-nowrap[^>]*>27 - UF<\/span>/);
  });

  it("renderiza PatientQuickCard com placeholder 'Peso', FolhaA4 com toggle 100%/Ajustar e ClinicalDocumentsHub sem clipping em mobile", () => {
    const quickCardHtml = renderToStaticMarkup(
      <PatientQuickCard
        patient={{ ...DEFAULT_PATIENT, name: "Maria", weightKg: 0 }}
        onUpdatePatient={vi.fn()}
        onOpenPatientModal={vi.fn()}
      />,
    );
    expect(quickCardHtml).toContain('placeholder="Peso"');
    expect(quickCardHtml).not.toContain('placeholder="Ex.: Peso"');

    const zoomedOutHtml = renderToStaticMarkup(
      <FolhaA4 initialZoom={0.5} initialInspecaoReal={false}>
        <p>Conteúdo A4</p>
      </FolhaA4>,
    );
    expect(zoomedOutHtml).toContain('aria-pressed="false"');
    expect(zoomedOutHtml).toContain(">100%</button>");
    expect(zoomedOutHtml).not.toContain("max-h-[72dvh]");

    const inspectedHtml = renderToStaticMarkup(
      <FolhaA4 initialZoom={0.5} initialInspecaoReal={true}>
        <p>Conteúdo A4</p>
      </FolhaA4>,
    );
    expect(inspectedHtml).toContain('aria-pressed="true"');
    expect(inspectedHtml).toContain(">Ajustar</button>");
    expect(inspectedHtml).toContain("max-h-[72dvh] overflow-auto custom-scrollbar");
    expect(inspectedHtml).not.toContain("dark:");

    // Caso adversarial: quando viewport alarga (zoom >= 0.92) após ativar 100%, não prende folha em 72dvh
    const widenedHtml = renderToStaticMarkup(
      <FolhaA4 initialZoom={0.95} initialInspecaoReal={true}>
        <p>Conteúdo A4</p>
      </FolhaA4>,
    );
    expect(widenedHtml).not.toContain("max-h-[72dvh]");
    expect(widenedHtml).not.toContain(">Ajustar</button>");
    expect(widenedHtml).toContain("overflow-hidden");

    const docsHubHtml = renderToStaticMarkup(
      <ClinicalDocumentsHub
        darkMode={false}
        patient={{ ...DEFAULT_PATIENT, name: "Maria" }}
        doctor={DEFAULT_DOCTOR}
        certificate={{ ...createDefaultCertificate(), daysOff: 2 }}
        onUpdateCertificate={vi.fn()}
        referral={{ ...createDefaultReferral(), destinationSpecialty: "Cardiologia" }}
        onUpdateReferral={vi.fn()}
        selectedExams={[]}
        onUpdateSelectedExams={vi.fn()}
        clinicalIndication=""
        onUpdateClinicalIndication={vi.fn()}
        onNavigateToPrint={vi.fn()}
      />,
    );
    const tablistTag = docsHubHtml.match(/<div[^>]*role="tablist"[^>]*>/)?.[0] ?? "";
    expect(tablistTag).toContain("flex items-center");
    expect(tablistTag).toContain("overflow-x-auto scrollbar-none");
    expect(tablistTag).not.toContain("grid-cols-2");
    expect(docsHubHtml).toContain(
      '<span class="shrink-0 whitespace-nowrap">Atestado médico</span>',
    );
    expect(docsHubHtml).toContain('<span class="shrink-0 whitespace-nowrap">Encaminhamento</span>');
  });
});
