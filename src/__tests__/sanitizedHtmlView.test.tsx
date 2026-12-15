import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { shouldDeselectFreeLogoOnClick } from "../components/DocumentEditorView";
import { EditorSheetViewport } from "../components/editor/EditorSheetViewport";
import {
  parseSanitizedHtmlToNodes,
  SanitizedHtmlView,
} from "../components/editor/SanitizedHtmlView";
import type { DoctorProfile, Patient } from "../types";

const sampleDoctor: DoctorProfile = {
  name: "Dra. Ana Paula",
  crm: "12345",
  crmState: "SP",
  specialty: "Clínica Médica",
  clinicName: "UBS Central",
  address: "Rua A, 100",
  cityState: "São Paulo - SP",
  phone: "(11) 3333-4444",
  email: "ana@exemplo.med.br",
  showSignature: true,
};

const samplePatient: Patient = {
  id: "pat-1",
  name: "João da Silva",
  documentNumber: "123.456.789-00",
  weightKg: 70,
  gender: "male",
  allergies: [],
};

describe("SanitizedHtmlView — Parser quote-aware, entidades numéricas e sanitização A4", () => {
  it("renderiza marcação rica do Tiptap (tabelas, listas, estilos inline, br e links) sem dangerouslySetInnerHTML", () => {
    const richHtml = [
      '<h2 style="text-align: center; font-weight: bold;">Receituário Clínico</h2>',
      "<p>Tomar <strong>Amoxicilina 500 mg</strong><br />a cada <em>8 horas</em> por <u>7 dias</u>.</p>",
      "<ul><li>Hidratação oral</li><li>Retorno em 48h</li></ul>",
      "<ol><li>Uso oral</li></ol>",
      '<table><thead><tr><th colspan="2">Posologia</th></tr></thead><tbody><tr><td>Manhã</td><td>1 cp</td></tr></tbody></table>',
      '<p>Ref.: <a href="https://www.gov.br/saude" target="_blank" rel="noopener noreferrer">MS</a></p>',
    ].join("");

    const rendered = renderToStaticMarkup(
      <SanitizedHtmlView className="ProseMirror via-preview-content" html={richHtml} />,
    );

    expect(rendered).toContain('class="ProseMirror via-preview-content"');
    expect(rendered).toContain("<h2");
    expect(rendered).toContain("text-align:center");
    expect(rendered).toContain("<strong>Amoxicilina 500 mg</strong>");
    expect(rendered).toContain("<br/>");
    expect(rendered).toContain("<ul><li>Hidratação oral</li><li>Retorno em 48h</li></ul>");
    expect(rendered).toContain("<ol><li>Uso oral</li></ol>");
    expect(rendered).toContain('<th colSpan="2">Posologia</th>');
    expect(rendered).toContain('href="https://www.gov.br/saude"');
  });

  it("não lança RangeError em entidades numéricas fora da faixa Unicode e decodifica entidades válidas", () => {
    const htmlWithEntities =
      "<p>Válidas: &#65; &#x2022; &amp; &lt;5 mg&gt; &nbsp; | Inválidas: &#99999999; &#x110000; &#xFFFFFFFF;</p>";

    expect(() => renderToStaticMarkup(<SanitizedHtmlView html={htmlWithEntities} />)).not.toThrow();

    const rendered = renderToStaticMarkup(<SanitizedHtmlView html={htmlWithEntities} />);
    expect(rendered).toContain("Válidas: A • &amp; &lt;5 mg&gt;");
    expect(rendered).toContain("&amp;#99999999;");
    expect(rendered).toContain("&amp;#x110000;");
    expect(rendered).toContain("&amp;#xFFFFFFFF;");
  });

  it("preserva > dentro de atributos com aspas sem truncar a tag nem vazar texto na folha A4", () => {
    const doubleQuoted = '<img src="/logos/sus.png" alt="lesão > 2 cm" />';
    const singleQuoted = "<img src='/logos/sus.png' alt='pH > 7,4' />";

    const parsedDouble = renderToStaticMarkup(<div>{parseSanitizedHtmlToNodes(doubleQuoted)}</div>);
    expect(parsedDouble).toContain('src="/logos/sus.png"');
    expect(parsedDouble).toContain('alt="lesão &gt; 2 cm"');
    expect(parsedDouble).not.toContain('2 cm"/&gt;');
    expect(parsedDouble).not.toContain('2 cm"&gt;');

    const parsedSingle = renderToStaticMarkup(<div>{parseSanitizedHtmlToNodes(singleQuoted)}</div>);
    expect(parsedSingle).toContain('src="/logos/sus.png"');
    expect(parsedSingle).toContain('alt="pH &gt; 7,4"');
    expect(parsedSingle).not.toContain("7,4'");

    const sanitizedView = renderToStaticMarkup(<SanitizedHtmlView html={doubleQuoted} />);
    expect(sanitizedView).toContain('src="/logos/sus.png"');
    expect(sanitizedView).not.toContain('2 cm" /&gt;');
  });

  it("remove vetores XSS (script, onerror, javascript:, iframe, svg onload)", () => {
    const xssPayload =
      '<p>Dipirona 500 mg</p><script>alert(1)</script><iframe src="https://evil.test"></iframe>' +
      '<img src="https://evil.test/x.png" onerror="alert(2)" />' +
      '<a href="javascript:alert(3)" onclick="pwn()">Clique</a>' +
      '<svg onload="alert(4)"><circle r="10"/></svg>';

    const rendered = renderToStaticMarkup(<SanitizedHtmlView html={xssPayload} />);
    expect(rendered).toContain("<p>Dipirona 500 mg</p>");
    expect(rendered).not.toContain("<script");
    expect(rendered).not.toContain("<iframe");
    expect(rendered).not.toContain("onerror");
    expect(rendered).not.toContain("onclick");
    expect(rendered).not.toContain("javascript:");
    expect(rendered).not.toContain("<svg");
  });
});

describe("Free-logo click-outside guard sob delegação de eventos React 19", () => {
  const originalElement = globalThis.Element;

  afterEach(() => {
    Object.defineProperty(globalThis, "Element", {
      value: originalElement,
      configurable: true,
      writable: true,
    });
  });

  it("EditorSheetViewport marca o container do logotipo livre com data-free-logo-container", () => {
    const html = renderToStaticMarkup(
      <EditorSheetViewport
        sheetRef={{ current: null }}
        editor={null}
        doctor={sampleDoctor}
        activeContext={null}
        viaLayout="1-via"
        pageOrientation="portrait"
        selectedFont={{
          id: "ibm-plex",
          name: "IBM Plex Sans",
          family: "'IBM Plex Sans', sans-serif",
          category: "Sans",
          defaultWeight: 400,
        }}
        baseFontSize={11}
        docWatermark="none"
        headerConfig={{ showHeader: true, showFooter: true }}
        logoConfig={{
          dataUrl: "data:image/png;base64,iVBORw0KGgo=",
          position: "free",
          x: 10,
          y: 10,
          size: "md",
          visible: true,
        }}
        logoSelected={true}
        setLogoSelected={vi.fn()}
        patient={samplePatient}
        editorDomHtml="<p>Conteúdo</p>"
        editorHtml="<p>Conteúdo</p>"
        activeLoadedRecipeType="simples"
        handleLogoPointerDown={vi.fn()}
        handleLogoPointerMove={vi.fn()}
        handleLogoPointerUp={vi.fn()}
        handleChangeLogoPosition={vi.fn()}
        handleChangeLogoSize={vi.fn()}
        handleChangeSecondaryLogoSize={vi.fn()}
        handleHeaderFieldChange={vi.fn()}
        handleResetHeaderFromProfile={vi.fn()}
        readOnlyMirror={true}
      />,
    );

    expect(html).toContain("data-free-logo-container");
    expect(html).toContain("Centralizar");
  });

  it("cliques dentro de [data-free-logo-container] (incluindo botão Centralizar) não desmarcam o logo; cliques fora desmarcam", () => {
    class MockElement {
      public readonly insideLogo: boolean;
      constructor(insideLogo: boolean) {
        this.insideLogo = insideLogo;
      }
      closest(selector: string) {
        return selector === "[data-free-logo-container]" && this.insideLogo ? this : null;
      }
    }

    Object.defineProperty(globalThis, "Element", {
      value: MockElement,
      configurable: true,
      writable: true,
    });

    const logoFieldset = new MockElement(true) as unknown as EventTarget;
    const centralizarBtn = new MockElement(true) as unknown as EventTarget;
    const textInsideBtn = { parentElement: centralizarBtn } as unknown as EventTarget;
    const outsideCanvas = new MockElement(false) as unknown as EventTarget;

    expect(shouldDeselectFreeLogoOnClick(logoFieldset)).toBe(false);
    expect(shouldDeselectFreeLogoOnClick(centralizarBtn)).toBe(false);
    expect(shouldDeselectFreeLogoOnClick(textInsideBtn)).toBe(false);
    expect(shouldDeselectFreeLogoOnClick(outsideCanvas)).toBe(true);
    expect(shouldDeselectFreeLogoOnClick(null)).toBe(true);
  });
});
