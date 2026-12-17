import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PRESCMED_TOKENS } from "../config/tokens";

const SRC_ROOT = path.resolve(__dirname, "..");

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(SRC_ROOT, relPath), "utf8");
}

function walkCssFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkCssFiles(full));
    } else if (entry.name.endsWith(".css")) {
      results.push(full);
    }
  }
  return results;
}

describe("Task 1 — Escada OKLCH, Lavagem de Fundo e Sombras 5 Variáveis", () => {
  it("calibra tokens semânticos OKLCH no tema Claro (index.css) e no tema Escuro (dark-theme.css)", () => {
    const indexCss = readSrc("index.css");
    const darkThemeCss = readSrc("styles/dark-theme.css");
    const satinSurfaceCss = readSrc("styles/satin-surface.css");

    expect(indexCss).toContain("--surface-canvas: oklch(0.938 0.008 248);");
    expect(indexCss).toContain("--surface-card-lit: oklch(0.988 0.004 248);");
    expect(indexCss).toContain("--border-control: oklch(0.618 0.014 248);");
    expect(indexCss).toContain("--ink-secondary: oklch(0.325 0.020 252);");
    expect(indexCss).toContain("--ink-muted: oklch(0.415 0.016 248);");

    expect(darkThemeCss).toContain("--surface-canvas: oklch(0.165 0.006 262);");
    expect(darkThemeCss).toContain("--surface-card: oklch(0.212 0.007 262);");
    expect(darkThemeCss).toContain("--surface-card-lit: oklch(0.262 0.008 262);");
    expect(darkThemeCss).toContain("--surface-modal-solid: oklch(0.285 0.008 262);");
    expect(darkThemeCss).toContain("--surface-sunken: oklch(0.145 0.006 262);");
    expect(darkThemeCss).toContain("--ink-muted: oklch(0.765 0.006 265);");
    expect(darkThemeCss).toContain("--border-control: oklch(0.515 0.008 262);");

    expect(satinSurfaceCss).toContain("--satin-canvas: oklch(0.938 0.008 248);");
    expect(satinSurfaceCss).toContain("--satin-recessed: oklch(0.962 0.006 248);");
    expect(satinSurfaceCss).toContain("--satin-recessed: oklch(0.145 0.006 262);");
    expect(satinSurfaceCss).toContain("--satin-canvas: oklch(0.165 0.006 262);");
    expect(satinSurfaceCss).toContain("--satin-surface-1: oklch(0.212 0.007 262);");
    expect(satinSurfaceCss).toContain("--satin-surface-2: oklch(0.262 0.008 262);");
  });

  it("unifica o sistema de sombras em 5 variáveis (--light-angle-deg: 180) sem oklch(0 0 0 /)", () => {
    const globalsCss = readSrc("styles/globals.css");
    const darkThemeCss = readSrc("styles/dark-theme.css");

    expect(globalsCss).toContain("--light-angle-deg: 180;");
    expect(globalsCss).toContain("--light-dir-x: 0;");
    expect(globalsCss).toContain("--light-dir-y: 1;");
    expect(globalsCss).toContain("--rim-lit:");
    expect(globalsCss).toContain("--rim-undercut:");
    expect(globalsCss).toContain("--shadow-ao: oklch(0.20 0.026 252 / 0.11);");
    expect(globalsCss).toContain("--shadow-key: oklch(0.20 0.026 252 / 0.095);");
    expect(globalsCss).toContain("--shadow-mid: oklch(0.20 0.026 252 / 0.075);");
    expect(globalsCss).toContain("--shadow-penumbra: oklch(0.20 0.026 252 / 0.055);");
    expect(globalsCss).toContain("--shadow-glow: transparent;");
    expect(globalsCss).toMatch(
      /--shadow-layer-sm:[\s\S]*var\(--shadow-ao\)[\s\S]*var\(--shadow-key\)[\s\S]*var\(--shadow-mid\)/,
    );
    expect(globalsCss).toMatch(/--shadow-layer-md:[\s\S]*var\(--shadow-penumbra\)/);
    expect(globalsCss).toMatch(/--shadow-layer-lg:[\s\S]*var\(--shadow-penumbra\)/);

    expect(darkThemeCss).toContain("--shadow-ao: oklch(0.085 0.010 262 / 0.66);");
    expect(darkThemeCss).toContain("--shadow-key: oklch(0.085 0.010 262 / 0.48);");
    expect(darkThemeCss).toContain("--shadow-mid: oklch(0.085 0.010 262 / 0.34);");
    expect(darkThemeCss).toContain("--shadow-penumbra: oklch(0.085 0.010 262 / 0.24);");
    expect(darkThemeCss).toContain("--shadow-glow: oklch(0.86 0.022 252 / 0.14);");
    expect(darkThemeCss).toContain("--floating-backlight-rim: oklch(0.88 0.018 248 / 0.14);");
    expect(darkThemeCss).toContain("--floating-backlight-aura: oklch(0.66 0.036 242 / 0.16);");
    expect(darkThemeCss).toContain("--text-placeholder: oklch(0.495 0.006 262);");
    expect(darkThemeCss).not.toContain("oklch(0 0 0 /");
  });

  it("aplica dupla lavagem radial OKLCH no canvas e contorno óptico border-box nos cards", () => {
    const visualCraftCss = readSrc("styles/visual-craft.css");

    expect(visualCraftCss).toContain("--panel-rim-top:");
    expect(visualCraftCss).toContain("--panel-rim-edge:");
    expect(visualCraftCss).toContain("--panel-rim-bottom:");
    expect(visualCraftCss).toContain("ellipse 95% 52% at 50% -6% var(--in-oklab)");
    expect(visualCraftCss).toContain("ellipse 65% 40% at 88% 4% var(--in-oklab)");
    expect(visualCraftCss).toContain("ellipse 90% 48% at 50% -8% var(--in-oklab)");
    expect(visualCraftCss).toContain("ellipse 55% 36% at 86% 0% var(--in-oklab)");
    expect(visualCraftCss).toMatch(
      /:is\(\.card-surface, \.surface-card-minimal, \.tactile-card, \.tactile-flat, \.ui-card-soft\):not\(\.bg-transparent\)\s*\{[\s\S]*border:\s*1px solid transparent;[\s\S]*background-clip:\s*padding-box,\s*padding-box,\s*border-box;/,
    );
  });

  it("sincroniza PRESCMED_TOKENS e garante invariantes globais de CSS (<= 600 linhas, zero light-dark, zero !important, zero oklch(0 0 0 /))", () => {
    expect(PRESCMED_TOKENS.oklch.light.surfaceCanvas).toBe("oklch(0.938 0.008 248)");
    expect(PRESCMED_TOKENS.oklch.light.surfaceRecessed).toBe("oklch(0.962 0.006 248)");
    expect(PRESCMED_TOKENS.oklch.light.surfaceCardLit).toBe("oklch(0.988 0.004 248)");
    expect(PRESCMED_TOKENS.oklch.light.borderControl).toBe("oklch(0.618 0.014 248)");
    expect(PRESCMED_TOKENS.oklch.dark.surfaceRecessed).toBe("oklch(0.145 0.006 262)");
    expect(PRESCMED_TOKENS.oklch.dark.surfaceCanvas).toBe("oklch(0.165 0.006 262)");
    expect(PRESCMED_TOKENS.oklch.dark.surfaceCard).toBe("oklch(0.212 0.007 262)");
    expect(PRESCMED_TOKENS.oklch.dark.surfaceCardLit).toBe("oklch(0.262 0.008 262)");
    expect(PRESCMED_TOKENS.oklch.dark.borderControl).toBe("oklch(0.515 0.008 262)");

    const importantNeedle = ["!", "important"].join("");
    for (const cssFile of walkCssFiles(SRC_ROOT)) {
      const content = fs.readFileSync(cssFile, "utf8");
      const lines = content.split(/\r?\n/).length;
      expect(lines, `${cssFile} (${lines} lines)`).toBeLessThanOrEqual(600);
      expect(content, cssFile).not.toContain("light-dark(");
      expect(content, cssFile).not.toContain(importantNeedle);
      expect(content, cssFile).not.toContain("oklch(0 0 0 /");
      expect(content, cssFile).not.toContain("in oklch");
    }
  });
});

describe("Task 2 — Contornos Ópticos Direcionais & Drop-Shadow 3 Camadas nos Botões", () => {
  it("define tokens ópticos --btn-rim-* e --btn-shadow-* em Light e Dark com brilho branco exclusivamente superior no Dark", () => {
    const visualCraftCss = readSrc("styles/visual-craft.css");
    const lightBlock = visualCraftCss.match(/:root\s*\{[\s\S]*?\n\s*\}/)?.[0] ?? "";
    const darkBlock =
      visualCraftCss.match(
        /:root\.dark,\s*\.dark:is\(\.dark\),\s*:root\[data-mode="dark"\],\s*\[data-theme="dark"\]:is\(\[data-theme="dark"\]\)\s*\{[\s\S]*?\n\s*\}/,
      )?.[0] ?? "";

    for (const token of [
      "--btn-rim-top:",
      "--btn-rim-mid:",
      "--btn-rim-bottom:",
      "--btn-rim-hover-top:",
      "--btn-rim-grad:",
      "--btn-shadow-rest:",
      "--btn-shadow-hover:",
      "--btn-shadow-press:",
    ]) {
      expect(lightBlock, `Light ${token}`).toContain(token);
      expect(darkBlock, `Dark ${token}`).toContain(token);
    }

    expect(darkBlock).toContain("--btn-rim-top: oklch(1 0 0 / 0.09);");
    expect(darkBlock).toContain("--btn-rim-mid: oklch(1 0 0 / 0.06);");
    expect(darkBlock).toContain("--btn-rim-bottom: oklch(0.085 0.008 262 / 0.34);");
    // Lei do Catchlight Único (ui-kits): --btn-shadow-rest usa undercut (-1px) e nunca empilha inset +1px
    expect(darkBlock).toContain("var(--rim-undercut)");
    expect(darkBlock).not.toMatch(/--btn-shadow-rest:[^;]*\*\s*1px/);
    expect(lightBlock).not.toMatch(/--btn-shadow-rest:[^;]*\*\s*1px/);
  });

  it("elimina contornos sólidos --control-border nos botões, impõe luz rasante 90deg única, preserva --border-control em inputs e proíbe transição de box-shadow", () => {
    const indexCss = readSrc("index.css");
    const globalsCss = readSrc("styles/globals.css");
    const tactileCss = readSrc("styles/tactile-components.css");
    const satinCss = readSrc("styles/satin-controls.css");

    expect(tactileCss).not.toContain("border: 1px solid var(--control-border)");
    expect(tactileCss).not.toContain("border-color: var(--control-border)");
    expect(satinCss).not.toContain("border-color: var(--control-border)");
    expect(globalsCss).not.toContain("border: 1px solid var(--control-border)");

    expect(tactileCss).toContain("border: 1px solid transparent;");
    expect(tactileCss).toContain("background-clip: padding-box, border-box;");
    expect(tactileCss).toContain("box-shadow: var(--btn-shadow-rest);");
    expect(tactileCss).toContain("box-shadow: var(--btn-shadow-press);");

    // Luz rasante horizontal afunilada (90deg) em ::before + latched borderless (zero 0 0 0 1px)
    expect(globalsCss).toContain("--grazing-rim:");
    expect(globalsCss).toContain("--grazing-rim-strong:");
    expect(indexCss).toContain(
      "linear-gradient(90deg, transparent, var(--grazing-rim-on-fill), transparent)",
    );
    expect(satinCss).toContain(
      "linear-gradient(90deg, transparent, var(--grazing-rim), transparent)",
    );
    expect(satinCss).toContain(
      "linear-gradient(90deg, transparent, var(--grazing-rim-strong), transparent)",
    );
    expect(indexCss).not.toMatch(/--shadow-latched:[^;]*0 0 0 1px/);
    expect(readSrc("styles/dark-theme.css")).not.toMatch(/--shadow-latched:[^;]*0 0 0 1px/);

    // SC 1.4.11 exclusivo para campos de escrita (input/textarea/select)
    expect(tactileCss).toMatch(
      /input\.tactile-input,\s*textarea\.tactile-input,\s*select\.tactile-input,\s*input\.tactile-inset,\s*textarea\.tactile-inset,\s*select\.tactile-inset\s*\{[\s\S]*border:\s*1px solid var\(--border-control\);/,
    );

    // Primários, clínicos e pills seguem a mesma linguagem óptica
    expect(indexCss).toMatch(
      /\.tactile-btn-primary[\s\S]*border:\s*1px solid transparent;[\s\S]*background-clip:\s*padding-box,\s*border-box;/,
    );
    expect(satinCss).toContain("border: 1px solid transparent;");
    expect(satinCss).toContain("background-clip: padding-box, border-box;");

    // Zero transição em box-shadow (60fps) e zero border-top-color/border-bottom-color soltos
    for (const [label, css] of [
      ["index.css", indexCss],
      ["tactile-components.css", tactileCss],
      ["satin-controls.css", satinCss],
    ] as const) {
      expect(css, label).not.toMatch(/transition:[^;]*box-shadow/);
      expect(css, label).not.toContain("border-top-color:");
      expect(css, label).not.toContain("border-bottom-color:");
    }
  });

  it("restaura bordas explícitas em alto contraste (prefers-contrast: more e forced-colors: active)", () => {
    const visualCraftCss = readSrc("styles/visual-craft.css");
    const globalsCss = readSrc("styles/globals.css");

    expect(visualCraftCss).toMatch(
      /@media \(prefers-contrast: more\)\s*\{[\s\S]*border:\s*1px solid var\(--ink-primary\);/,
    );
    expect(globalsCss).toMatch(
      /@media \(prefers-contrast: more\)\s*\{[\s\S]*border:\s*1px solid var\(--ink-primary\);/,
    );
    expect(globalsCss).toMatch(
      /@media \(forced-colors: active\)\s*\{[\s\S]*\.card-surface, \.surface-card-minimal, \.tactile-card, \.tactile-flat, \.ui-card-soft, \.tactile-card-interactive[\s\S]*border:\s*1px solid ButtonBorder;[\s\S]*border-color:\s*Highlight;/,
    );
  });
});

describe("Task 3 — Iced Glass Canônico em Topo, Modais e Popovers + Fallbacks", () => {
  it("cria hybrid-glass.css (<= 220 linhas), importa após visual-craft.css em index.css e mantém ai-acrylic.css isolado", () => {
    const indexCss = readSrc("index.css");
    const hybridGlassCss = readSrc("styles/hybrid-glass.css");
    const aiAcrylicCss = readSrc("styles/ai-acrylic.css");

    const visualCraftIdx = indexCss.indexOf('@import "./styles/visual-craft.css";');
    const hybridGlassIdx = indexCss.indexOf('@import "./styles/hybrid-glass.css";');
    expect(visualCraftIdx).toBeGreaterThan(-1);
    expect(hybridGlassIdx).toBeGreaterThan(visualCraftIdx);
    expect(indexCss).not.toContain("ai-acrylic");

    expect(hybridGlassCss.split(/\r?\n/).length).toBeLessThanOrEqual(220);
    expect(aiAcrylicCss.split(/\r?\n/).length).toBeLessThanOrEqual(220);
  });

  it("define tokens Iced Glass canônicos (0.70/0.72 L / 0.66/0.68 D), blur(24px) saturate(1.75), Fresnel diagonal mask-composite sem 0 0 0 1px e todos os 7 fallbacks", () => {
    const hybridGlassCss = readSrc("styles/hybrid-glass.css");
    const darkThemeCss = readSrc("styles/dark-theme.css");

    expect(hybridGlassCss).toContain("--surface-topbar-glass: oklch(0.990 0.004 248 / 0.70);");
    expect(hybridGlassCss).toContain("--surface-topbar-glass: oklch(0.165 0.008 262 / 0.66);");
    expect(hybridGlassCss).toContain("--surface-modal: oklch(0.990 0.004 248 / 0.72);");
    expect(hybridGlassCss).toContain("--surface-modal: oklch(0.185 0.008 262 / 0.68);");
    expect(hybridGlassCss).toContain("--surface-modal-subbar:");
    expect(hybridGlassCss).toContain("#prescmed-header.surface-glass-topbar");
    expect(hybridGlassCss).toContain("-webkit-backdrop-filter: blur(24px) saturate(1.75);");
    expect(hybridGlassCss).toContain("backdrop-filter: blur(24px) saturate(1.75);");
    expect(hybridGlassCss).toContain("calc(var(--light-angle, 180deg) - 45deg)");
    expect(hybridGlassCss).toContain("-webkit-mask-composite: xor;");
    expect(hybridGlassCss).toContain("mask-composite: exclude;");
    expect(hybridGlassCss).not.toContain("0 0 0 1px var(--floating-backlight-rim)");

    // 7 degradações obrigatórias (Review Focus #2)
    expect(hybridGlassCss).toContain(
      "@supports not ((mask-composite: exclude) or (-webkit-mask-composite: xor))",
    );
    expect(hybridGlassCss).toContain(
      "@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))",
    );
    expect(hybridGlassCss).toContain("@media (prefers-reduced-transparency: reduce)");
    expect(hybridGlassCss).toContain(':root[data-fx="reduced"]');
    expect(hybridGlassCss).toContain("@media (prefers-contrast: more)");
    expect(hybridGlassCss).toContain("@media (forced-colors: active)");
    expect(hybridGlassCss).toContain("@media print");
    expect(hybridGlassCss).toMatch(
      /\.tactile-modal,\s*\.modal-content,\s*\.tactile-floating,\s*\.tactile-dropdown\s*\{\s*position:\s*relative;\s*\}/,
    );
    const pickerFallbackMatches = hybridGlassCss.match(/select\.pcm-select::picker\(select\)/g);
    expect(pickerFallbackMatches?.length ?? 0).toBeGreaterThanOrEqual(6);

    expect(darkThemeCss).toContain("--surface-modal: oklch(0.185 0.008 262 / 0.68);");
    expect(darkThemeCss).toContain("--surface-modal-solid: oklch(0.285 0.008 262);");
  });

  it("libera ::before nos modais em satin-surface.css, migra picker/popover para --surface-modal e limpa overrides opacos em visual-craft.css", () => {
    const satinSurfaceCss = readSrc("styles/satin-surface.css");
    const visualCraftCss = readSrc("styles/visual-craft.css");
    const globalsCss = readSrc("styles/globals.css");
    const a4EditorCss = readSrc("styles/a4-and-editor.css");
    const tactileCss = readSrc("styles/tactile-components.css");

    expect(satinSurfaceCss).not.toContain(".tactile-modal");
    expect(satinSurfaceCss).not.toContain(".modal-content");
    expect(visualCraftCss).not.toContain("#prescmed-header");
    expect(visualCraftCss).not.toContain(".tactile-modal");
    expect(globalsCss).toMatch(
      /select\.pcm-select::picker\(select\)\s*\{[\s\S]*background-color:\s*var\(--surface-modal\);/,
    );
    expect(a4EditorCss).toMatch(
      /\.editor-actions-popover\s*\{[\s\S]*background-color:\s*var\(--surface-modal\);/,
    );
    expect(tactileCss).toMatch(
      /\.tactile-modal,\s*\.modal-content\s*\{[\s\S]*background-color:\s*var\(--surface-modal\);/,
    );
  });

  it("Adversarial (Review Focus #5): drawers clínicos densos permanecem Satin opaco (sem backdrop-blur nem surface-glass) e FolhaA4 intacta", () => {
    for (const rel of [
      "components/protocols/ProtocolDetailDrawer.tsx",
      "components/prescription/PrescriptionPreviewColumn.tsx",
      "components/editor/EditorModelsAndStylesDrawer.tsx",
    ]) {
      const src = readSrc(rel);
      expect(src, rel).not.toContain("backdrop-blur");
      expect(src, rel).not.toContain("surface-glass");
    }

    const indexCss = readSrc("index.css");
    expect(indexCss).toContain(
      ":is(.a4-editor-canvas, #printable-a4-sheet, .folha-a4) :is(h1, h2, h3)",
    );
    expect(indexCss).toContain("color: #0F172A;");
  });
});
