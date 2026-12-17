import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AcoesDaReceita } from "../components/AcoesDaReceita";
import { CidSearchBar } from "../components/CidSearchBar";
import { ClinicalDocumentsHub } from "../components/ClinicalDocumentsHub";
import { ReferralFormSection } from "../components/ReferralFormSection";
import { ChatComposerBox } from "../components/ui/ChatComposerBox";
import { ToggleSwitch } from "../components/ui/ToggleSwitch";
import {
  createDefaultCertificate,
  createDefaultReferral,
  DEFAULT_DOCTOR,
  DEFAULT_PATIENT,
} from "../hooks/usePrescriptionSession";

const SRC_ROOT = path.resolve(__dirname, "..");

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(SRC_ROOT, relPath), "utf8");
}

describe("ui-kits v2.7 — ToggleSwitch, Composer Google AI Studio, Acrílico Leve & 7 Correções de Tela", () => {
  it("ToggleSwitch usa trilho proporcional sem círculo verde 44x44 e aplica foco no trilho da pílula", () => {
    const htmlOn = renderToStaticMarkup(
      <ToggleSwitch
        id="test-switch-on"
        checked={true}
        onChange={vi.fn()}
        ariaLabel="Ativar busca web"
        testId="test-switch"
      />,
    );
    const htmlOff = renderToStaticMarkup(
      <ToggleSwitch
        id="test-switch-off"
        checked={false}
        onChange={vi.fn()}
        ariaLabel="Ativar busca web"
        size="sm"
        compactHitArea
      />,
    );

    expect(htmlOn).toContain('role="switch"');
    expect(htmlOn).toContain('aria-checked="true"');
    expect(htmlOn).toContain('data-switch-track="true"');
    expect(htmlOn).toContain("group-focus-visible:outline-2");
    expect(htmlOn).not.toContain(
      "min-w-[44px] flex-shrink-0 items-center justify-center cursor-pointer rounded-full",
    );
    expect(htmlOn).not.toContain("focus-visible:ring-2");

    expect(htmlOff).toContain('aria-checked="false"');
    expect(htmlOff).toContain("h-[18px] w-8");
  });

  it("ChatComposerBox renderiza menu + estilo Google AI Studio (Enviar arquivo + switches Web/Thinking/PII) e Ditar/Enviar internos sem importar ai/", () => {
    const composerSrc = readSrc("components/ui/ChatComposerBox.tsx");
    expect(composerSrc.split(/\r?\n/).length).toBeLessThanOrEqual(600);
    expect(composerSrc).not.toMatch(/from\s+["'].*\/ai\//);
    expect(composerSrc).not.toMatch(/from\s+["'].*\/services\/api\//);

    const html = renderToStaticMarkup(
      <ChatComposerBox
        value="Avaliar conduta clínica"
        onChange={vi.fn()}
        onKeyDown={vi.fn()}
        placeholder="Digite aqui..."
        ariaLabel="Mensagem do chat"
        defaultToolsMenuOpen={true}
        attachAction={{
          label: "Enviar arquivo",
          description: "PDF, DOCX ou foto",
          onClick: vi.fn(),
        }}
        toggles={[
          {
            id: "web",
            label: "Busca na Web",
            description: "Fontes Tier 1/2",
            activeChipLabel: "Web",
            icon: "search",
            checked: true,
            onToggle: vi.fn(),
            testId: "web-chip",
            switchTestId: "web-switch",
          },
          {
            id: "thinking",
            label: "Thinking",
            description: "Análise Profunda",
            activeChipLabel: "Thinking",
            icon: "neurology",
            checked: false,
            onToggle: vi.fn(),
            testId: "thinking-chip",
            switchTestId: "thinking-switch",
          },
          {
            id: "pii",
            label: "Ocultar PII (LGPD)",
            description: "Redação automática",
            activeChipLabel: "PII Oculta",
            offChipLabel: "PII Visível",
            icon: "verified_user",
            checked: false,
            onToggle: vi.fn(),
            showActiveChip: false,
            showWarningChipWhenOff: true,
            testId: "pii-chip",
            switchTestId: "pii-switch",
          },
        ]}
        dictation={{
          isRecording: false,
          isTranscribing: false,
          recordingSec: 0,
          onToggle: vi.fn(),
          onCancel: vi.fn(),
        }}
        isStreaming={false}
        canSend={true}
        onSend={vi.fn()}
        onAbort={vi.fn()}
      />,
    );

    expect(html).toContain('data-testid="chat-composer-tools-menu"');
    expect(html).toContain("tactile-dropdown");
    expect(html).toContain("Enviar arquivo");
    expect(html).toContain("Busca na Web");
    expect(html).toContain("Thinking");
    expect(html).toContain("Ocultar PII (LGPD)");
    expect(html).toContain('data-testid="web-switch"');
    expect(html).toContain('data-testid="thinking-switch"');
    expect(html).toContain('data-testid="pii-switch"');
    // Chip ativo Web + chip de alerta PII Visível (Thinking está OFF logo não ocupa espaço)
    expect(html).toContain('data-testid="web-chip"');
    expect(html).not.toContain('data-testid="thinking-chip"');
    expect(html).toContain('data-testid="pii-chip"');
    expect(html).toContain("PII Visível");
    // Ditar e Enviar dentro da própria caixa
    expect(html).toContain("Ditar");
    expect(html).toContain("Enviar");
    expect(html).toContain("placeholder:text-[var(--text-placeholder)]");
  });

  it("valida as 7 correções de tela (Editor A4, Prioritário sem quebra, CID-10 limpo, Especialidade centralizada, Encaminhamentos e Atestados)", () => {
    // Imagem 0: Editor A4 apenas
    const actionsHtml = renderToStaticMarkup(
      <AcoesDaReceita
        itemsCount={1}
        isMedicoConfigurado={true}
        onNavigateToPrint={vi.fn()}
        onNavigateToEditor={vi.fn()}
        onSendWhatsApp={vi.fn()}
        onCopyText={vi.fn()}
        copiedSuccess={false}
      />,
    );
    expect(actionsHtml).toContain("Editor A4");
    expect(actionsHtml).not.toContain("Editor de Folha A4");

    // Imagens 1, 2, 3, 4, 5: ReferralFormSection + CidSearchBar
    const referralHtml = renderToStaticMarkup(
      <ReferralFormSection
        darkMode={false}
        patient={DEFAULT_PATIENT}
        doctor={DEFAULT_DOCTOR}
        referral={{ ...createDefaultReferral(), priority: "prioritario" }}
        onUpdateReferral={vi.fn()}
        onPatientNameChange={vi.fn()}
        onPatientDocChange={vi.fn()}
        onNavigateToPrint={vi.fn()}
      />,
    );
    // Imagem 5
    expect(referralHtml).toContain(">Encaminhamentos</h2>");
    expect(referralHtml).not.toContain("Guia de Encaminhamento");
    // Imagem 1
    expect(referralHtml).toContain(">Eletivo</button>");
    expect(referralHtml).toContain(">Prioritário</button>");
    expect(referralHtml).toContain(">Urgente</button>");
    expect(referralHtml).toContain("@[54rem]:col-span-5");
    // Imagem 4
    expect(referralHtml).toContain("pcm-select tactile-input appearance-none");
    expect(referralHtml).toContain(">expand_more</span>");
    // Imagem 2
    expect(referralHtml).toContain(">CID-10</h4>");
    expect(referralHtml).not.toContain("Buscador de CID-10 para Encaminhamento");
    expect(referralHtml).not.toContain("Clique no diagnóstico para preencher");
    // Imagem 3 (label visual omitido, mantendo sr-only para acessibilidade)
    expect(referralHtml).toContain('class="sr-only">Pesquisar Qualquer Diagnóstico CID-10</label>');

    // CidSearchBar com hideLabel=false continua exibindo label normal em Atestados
    const cidVisibleHtml = renderToStaticMarkup(
      <CidSearchBar darkMode={false} onSelectCid={vi.fn()} hideLabel={false} />,
    );
    expect(cidVisibleHtml).toContain("Buscador de Diagnóstico &amp; Código CID-10");

    // Imagem 6: Atestados e Encaminhamentos no Hub
    const hubHtml = renderToStaticMarkup(
      <ClinicalDocumentsHub
        darkMode={false}
        patient={DEFAULT_PATIENT}
        doctor={DEFAULT_DOCTOR}
        certificate={createDefaultCertificate()}
        onUpdateCertificate={vi.fn()}
        referral={createDefaultReferral()}
        onUpdateReferral={vi.fn()}
        selectedExams={[]}
        onUpdateSelectedExams={vi.fn()}
        clinicalIndication=""
        onUpdateClinicalIndication={vi.fn()}
        onNavigateToPrint={vi.fn()}
      />,
    );
    expect(hubHtml).toContain(">Atestados</span>");
    expect(hubHtml).toContain(">Encaminhamentos</span>");
    expect(hubHtml).not.toContain(">Atestado médico</span>");
  });

  it("calibra placeholders fantasma Light/Dark, retroiluminação Dark em flutuantes e acrílico leve na Nüwa dentro dos tetos de linhas", () => {
    const indexCss = readSrc("index.css");
    const darkCss = readSrc("styles/dark-theme.css");
    const hybridGlassCss = readSrc("styles/hybrid-glass.css");
    const aiAcrylicCss = readSrc("styles/ai-acrylic.css");
    const satinSurfaceCss = readSrc("styles/satin-surface.css");

    expect(indexCss).toContain("--text-placeholder: oklch(0.610 0.010 248);");
    expect(indexCss).toContain("--accent-focus: oklch(0.420 0.055 248);");
    expect(indexCss).toContain("--shadow-latched:");
    expect(darkCss).toContain("--text-placeholder: oklch(0.495 0.006 262);");
    expect(darkCss).toContain("--floating-backlight-rim: oklch(0.88 0.018 248 / 0.14);");
    expect(darkCss).toContain("--floating-backlight-aura: oklch(0.66 0.036 242 / 0.16);");
    expect(satinSurfaceCss).toContain("color: var(--text-placeholder);");

    expect(hybridGlassCss).toContain("var(--floating-backlight-rim)");
    expect(hybridGlassCss).toContain("var(--floating-backlight-aura)");
    expect(hybridGlassCss).not.toContain("0 0 0 1px var(--floating-backlight-rim)");
    expect(hybridGlassCss.split(/\r?\n/).length).toBeLessThanOrEqual(220);

    expect(aiAcrylicCss).toContain("--ai-acrylic-bg: oklch(0.985 0.005 248 / 0.56);");
    expect(aiAcrylicCss).toContain("--ai-acrylic-bg: oklch(0.145 0.010 262 / 0.64);");
    expect(aiAcrylicCss).toContain("brightness(1.08)");
    expect(aiAcrylicCss).toContain(".surface-ai-acrylic .tactile-dropdown");
    expect(aiAcrylicCss).toContain(".surface-ai-acrylic .ai-a2ui-card");
    expect(aiAcrylicCss).toContain("var(--floating-backlight-aura)");
    expect(aiAcrylicCss).not.toContain("0 0 0 1px var(--floating-backlight-rim)");
    expect(aiAcrylicCss.split(/\r?\n/).length).toBeLessThanOrEqual(220);
  });
});
