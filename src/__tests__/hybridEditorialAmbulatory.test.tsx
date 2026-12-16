import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { BackupModal } from "../components/BackupModal";
import { ClinicalDocumentsHub } from "../components/ClinicalDocumentsHub";
import { Header } from "../components/Header";
import { HospitalMultimodalImportModal } from "../components/hospital/HospitalMultimodalImportModal";
import { HospitalQuickAdmissionModal } from "../components/hospital/HospitalQuickAdmissionModal";
import { LogoGeneratorModal } from "../components/LogoGeneratorModal";
import { CommandPaletteModal } from "../components/layout/CommandPaletteModal";
import { LgpdSecurityModal } from "../components/lgpd/LgpdSecurityModal";
import { PatientModal } from "../components/PatientModal";
import { PrescriptionBuilder } from "../components/PrescriptionBuilder";
import { PrescriptionsAndProtocolsView } from "../components/PrescriptionsAndProtocolsView";
import { PatientQuickCard } from "../components/prescription/PatientQuickCard";
import { PrescriptionPreviewColumn } from "../components/prescription/PrescriptionPreviewColumn";
import { PrescriptionConfigModal } from "../components/settings/PrescriptionConfigModal";
import { SusCatalogListView } from "../components/sus/SusCatalogListView";
import { VaultSyncStatusPill } from "../components/vault/VaultSyncStatusPill";
import { AiAssistantUiProvider } from "../contexts/AiAssistantUiContext";
import { SUS_DOCUMENTS_CATALOG } from "../data/susDocumentsCatalog";
import {
  createDefaultCertificate,
  createDefaultReferral,
  DEFAULT_DOCTOR,
  DEFAULT_PATIENT,
} from "../hooks/usePrescriptionSession";
import { DEFAULT_LGPD_CONSENT } from "../services/lgpdConsentService";
import { vaultSessionManager } from "../services/vault/vaultSessionManager";
import type { DoctorProfile, Patient, PrescriptionItem } from "../types";

const CONFIGURED_DOCTOR: DoctorProfile = {
  ...DEFAULT_DOCTOR,
  name: "Dra. Clara Mendes",
  crm: "12345",
  crmState: "SP",
  specialty: "Clínica Médica",
  clinicName: "UBS Central",
};

const ACTIVE_PATIENT: Patient = {
  ...DEFAULT_PATIENT,
  id: "pat-editorial-1",
  name: "Lucas Andrade",
  weightKg: 18.5,
  allergies: ["Dipirona"],
};

const SAMPLE_ITEMS: PrescriptionItem[] = [
  {
    id: "rx-1",
    name: "Dipirona 500 mg",
    presentation: "comprimido",
    route: "Uso Oral",
    quantity: "20 comprimidos",
    doseCalculatedText: "1 comprimido",
    frequencyText: "Tomar 1 comprimido de 6/6h se dor ou febre.",
    scheduleInterval: "6/6h",
    scheduleTimes: [],
    instructions: "Tomar 1 comprimido de 6/6h se dor ou febre.",
    isContinuous: false,
    isSpecialControl: false,
    regimeReceita: "simples",
  },
];

const REGIME_LABELS = {
  simples: { rotulo: "Receita Simples", detalhe: "1 via", tituloTexto: "RECEITUÁRIO" },
  antimicrobiano: {
    rotulo: "Antimicrobiano",
    detalhe: "2 vias",
    tituloTexto: "RECEITUÁRIO DE ANTIMICROBIANO",
  },
  controle_especial: {
    rotulo: "Controle Especial",
    detalhe: "2 vias",
    tituloTexto: "RECEITUÁRIO DE CONTROLE ESPECIAL",
  },
};

function readSrc(relPath: string): string {
  return readFileSync(path.resolve(relPath), "utf8");
}

describe("Task 3 TSX — Header & Modals Iced Glass Integration", () => {
  it("Header usa surface-glass-topbar, sem backdrop-blur-md e sem border-[var(--border-control)] em Nüwa e CloudAuthButton", () => {
    const headerHtml = renderToStaticMarkup(
      <AiAssistantUiProvider>
        <Header
          darkMode={false}
          onToggleDarkMode={vi.fn()}
          onToggleSidebar={vi.fn()}
          onGoHome={vi.fn()}
          activeTab="prescription"
          onSelectTab={vi.fn()}
          doctor={CONFIGURED_DOCTOR}
          patient={ACTIVE_PATIENT}
          onOpenCommandPalette={vi.fn()}
          onOpenLgpdModal={vi.fn()}
        />
      </AiAssistantUiProvider>,
    );

    const headerTag = headerHtml.match(/<header[^>]*id="prescmed-header"[^>]*>/)?.[0] ?? "";
    expect(headerTag).toContain("surface-glass-topbar");
    expect(headerTag).not.toContain("bg-[var(--surface-card)]");
    expect(headerHtml).not.toContain("backdrop-blur-md");

    const nuwaBtnTag = headerHtml.match(/<button[^>]*id="btn-header-nuwa-ai"[^>]*>/)?.[0] ?? "";
    expect(nuwaBtnTag).toContain("btn-tactile-secondary");
    expect(nuwaBtnTag).not.toContain("border-[var(--border-control)]");

    const headerSrc = readSrc("src/components/Header.tsx");
    expect(headerSrc).not.toContain("border-[var(--border-control)]");
  });

  it("CommandPaletteModal remove bg-[var(--bg-app)] e bg-[var(--surface-card)] nos wrappers internos sobre vidro", () => {
    const paletteHtml = renderToStaticMarkup(
      <AiAssistantUiProvider>
        <CommandPaletteModal
          isOpen={true}
          onClose={vi.fn()}
          onSelectTab={vi.fn()}
          onUsarMedicamento={vi.fn()}
          onOpenPatientModal={vi.fn()}
          onOpenDoctorModal={vi.fn()}
        />
      </AiAssistantUiProvider>,
    );

    expect(paletteHtml).toContain("tactile-modal modal-content");
    expect(paletteHtml).toContain("bg-[var(--surface-modal-subbar)]");
    expect(paletteHtml).not.toContain("bg-[var(--bg-app)]");
    expect(paletteHtml).not.toContain("bg-[var(--surface-card)]");
  });

  it("Modais flutuantes usam cabeçalhos/sub-barras translúcidas preservando inputs rebaixados opacos", () => {
    const backupHtml = renderToStaticMarkup(
      <BackupModal isOpen={true} onClose={vi.fn()} darkMode={false} doctor={CONFIGURED_DOCTOR} />,
    );
    expect(backupHtml).toContain("tactile-modal modal-content");
    expect(backupHtml).toContain("bg-[var(--surface-modal-subbar)]");
    const backupSrc = readSrc("src/components/BackupModal.tsx");
    expect(backupSrc).not.toContain("bg-[var(--bg-app)]");
    expect(backupSrc).toContain(
      "p-4 sm:p-5 border-b border-[var(--hairline)] flex items-center justify-between bg-transparent",
    );

    const patientModalHtml = renderToStaticMarkup(
      <PatientModal
        darkMode={false}
        patient={ACTIVE_PATIENT}
        onSavePatient={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(patientModalHtml).toContain("tactile-modal modal-content");
    expect(patientModalHtml).toContain("tactile-input");
    expect(patientModalHtml).not.toContain("bg-[var(--surface-card)]");

    const lgpdHtml = renderToStaticMarkup(
      <LgpdSecurityModal
        isOpen={true}
        darkMode={false}
        consent={DEFAULT_LGPD_CONSENT}
        isCloudAuthenticated={false}
        onSavePreferences={vi.fn()}
        onAcceptEssentialOnly={vi.fn()}
        onAcceptAll={vi.fn()}
        onSanitizeShiftData={vi.fn()}
        onEraseAllLocalData={vi.fn()}
        onOpenBackupModal={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(lgpdHtml).toContain("bg-[var(--surface-modal-subbar)]");
    expect(lgpdHtml).not.toContain("bg-[var(--bg-app)]");
    expect(lgpdHtml).not.toContain("bg-[var(--surface-card)]");

    const configHtml = renderToStaticMarkup(
      <PrescriptionConfigModal
        darkMode={false}
        doctor={CONFIGURED_DOCTOR}
        onSaveDoctor={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(configHtml).toContain("bg-[var(--surface-modal-subbar)]");
    expect(configHtml).not.toMatch(
      /id="prescription-config-modal-title".*bg-\[var\(--surface-card\)\]/,
    );

    const logoHtml = renderToStaticMarkup(
      <LogoGeneratorModal
        isOpen={true}
        onClose={vi.fn()}
        activeContext={null}
        doctor={CONFIGURED_DOCTOR}
      />,
    );
    expect(logoHtml).toContain("bg-[var(--surface-modal-subbar)]");
    expect(logoHtml).not.toContain("bg-[var(--surface-canvas)]");

    const quickAdmHtml = renderToStaticMarkup(
      <HospitalQuickAdmissionModal isOpen={true} onClose={vi.fn()} onConfirmNewBed={vi.fn()} />,
    );
    expect(quickAdmHtml).toContain("tactile-modal modal-content");
    expect(quickAdmHtml).toContain("bg-[var(--surface-inset)]"); // inputs remain opaque recessed
    const quickAdmSrc = readSrc("src/components/hospital/HospitalQuickAdmissionModal.tsx");
    expect(quickAdmSrc).toContain(
      "border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 bg-transparent",
    );

    const multiHtml = renderToStaticMarkup(
      <HospitalMultimodalImportModal
        isOpen={true}
        activeBedCode="110-15"
        onClose={vi.fn()}
        onApplyExtraction={vi.fn()}
      />,
    );
    expect(multiHtml).toContain("bg-[var(--surface-modal-subbar)]");
    expect(multiHtml).toContain("bg-[var(--surface-inset)]"); // textarea remains recessed opaque
  });

  it("VaultSyncStatusPill não aplica bg-[var(--surface-card-lit)] nem border-[var(--border-medium)] sobre tactile-modal", () => {
    const spy = vi.spyOn(vaultSessionManager, "getSnapshot").mockReturnValue({
      status: "syncing",
      uid: "uid-test",
      lastSyncAt: null,
      lastError: null,
    });
    try {
      const pillHtml = renderToStaticMarkup(<VaultSyncStatusPill onClick={vi.fn()} />);
      expect(pillHtml).toContain("tactile-modal");
      expect(pillHtml).toContain("Sincronizando cofre...");
      expect(pillHtml).not.toContain("bg-[var(--surface-card-lit)]");
      expect(pillHtml).not.toContain("border-[var(--border-medium)]");
    } finally {
      spy.mockRestore();
    }
  });

  it("Adversarial (Review Focus #5): drawers clínicos densos permanecem Satin opaco (sem backdrop-blur nem surface-glass)", () => {
    const protocolDrawerSrc = readSrc("src/components/protocols/ProtocolDetailDrawer.tsx");
    const previewColSrc = readSrc("src/components/prescription/PrescriptionPreviewColumn.tsx");
    const editorDrawerSrc = readSrc("src/components/editor/EditorModelsAndStylesDrawer.tsx");

    for (const src of [protocolDrawerSrc, previewColSrc, editorDrawerSrc]) {
      expect(src).not.toContain("backdrop-blur");
      expect(src).not.toContain("surface-glass");
    }
  });
});

describe("Task 4 TSX — Enxugamento Editorial: Shell & Módulos Ambulatoriais", () => {
  it("Header remove sub-legenda PEC • CFM • A4 preservando macro-módulos e controles", () => {
    const headerHtml = renderToStaticMarkup(
      <AiAssistantUiProvider>
        <Header
          darkMode={false}
          onToggleDarkMode={vi.fn()}
          onToggleSidebar={vi.fn()}
          activeTab="prescription"
          onSelectTab={vi.fn()}
          onOpenCommandPalette={vi.fn()}
          onOpenLgpdModal={vi.fn()}
        />
      </AiAssistantUiProvider>,
    );

    expect(headerHtml).not.toContain("PEC • CFM • A4");
    expect(headerHtml).toContain("Ambulatorial &amp; SUS");
    expect(headerHtml).toContain("Escores CDSS");
    expect(headerHtml).toContain("Hospitalar");
  });

  it("Prescrição enxuga subtítulo do cabeçalho, rótulo da prévia A4 e remove borda manual no Finalizar e salvar preservando alertas", () => {
    const builderHtml = renderToStaticMarkup(
      <PrescriptionBuilder
        darkMode={false}
        doctor={CONFIGURED_DOCTOR}
        patient={ACTIVE_PATIENT}
        onUpdatePatient={vi.fn()}
        items={SAMPLE_ITEMS}
        onUpdateItems={vi.fn()}
        onNavigateToPrint={vi.fn()}
        onOpenPatientModal={vi.fn()}
      />,
    );

    expect(builderHtml).toContain("Prescrição Médica");
    expect(builderHtml).not.toContain("Instrumento clínico • prévia simultânea em folha A4");
    expect(builderHtml).toContain("Alerta de alergia registrado no paciente");

    const previewHtml = renderToStaticMarkup(
      <PrescriptionPreviewColumn
        darkMode={false}
        mobileSection="preview"
        isDoctorConfigured={true}
        porRegime={{ simples: SAMPLE_ITEMS, antimicrobiano: [], controle_especial: [] }}
        regimesComItens={["simples"]}
        regimeAtivo="simples"
        itemsInPreview={SAMPLE_ITEMS}
        itemsCount={1}
        regimeLabels={REGIME_LABELS}
        doctor={CONFIGURED_DOCTOR}
        patient={ACTIVE_PATIENT}
        activeContext={null}
        copiedSuccess={false}
        isPediatricDrawerOpen={false}
        pediatricDrawerRef={{ current: null }}
        onSelectPreviewRegime={vi.fn()}
        onNavigateToPrint={vi.fn()}
        onSendWhatsApp={vi.fn()}
        onCopyText={vi.fn()}
        onClosePediatricDrawer={vi.fn()}
        onUpdatePatientWeight={vi.fn()}
        onAddPediatricItem={vi.fn()}
      />,
    );

    expect(previewHtml).toContain("Prévia A4");
    expect(previewHtml).not.toContain("Prévia da folha A4 — fiel à impressão");

    const quickCardSrc = readSrc("src/components/prescription/PatientQuickCard.tsx");
    expect(quickCardSrc).not.toContain("border-[var(--clinical)]");

    const quickCardHtml = renderToStaticMarkup(
      <PatientQuickCard
        patient={ACTIVE_PATIENT}
        onUpdatePatient={vi.fn()}
        onOpenPatientModal={vi.fn()}
      />,
    );
    expect(quickCardHtml).toContain('id="quick-patient-name"');
    expect(quickCardHtml).toContain('id="quick-patient-weight"');
  });

  it("Protocolos remove sub-legenda longa, mostra contador apenas sob filtro e move aviso médico para o rodapé após o catálogo", () => {
    const defaultHtml = renderToStaticMarkup(
      <PrescriptionsAndProtocolsView
        patient={ACTIVE_PATIENT}
        onAddPrescriptionItems={vi.fn()}
        onNavigateToPrescription={vi.fn()}
      />,
    );

    expect(defaultHtml).not.toContain("Condutas clínicas atualizadas (A–Z)");
    expect(defaultHtml).not.toContain("patologias em ordem alfabética");
    expect(defaultHtml).not.toContain("57 de 57");

    const noticeIdx = defaultHtml.indexOf("responsabilidade exclusiva do médico assistente");
    const firstCatalogCardIdx = defaultHtml.indexOf("protocol-card-cv");
    expect(noticeIdx).toBeGreaterThan(-1);
    expect(firstCatalogCardIdx).toBeGreaterThan(-1);
    expect(noticeIdx).toBeGreaterThan(firstCatalogCardIdx);

    const filteredHtml = renderToStaticMarkup(
      <PrescriptionsAndProtocolsView
        patient={ACTIVE_PATIENT}
        initialSearchQuery="asma"
        onAddPrescriptionItems={vi.fn()}
        onNavigateToPrescription={vi.fn()}
      />,
    );
    expect(filteredHtml).toMatch(/\d+\s+de\s+57/);
  });

  it("ClinicalDocumentsHub e SusCatalogListView enxugam cabeçalhos/badges repetidos preservando WAI-ARIA e zero botões aninhados", () => {
    const docsHubHtml = renderToStaticMarkup(
      <ClinicalDocumentsHub
        darkMode={false}
        patient={ACTIVE_PATIENT}
        doctor={CONFIGURED_DOCTOR}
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

    expect(docsHubHtml).toContain('role="tablist"');
    expect(docsHubHtml).toContain("Lucas Andrade");
    expect(docsHubHtml).toContain("18,5 kg");
    expect(docsHubHtml).toContain("2d");
    expect(docsHubHtml).toContain("Cardiologia");
    expect(docsHubHtml).not.toContain(
      "bg-[var(--surface-chip-muted)] text-[var(--ink-primary)] border border-[var(--hairline)] clinical-tabular-nums",
    );

    const apacDoc = SUS_DOCUMENTS_CATALOG.find((d) => d.id === "apac_principal");
    if (!apacDoc) throw new Error("apac_principal ausente no catálogo SUS");
    const susHtml = renderToStaticMarkup(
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

    expect(susHtml).not.toContain("Documentos &amp; Requisições Oficiais do SUS");
    expect(susHtml).not.toContain("9 modelos A4 editáveis");
    expect(susHtml).not.toContain("A4 Editável");
    expect(susHtml).toContain('id="sus-catalog-search"');
    expect(susHtml).toContain("Central A4 Vetorial");
    expect(susHtml).toContain(apacDoc.description);
    expect(susHtml).toContain("SIGTAP");
    expect(susHtml).toContain(`aria-label="Selecionar ${apacDoc.shortTitle}"`);
    expect(susHtml).toContain(`aria-label="Preencher ${apacDoc.shortTitle}"`);
    expect(susHtml).toContain("min-h-[44px]");
    expect(susHtml).not.toContain('role="button"');
    // Zero nested <button> inside <button>
    expect(susHtml).not.toMatch(/<button\b[^>]*>(?:(?!<\/button>).)*<button\b/s);
  });
});
