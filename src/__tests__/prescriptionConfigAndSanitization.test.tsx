import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DocumentoClinico } from "../components/documento/DocumentoClinico";
import { EditorTwoViasCanvas } from "../components/editor/EditorTwoViasCanvas";
import { INITIAL_EDITOR_CONTENT } from "../components/editor/editorConfigAndFormatters";
import { buildPresetQuickTemplatePayload } from "../components/editor/editorDocumentPayloads";
import { PrescribedItemsList } from "../components/prescription/PrescribedItemsList";
import { PrescriptionConfigModal } from "../components/settings/PrescriptionConfigModal";
import { WatermarkOverlay } from "../components/WatermarkOverlay";
import { EXEMPLO_MEDICO, EXEMPLO_PACIENTE } from "../data/exemplos";
import { clonePrescriptionModelItems } from "../hooks/usePrescriptionModels";
import { buildSyncableDoctorProfilePayload } from "../services/cloud/cloudSyncManager";
import { LGPD_CANCEL_AUTOSAVE_EVENT, lgpdConsentService } from "../services/lgpdConsentService";
import type {
  DoctorProfile,
  Patient,
  PrescriptionItem,
  SavedDocument,
  WorkContext,
} from "../types";
import { orientacaoDoDocumento } from "../utils/documentoClinico";
import { classificarReceita, escalarRegimeItem } from "../utils/isSpecialControlOrAntibiotic";
import {
  ACTIVE_CONTEXT_STORAGE_KEY,
  CANONICAL_FONT_OPTIONS,
  createDefaultNationalWorkContexts,
  isUntouchedLegacyPresetTemplate,
  LEGACY_ACTIVE_CONTEXT_STORAGE_KEY,
  LEGACY_PRESET_TEMPLATE_IDS,
  normalizeFontFamilyId,
  normalizeSavedDocument,
  normalizeWorkContext,
  resolveEffectiveSheetConfig,
  SHEET_CONFIG_PRESETS,
} from "../utils/prescriptionConfig";
import { sanitizeImageAssetUrl, sanitizeSvgDataUrl } from "../utils/sanitizeHtml";

const DOCTOR: DoctorProfile = {
  name: "Dra. Helena Costa",
  crm: "123456",
  crmState: "SP",
  specialty: "Clínica Médica",
  rqe: "9876",
  cityState: "São Paulo - SP",
  phone: "(11) 99999-0000",
  email: "helena@clinica.med.br",
};

const PATIENT: Patient = {
  id: "pat-1",
  name: "Maria Clara Souza",
  weightKg: 62,
  ageText: "34 anos",
  gender: "female",
  sex: "F",
  documentNumber: "123.456.789-00",
  address: "Rua das Flores, 100",
  city: "São Paulo",
  state: "SP",
  allergies: [],
};

const RX_SIMPLES: PrescriptionItem = {
  id: "rx-s1",
  name: "Dipirona Sódica 500 mg",
  presentation: "Comprimidos",
  route: "Oral",
  quantity: "10 comprimidos",
  doseCalculatedText: "1 comprimido",
  frequencyText: "6/6h",
  scheduleInterval: "6/6h",
  scheduleTimes: [],
  instructions: "Tomar 1 comprimido por via oral de 6 em 6 horas se dor ou febre.",
  isContinuous: false,
};

const RX_ATB: PrescriptionItem = {
  ...RX_SIMPLES,
  id: "rx-a1",
  name: "Amoxicilina 500 mg",
  quantity: "21 cápsulas",
  instructions: "Tomar 1 cápsula de 8 em 8 horas por 7 dias.",
};

const RX_CONTROLADO: PrescriptionItem = {
  ...RX_SIMPLES,
  id: "rx-c1",
  name: "Sertralina 50 mg",
  quantity: "60 comprimidos",
  instructions: "Tomar 1 comprimido pela manhã.",
};

describe("Sanitização, Configuração Unificada de Receitas e Limites Adversariais (v2)", () => {
  it("elimina PII de terceiros e erros sanitários dos defaults nacionais, exemplos e presets do editor", () => {
    const defaults = createDefaultNationalWorkContexts(1700000000000);
    expect(defaults).toHaveLength(3);
    const serializedDefaults = JSON.stringify({
      defaults,
      EXEMPLO_MEDICO,
      EXEMPLO_PACIENTE,
      INITIAL_EDITOR_CONTENT,
    });
    expect(serializedDefaults).not.toMatch(
      /Giseli|4493|1866|146,7|T21\.2|Osvaldo Piana|Oswaldo Cruz|2678942|2678950|Campos Sales|Jorge Teixeira/i,
    );
    expect(INITIAL_EDITOR_CONTENT).toBe("<p></p>");
    expect(INITIAL_EDITOR_CONTENT).not.toMatch(/amoxicilina|dipirona/i);

    const especialPreset = buildPresetQuickTemplatePayload("receita_especial", PATIENT, []);
    expect(especialPreset.templateHtml).toContain("Amitriptilina");
    expect(especialPreset.templateHtml).toContain("Sertralina");
    expect(especialPreset.templateHtml).not.toMatch(/clonazepam/i);

    expect(fs.existsSync(path.resolve(process.cwd(), "src/data/presetClinicalTemplates.ts"))).toBe(
      false,
    );
    expect(fs.existsSync(path.resolve(process.cwd(), "public/watermarks/pagina-sus.pdf"))).toBe(
      false,
    );
  });

  it("impõe travas YMYL em antimicrobiano e controle especial mesmo sob configurações adversariais de papel pré-timbrado, retrato e 13pt", () => {
    const adversarialContext: WorkContext = {
      ...createDefaultNationalWorkContexts()[2],
      sheetConfig: {
        simpleRxLayout: "portrait_full",
        fontFamilyId: "cormorant",
        baseFontSize: 13,
        showHeader: false,
        headerSpacerMm: 32,
        showFooter: false,
      },
      watermarkType: "sus_double",
      watermarkOpacity: 0.9, // adversarial fora de faixa (clamp -> 0.20)
    };

    // Receita simples obedece portrait_full, showHeader:false, showFooter:false, Cormorant weight 500
    const effSimples = resolveEffectiveSheetConfig(adversarialContext, "receita_simples");
    expect(effSimples.orientation).toBe("portrait");
    expect(effSimples.viaLayout).toBe("1-via");
    expect(effSimples.fontWeight).toBe(500);
    expect(effSimples.effectiveFontSizePt).toBe(13);
    expect(effSimples.showHeader).toBe(false);
    expect(effSimples.headerSpacerMm).toBe(32);
    expect(effSimples.showFooter).toBe(false);
    expect(effSimples.watermarkOpacity).toBe(0.2);
    expect(orientacaoDoDocumento("prescription", adversarialContext)).toBe("portrait");

    // Antimicrobiano e Controle Especial: SEMPRE landscape + 2-vias + clamp <= 11pt + blocos legais obrigatórios
    for (const regime of ["receita_antimicrobiano", "receita_controle_especial"] as const) {
      const eff = resolveEffectiveSheetConfig(adversarialContext, regime);
      expect(eff.orientation).toBe("landscape");
      expect(eff.viaLayout).toBe("2-vias");
      expect(eff.effectiveFontSizePt).toBe(11);
      expect(eff.isCompactFontClamped).toBe(true);
      expect(eff.mandatoryRegulatoryBlocks).toBe(true);
    }
    expect(orientacaoDoDocumento("antimicrobial_prescription", adversarialContext)).toBe(
      "landscape",
    );
    expect(orientacaoDoDocumento("special_prescription", adversarialContext)).toBe("landscape");

    // Renderização real: blocos legais obrigatórios jamais somem sob showHeader:false / showFooter:false
    const html344 = renderToStaticMarkup(
      <DocumentoClinico
        tipo="special_prescription"
        doctor={DOCTOR}
        patient={PATIENT}
        activeContext={adversarialContext}
        prescriptionItems={[RX_CONTROLADO]}
      />,
    );
    expect(html344).toContain("Identificação do emitente");
    expect(html344).toContain("Identificação do comprador");
    expect(html344).toContain("Identificação do fornecedor");
    expect(html344).toContain("1ª via — Farmácia (retenção)");
    expect(html344).toContain("2ª via — Paciente (orientação)");
    expect(html344).toContain('data-preprinted-spacer-mm="32"');
    expect(html344).toContain("Cormorant Garamond");

    const htmlAtb = renderToStaticMarkup(
      <DocumentoClinico
        tipo="antimicrobial_prescription"
        doctor={DOCTOR}
        patient={PATIENT}
        activeContext={adversarialContext}
        prescriptionItems={[RX_ATB]}
      />,
    );
    expect(htmlAtb).toContain("RDC Anvisa nº 471/2021");
    expect(htmlAtb).toContain("Dispensação — preenchimento da farmácia");

    // Paridade do EditorTwoViasCanvas sobre a mesma ReceitaViaShell
    const editor2ViasHtml = renderToStaticMarkup(
      <EditorTwoViasCanvas
        editor={null}
        doctor={DOCTOR}
        activeContext={adversarialContext}
        headerConfig={{ showHeader: false, showFooter: false, showPatientBanner: true }}
        logoConfig={{ position: "top-left", size: "md", visible: false }}
        patient={PATIENT}
        editorDomHtml="<p>Sertralina 50 mg</p>"
        editorHtml="<p>Sertralina 50 mg</p>"
        regime="controle_especial"
        fontFamilyId="cormorant"
        baseFontSize={13}
      />,
    );
    expect(editor2ViasHtml).toContain("Identificação do comprador");
    expect(editor2ViasHtml).toContain("Identificação do fornecedor");
    expect(editor2ViasHtml).toContain("Orientações ao paciente (Portaria SVS/MS nº 344/98)");

    // Marca d'água sus_double faz fallback limpo para única em retrato (1 imagem, não 2)
    const wmPortrait = renderToStaticMarkup(
      <WatermarkOverlay type="sus_double" orientation="portrait" />,
    );
    expect((wmPortrait.match(/<img /g) || []).length).toBe(1);
    const wmLandscape = renderToStaticMarkup(
      <WatermarkOverlay type="sus_double" orientation="landscape" />,
    );
    expect((wmLandscape.match(/<img /g) || []).length).toBe(2);
  });

  it("sanitiza SVGs maliciosos em TS puro (Node/Browser) sem DOMPurify e bloqueia protocolos perigosos", () => {
    const xssSvg = `<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(2)</script><foreignObject><body onload="evil()"></body></foreignObject><use href="https://evil.test/x.svg#a"/><a href="javascript:alert(3)"><circle cx="10" cy="10" r="8" onclick="pwn()"/></a></svg>`;
    const encoded = `data:image/svg+xml;base64,${Buffer.from(xssSvg, "utf8").toString("base64")}`;
    const cleaned = sanitizeSvgDataUrl(encoded);
    expect(cleaned).not.toBeNull();
    const decoded = decodeURIComponent(cleaned!.split(",")[1]);
    expect(decoded).not.toMatch(
      /<script|onload=|onclick=|<foreignobject|javascript:|https:\/\/evil/i,
    );
    expect(decoded).toContain("<circle");

    expect(sanitizeImageAssetUrl("javascript:alert(1)")).toBeUndefined();
    expect(sanitizeImageAssetUrl("data:text/html;base64,PHNjcmlwdD4=")).toBeUndefined();
    expect(sanitizeImageAssetUrl("/logos/../../etc/passwd")).toBeUndefined();
    expect(sanitizeImageAssetUrl("/logos/sus.png")).toBe("/logos/sus.png");
  });

  it("identifica presets legados intactos por fingerprint mesmo com updatedAt=Date.now() e preserva cópias editadas", () => {
    expect(LEGACY_PRESET_TEMPLATE_IDS).toHaveLength(7);

    // Preset editado pelo médico (mesmo ID e createdAt antigo, mas título/conteúdo alterado) NÃO é purgado
    const editedDoc: SavedDocument = {
      id: "tpl-receita-ubs-pvh",
      title: "Minha Receita Personalizada",
      contentJson: null,
      contentHtml: "<p>Conteúdo customizado pelo médico</p>",
      contextId: "ctx-ubs",
      isTemplate: true,
      createdAt: 1727500000000,
      updatedAt: Date.now(),
    };
    expect(isUntouchedLegacyPresetTemplate(editedDoc)).toBe(false);

    // Normalização preserva updatedAt original e mantém <= 19 chaves de topo (< 30 do Firestore)
    const legacyCtx = {
      ...createDefaultNationalWorkContexts(1700000000000)[0],
      updatedAt: 1711111111111,
      doctorCredentials: { crm: "999", uf: "RO" },
      documentFormatting: {
        headerType: "custom_logo" as const,
        prescriptionViaCount: 2 as const,
        showCnesOnHeader: true,
        referralModel: "sus_regulation" as const,
        examHeaderTitle: "EXAMES",
      },
    };
    const normalizedCtx = normalizeWorkContext(legacyCtx);
    expect(normalizedCtx.updatedAt).toBe(1711111111111);
    expect(Object.keys(normalizedCtx).length).toBeLessThanOrEqual(20);
    expect("doctorCredentials" in normalizedCtx).toBe(false);
    expect("documentFormatting" in normalizedCtx).toBe(false);
  });

  it("valida limites de Firestore (DoctorProfile sem PII de paciente, <= 20 chaves) e invariante SavedDocument", () => {
    const dirtyDoctor = {
      ...DOCTOR,
      patientName: "Paciente Secreto",
      allergies: ["Dipirona"],
    } as DoctorProfile & Record<string, unknown>;
    const syncPayload = buildSyncableDoctorProfilePayload(dirtyDoctor);
    expect(Object.keys(syncPayload).length).toBeLessThanOrEqual(20);
    expect("patientName" in syncPayload).toBe(false);
    expect("allergies" in syncPayload).toBe(false);
    expect(syncPayload.crm).toBe("123456");

    const rulesSrc = fs.readFileSync(path.resolve(process.cwd(), "firestore.rules"), "utf8");
    expect(rulesSrc).toContain("isValidDoctorProfileDoc");
    expect(rulesSrc).toContain("profileId == 'doctor'");

    const normalizedDoc = normalizeSavedDocument({
      id: "rx-m1",
      title: "Modelo Teste",
      contentJson: null,
      contentHtml: "",
      contextId: "general",
      isTemplate: true,
      prescriptionItems: [RX_SIMPLES],
      typography: "jakarta",
      createdAt: 1,
      updatedAt: 2,
    });
    expect(normalizedDoc.documentKind).toBe("prescription_model");
    expect(normalizedDoc.isTemplate).toBe(true);
    expect(normalizedDoc.contextId).toBe("global");
    expect(normalizedDoc.typography).toBe("ibm-plex");
    expect(Object.keys(normalizedDoc).length).toBeLessThanOrEqual(30);
    expect(normalizeFontFamilyId("serif")).toBe("cormorant");
    expect(CANONICAL_FONT_OPTIONS).toHaveLength(4);
    expect(SHEET_CONFIG_PRESETS).toHaveLength(4);
  });

  it("garante catraca sanitária unidirecional (sem rebaixamento), novas substâncias hospitalares e UUIDs únicos em modelos", () => {
    // Novos fármacos hospitalares e controlados
    for (const atb of [
      "Cefepime 1g",
      "Piperacilina + Tazobactam",
      "Teicoplanina 400 mg",
      "Polimixina B",
      "Ertapenem 1g",
    ]) {
      expect(classificarReceita(atb)).toBe("antimicrobiano");
    }
    for (const ctrl of ["Canabidiol 200 mg/mL", "Esketamina spray nasal"]) {
      expect(classificarReceita(ctrl)).toBe("controle_especial");
    }

    // Escalação permitida: simples -> antimicrobiano -> controle_especial
    const promotedAtb = escalarRegimeItem(RX_SIMPLES, "antimicrobiano");
    expect(classificarReceita(promotedAtb)).toBe("antimicrobiano");
    const promotedCtrl = escalarRegimeItem(promotedAtb, "controle_especial");
    expect(classificarReceita(promotedCtrl)).toBe("controle_especial");

    // Rebaixamento estritamente bloqueado (adversarial)
    expect(classificarReceita(escalarRegimeItem(RX_ATB, "simples"))).toBe("antimicrobiano");
    expect(classificarReceita(escalarRegimeItem(RX_CONTROLADO, "simples"))).toBe(
      "controle_especial",
    );
    expect(classificarReceita(escalarRegimeItem(RX_CONTROLADO, "antimicrobiano"))).toBe(
      "controle_especial",
    );

    // UI da lista omite botões redundantes de escalação manual em 2 vias, mantendo selo automático do item controlado
    const listHtml = renderToStaticMarkup(
      <PrescribedItemsList
        items={[RX_SIMPLES, RX_CONTROLADO]}
        editingItemId={null}
        regimesComItens={["simples", "controle_especial"]}
        porRegime={{
          simples: [RX_SIMPLES],
          antimicrobiano: [],
          controle_especial: [RX_CONTROLADO],
        }}
        itensEmDuasVias={1}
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
    expect(listHtml).not.toContain("Emitir como antimicrobiano (2 vias)");
    expect(listHtml).not.toContain("Emitir como controle especial (2 vias)");
    expect(listHtml).toContain("Controle especial • 2 vias");

    // Clonagem de modelos gera UUIDs únicos e reclassifica regime sanitário
    const cloned1 = clonePrescriptionModelItems([RX_ATB, RX_SIMPLES]);
    const cloned2 = clonePrescriptionModelItems([RX_ATB, RX_SIMPLES]);
    expect(cloned1[0].id).not.toBe(RX_ATB.id);
    expect(cloned1[0].id).not.toBe(cloned2[0].id);
    expect(cloned1[0].regimeReceita).toBe("antimicrobiano");
    expect(cloned1[0].isSpecialControl).toBe(true);
  });

  it("renderiza modal unificado de 3 abas e limpa prefixos prescmed_ e pcm_ + dispara cancelamento de autosave na LGPD", async () => {
    const contexts = createDefaultNationalWorkContexts();
    const modalHtml = renderToStaticMarkup(
      <PrescriptionConfigModal
        darkMode={false}
        doctor={DOCTOR}
        onSaveDoctor={vi.fn()}
        onClose={vi.fn()}
        contexts={contexts}
        activeContext={contexts[0]}
        onSaveContext={vi.fn()}
        initialTab="sheet"
      />,
    );
    expect(modalHtml).toContain("Configurações de Receitas e Perfil");
    expect(modalHtml).toContain("Médico");
    expect(modalHtml).toContain("Locais &amp; Timbre");
    expect(modalHtml).toContain("Folha &amp; Impressão");
    expect(modalHtml).toContain("Layout da Receita Simples");

    // LGPD: varredura de prescmed_* e pcm_* + evento de cancelamento de autosave
    const store = new Map<string, string>([
      [ACTIVE_CONTEXT_STORAGE_KEY, "ctx-ubs"],
      [LEGACY_ACTIVE_CONTEXT_STORAGE_KEY, "ctx-old"],
      ["prescmed_patient", '{"name":"Teste"}'],
    ]);
    const dispatched: string[] = [];
    const fakeStorage = {
      get length() {
        return store.size;
      },
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
    };
    const prevWin = (globalThis as Record<string, unknown>).window;
    const prevLs = (globalThis as Record<string, unknown>).localStorage;
    (globalThis as Record<string, unknown>).localStorage = fakeStorage;
    (globalThis as Record<string, unknown>).window = {
      localStorage: fakeStorage,
      dispatchEvent: (ev: Event) => {
        dispatched.push(ev.type);
        return true;
      },
    };
    try {
      await lgpdConsentService.eraseAllLocalData();
      expect(store.size).toBe(0);
      expect(dispatched).toContain(LGPD_CANCEL_AUTOSAVE_EVENT);
    } finally {
      (globalThis as Record<string, unknown>).window = prevWin;
      (globalThis as Record<string, unknown>).localStorage = prevLs;
    }
  });
});
