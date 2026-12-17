/**
 * Utilitário determinístico de sanitização HTML e prevenção contra XSS (AUDIT-SEC-01).
 *
 * 1. `escapeHtml`: escapa caracteres especiais (`&`, `<`, `>`, `"`, `'`) em campos de texto
 *    do usuário antes de interpolar em templates HTML (preservando símbolos clínicos como
 *    `eTFG < 60 mL/min` ou `lesão > 2 cm` sem quebrar tags HTML).
 * 2. `DOMPurify.sanitize` / `sanitizeHtml`: usa `DOMParser` W3C com allowlist estrita no navegador
 *    (e fallback multi-pass endurecido em Node, zero import de `dompurify` no bundle offline),
 *    removendo tags executáveis, handlers inline (`onerror=`, `onload=`, `onclick=`) e vetores
 *    de exfiltração (`img` externo, `style url()`, `srcset`, `ping`, `data:`), mantendo a formatação
 *    clínica segura do Editor A4 e dos documentos SUS.
 */

const ENTIDADES_HTML: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/**
 * Escapa texto livre para inserção segura em templates HTML.
 */
export function escapeHtml(valor: string | number | null | undefined): string {
  if (valor === null || valor === undefined) return "";
  return String(valor).replace(/[&<>"']/g, (char) => ENTIDADES_HTML[char] || char);
}

const ATRIBUTOS_EVENTO_INLINE =
  /(?:\s+|\/|(?<=['"]))on[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|&quot;[^&]*&quot;|[^\s>]+)/gi;
const EXPRESSOES_CSS_PERIGOSAS =
  /expression\s*\(|javascript\s*:|vbscript\s*:|-moz-binding|url\s*\(|@import/gi;

const ALLOWED_HTML_TAGS = new Set([
  "p", "br", "strong", "b", "em", "i", "u", "s", "ul", "ol", "li", "h1", "h2", "h3", "h4",
  "blockquote", "table", "thead", "tbody", "tr", "th", "td", "div", "span", "hr", "sub", "sup",
  "a", "img",
]);

const DROP_SUBTREE_TAGS = new Set([
  "script", "style", "iframe", "object", "embed", "applet", "svg", "math", "template",
  "noscript", "video", "audio", "source", "form", "input", "button", "select", "textarea",
  "details", "dialog", "marquee", "portal", "meta", "link", "base", "frame", "frameset",
]);

const ALLOWED_STYLE_PROPERTIES = new Set([
  "text-align", "font-weight", "font-style", "text-decoration", "margin", "margin-top",
  "margin-bottom", "margin-left", "margin-right", "padding", "padding-top", "padding-bottom",
  "padding-left", "padding-right", "color", "background-color", "font-size", "line-height",
]);

function stripControlAndWhitespace(str: string): string {
  let out = "";
  for (let i = 0; i < str.length; i += 1) {
    if (str.charCodeAt(i) > 32) {
      out += str[i];
    }
  }
  let prevOut = "";
  while (out !== prevOut) {
    prevOut = out;
    out = out.replace(ATRIBUTOS_EVENTO_INLINE, "");
  }
  return out;
}

function decodeHtmlEntitiesForProtocolCheck(raw: string): string {
  const decoded = raw
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#([0-9]+);?/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&colon;/gi, ":")
    .replace(/&tab;|&newline;/gi, "");
  return stripControlAndWhitespace(decoded);
}

function isSafeHref(rawHref: string): boolean {
  const normalized = decodeHtmlEntitiesForProtocolCheck(rawHref).toLowerCase();
  return (
    normalized.startsWith("https://") ||
    normalized.startsWith("http://") ||
    normalized.startsWith("mailto:") ||
    normalized.startsWith("#") ||
    (normalized.startsWith("/") && !normalized.startsWith("//"))
  );
}

function sanitizeInlineStyle(rawStyle: string): string {
  const safeDeclarations: string[] = [];
  for (const part of rawStyle.split(";")) {
    const colonIdx = part.indexOf(":");
    if (colonIdx <= 0) continue;
    const prop = part.slice(0, colonIdx).trim().toLowerCase();
    const val = part.slice(colonIdx + 1).trim();
    if (!ALLOWED_STYLE_PROPERTIES.has(prop) || !val) continue;
    if (EXPRESSOES_CSS_PERIGOSAS.test(val)) {
      EXPRESSOES_CSS_PERIGOSAS.lastIndex = 0;
      continue;
    }
    EXPRESSOES_CSS_PERIGOSAS.lastIndex = 0;
    safeDeclarations.push(`${prop}: ${val}`);
  }
  return safeDeclarations.join("; ");
}

function sanitizeDomNode(node: Node): void {
  const children = Array.from(node.childNodes);
  for (const child of children) {
    if (child.nodeType === 8) {
      node.removeChild(child);
      continue;
    }
    if (child.nodeType !== 1) continue;

    const el = child as Element;
    const tag = el.tagName.toLowerCase();

    if (DROP_SUBTREE_TAGS.has(tag)) {
      node.removeChild(el);
      continue;
    }

    sanitizeDomNode(el);

    if (!ALLOWED_HTML_TAGS.has(tag)) {
      while (el.firstChild) {
        node.insertBefore(el.firstChild, el);
      }
      node.removeChild(el);
      continue;
    }

    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value;
      if (name === "class" || name === "colspan" || name === "rowspan" || name === "align") {
        continue;
      }
      if (name === "alt" && tag === "img") {
        continue;
      }
      if (name === "href" && tag === "a" && isSafeHref(val)) {
        continue;
      }
      if (name === "src" && tag === "img") {
        const safeSrc = sanitizeImageAssetUrl(val);
        if (safeSrc) {
          el.setAttribute("src", safeSrc);
          continue;
        }
      }
      if (name === "style") {
        const safeStyle = sanitizeInlineStyle(val);
        if (safeStyle) {
          el.setAttribute("style", safeStyle);
          continue;
        }
      }
      el.removeAttribute(attr.name);
    }

    if (tag === "img" && !el.hasAttribute("src")) {
      node.removeChild(el);
    }
  }
}

const VOID_HTML_TAGS = new Set(["br", "hr", "img"]);
const ALLOWED_SIMPLE_ATTRS = new Set(["class", "colspan", "rowspan", "align"]);

function findTagCloseIndex(html: string, startAfterOpen: number): number {
  let quote: '"' | "'" | null = null;
  for (let i = startAfterOpen; i < html.length; i += 1) {
    const ch = html[i];
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === ">") {
      return i;
    }
  }
  return -1;
}

interface RawTagAttr {
  rawName: string;
  lowerName: string;
  value: string;
  hasValue: boolean;
}

function readRawTagAttributes(rawAttrs: string): RawTagAttr[] {
  const attrs: RawTagAttr[] = [];
  let i = 0;

  while (i < rawAttrs.length) {
    while (i < rawAttrs.length && /[\s/]/.test(rawAttrs[i])) i += 1;
    if (i >= rawAttrs.length) break;

    const nameStart = i;
    while (i < rawAttrs.length && !/[\s=/>]/.test(rawAttrs[i])) i += 1;
    const rawName = rawAttrs.slice(nameStart, i);
    while (i < rawAttrs.length && /\s/.test(rawAttrs[i])) i += 1;

    let hasValue = false;
    let value = "";
    if (rawAttrs[i] === "=") {
      hasValue = true;
      i += 1;
      while (i < rawAttrs.length && /\s/.test(rawAttrs[i])) i += 1;
      const q = rawAttrs[i];
      if (q === '"' || q === "'") {
        i += 1;
        const valStart = i;
        while (i < rawAttrs.length && rawAttrs[i] !== q) i += 1;
        value = rawAttrs.slice(valStart, i);
        if (rawAttrs[i] === q) i += 1;
      } else {
        const valStart = i;
        while (i < rawAttrs.length && !/[\s>]/.test(rawAttrs[i])) i += 1;
        value = rawAttrs.slice(valStart, i);
      }
    }

    if (rawName) {
      attrs.push({ rawName, lowerName: rawName.toLowerCase(), value, hasValue });
    }
  }

  return attrs;
}

function parseAndFilterTagAttrs(tagName: string, rawAttrs: string): { attrs: string; hasSrc: boolean } {
  const safeParts: string[] = [];
  let hasSrc = false;

  for (const { lowerName: attrName, value: attrVal } of readRawTagAttributes(rawAttrs)) {
    if (ALLOWED_SIMPLE_ATTRS.has(attrName) || (attrName === "alt" && tagName === "img")) {
      safeParts.push(`${attrName}="${escapeHtml(attrVal)}"`);
    } else if (attrName === "href" && tagName === "a" && isSafeHref(attrVal)) {
      safeParts.push(`href="${escapeHtml(attrVal)}"`);
    } else if (attrName === "src" && tagName === "img") {
      const safeSrc = sanitizeImageAssetUrl(attrVal);
      if (safeSrc) {
        hasSrc = true;
        safeParts.push(`src="${escapeHtml(safeSrc)}"`);
      }
    } else if (attrName === "style") {
      const safeStyle = sanitizeInlineStyle(attrVal);
      if (safeStyle) {
        safeParts.push(`style="${escapeHtml(safeStyle)}"`);
      }
    }
  }

  return { attrs: safeParts.length > 0 ? ` ${safeParts.join(" ")}` : "", hasSrc };
}

function sanitizeHtmlAllowlistNode(raw: string): string {
  const dropStack: string[] = [];
  let out = "";
  let i = 0;

  while (i < raw.length) {
    if (raw[i] !== "<") {
      if (dropStack.length === 0) out += raw[i];
      i += 1;
      continue;
    }

    if (raw.startsWith("<!--", i)) {
      const endComment = raw.indexOf("-->", i + 4);
      i = endComment === -1 ? raw.length : endComment + 3;
      continue;
    }

    const nextCh = raw[i + 1] ?? "";
    const isClosing = nextCh === "/";
    const nameOffset = isClosing ? i + 2 : i + 1;
    if (nextCh !== "!" && nextCh !== "?" && !/[a-z]/i.test(raw[nameOffset] ?? "")) {
      if (dropStack.length === 0) out += "&lt;";
      i += 1;
      continue;
    }

    const closeIdx = findTagCloseIndex(raw, i + 1);
    if (closeIdx === -1) break;

    const inside = raw.slice(i + 1, closeIdx).trim();
    i = closeIdx + 1;

    if (inside.startsWith("!") || inside.startsWith("?")) continue;

    const cleanInside = isClosing ? inside.slice(1).trimStart() : inside;
    const match = /^([a-z0-9-]+)/i.exec(cleanInside);
    if (!match) continue;

    const tagName = match[1].toLowerCase();
    const restAttrs = cleanInside.slice(match[0].length);
    const isSelfClosing = VOID_HTML_TAGS.has(tagName) || /\/\s*$/.test(restAttrs);

    if (DROP_SUBTREE_TAGS.has(tagName)) {
      if (!isClosing && !isSelfClosing) {
        dropStack.push(tagName);
      } else if (isClosing) {
        const idx = dropStack.lastIndexOf(tagName);
        if (idx !== -1) dropStack.splice(idx);
      }
      continue;
    }

    if (dropStack.length > 0 || !ALLOWED_HTML_TAGS.has(tagName)) {
      continue;
    }

    if (isClosing) {
      if (!VOID_HTML_TAGS.has(tagName)) out += `</${tagName}>`;
      continue;
    }

    const { attrs, hasSrc } = parseAndFilterTagAttrs(tagName, restAttrs);
    if (tagName === "img" && !hasSrc) continue;
    out += `<${tagName}${attrs}>`;
  }

  let prevOut = "";
  while (out !== prevOut) {
    prevOut = out;
    out = out.replace(ATRIBUTOS_EVENTO_INLINE, "");
  }
  return out;
}

/**
 * Sanitiza um fragmento HTML prevenindo XSS e exfiltração externa (`img`/`style`/`details`/`video`).
 * No navegador usa `DOMParser` W3C com allowlist estrita; em ambiente Node usa tokenizer allowlist equivalente.
 */
export function sanitizeHtml(dirtyHtml: string | null | undefined): string {
  if (!dirtyHtml) return "";
  const raw = String(dirtyHtml);

  if (typeof DOMParser !== "undefined") {
    try {
      const parsed = new DOMParser().parseFromString(raw, "text/html");
      if (parsed?.body) {
        sanitizeDomNode(parsed.body);
        return parsed.body.innerHTML;
      }
    } catch {
      // Cai para fallback allowlist caso o parser lance exceção
    }
  }

  return sanitizeHtmlAllowlistNode(raw);
}

export const DOMPurify = {
  sanitize: sanitizeHtml,
};

const SVG_DROP_SUBTREE_TAGS = new Set([
  "script",
  "foreignobject",
  "iframe",
  "object",
  "embed",
  "applet",
  "audio",
  "video",
  "handler",
  "animate",
  "set",
  "animatetransform",
  "animatemotion",
  "style",
]);
const SVG_DROP_SINGLE_TAGS = new Set(["meta", "link", "base", "form", "input"]);

function filterSvgTagAttributes(rawAttrs: string): string {
  const safeParts: string[] = [];

  for (const { rawName: attrName, lowerName, value: attrVal, hasValue } of readRawTagAttributes(rawAttrs)) {
    if (lowerName.startsWith("on")) continue;
    if (lowerName === "href" || lowerName === "xlink:href") {
      const normalized = decodeHtmlEntitiesForProtocolCheck(attrVal).toLowerCase();
      if (!(normalized.startsWith("#") && /^#[a-z0-9_-]+$/i.test(attrVal.trim()))) continue;
    }
    if (lowerName === "style") {
      const safeStyle = sanitizeInlineStyle(attrVal);
      if (!safeStyle) continue;
      safeParts.push(`style="${escapeHtml(safeStyle)}"`);
      continue;
    }
    if (EXPRESSOES_CSS_PERIGOSAS.test(attrVal)) {
      EXPRESSOES_CSS_PERIGOSAS.lastIndex = 0;
      continue;
    }
    EXPRESSOES_CSS_PERIGOSAS.lastIndex = 0;
    safeParts.push(hasValue ? `${attrName}="${escapeHtml(attrVal)}"` : attrName);
  }

  return safeParts.length > 0 ? ` ${safeParts.join(" ")}` : "";
}

function decodeBase64Utf8(b64: string): string | null {
  const cleaned = b64.replace(/\s+/g, "");
  try {
    if (typeof Buffer !== "undefined") {
      return Buffer.from(cleaned, "base64").toString("utf8");
    }
    if (typeof atob === "function") {
      const binary = atob(cleaned);
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      return new TextDecoder("utf-8").decode(bytes);
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Sanitiza um fragmento XML/SVG em TypeScript puro (sem DOMPurify/DOM — seguro em Node e Browser).
 */
export function sanitizeSvgMarkup(rawSvg: string | null | undefined): string | null {
  if (!rawSvg || typeof rawSvg !== "string") return null;
  const raw = rawSvg.trim();
  if (!/<\s*svg\b/i.test(raw)) return null;

  const dropStack: string[] = [];
  let out = "";
  let i = 0;

  while (i < raw.length) {
    if (raw[i] !== "<") {
      if (dropStack.length === 0) out += raw[i];
      i += 1;
      continue;
    }
    if (raw.startsWith("<!--", i)) {
      const endComment = raw.indexOf("-->", i + 4);
      i = endComment === -1 ? raw.length : endComment + 3;
      continue;
    }
    const closeIdx = findTagCloseIndex(raw, i + 1);
    if (closeIdx === -1) break;

    const inside = raw.slice(i + 1, closeIdx).trim();
    i = closeIdx + 1;
    if (inside.startsWith("!") || inside.startsWith("?")) continue;

    const isClosing = inside.startsWith("/");
    const cleanInside = isClosing ? inside.slice(1).trimStart() : inside;
    const match = /^([a-z0-9:-]+)/i.exec(cleanInside);
    if (!match) continue;

    const rawTag = match[1];
    const tagLower = rawTag.toLowerCase();
    const restAttrs = cleanInside.slice(rawTag.length);
    const isSelfClosing = /\/\s*$/.test(restAttrs);

    if (SVG_DROP_SUBTREE_TAGS.has(tagLower)) {
      if (!isClosing && !isSelfClosing) dropStack.push(tagLower);
      else if (isClosing) {
        const idx = dropStack.lastIndexOf(tagLower);
        if (idx !== -1) dropStack.splice(idx);
      }
      continue;
    }
    if (dropStack.length > 0 || SVG_DROP_SINGLE_TAGS.has(tagLower)) continue;

    if (isClosing) {
      out += `</${rawTag}>`;
      continue;
    }

    const attrs = filterSvgTagAttributes(restAttrs);
    out += `<${rawTag}${attrs}${isSelfClosing ? " /" : ""}>`;
  }

  const trimmed = out.trim();
  if (!/<\s*svg\b[^>]*>[\s\S]*<\s*\/\s*svg\s*>/i.test(trimmed)) {
    return null;
  }
  return trimmed;
}

/**
 * Valida e sanitiza uma Data URL `data:image/svg+xml...` retornando versão segura em UTF-8
 * ou `null` quando malformada/insegura.
 */
export function sanitizeSvgDataUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  const match = /^data:image\/svg\+xml([^,]*),([\s\S]+)$/i.exec(trimmed);
  if (!match) return null;

  const meta = match[1].toLowerCase();
  const payload = match[2];

  let decoded: string | null = null;
  if (meta.includes(";base64")) {
    decoded = decodeBase64Utf8(payload);
  } else {
    try {
      decoded = decodeURIComponent(payload);
    } catch {
      decoded = payload;
    }
  }

  const sanitized = sanitizeSvgMarkup(decoded);
  if (!sanitized) return null;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sanitized)}`;
}

/**
 * Valida URL de ativo de imagem (logo/marca d'água): aceita caminhos locais seguros `/logos/...`,
 * Data URLs rasterizadas (PNG/JPEG/WebP/GIF) ou SVG sanitizado. Rejeita protocolos executáveis.
 */
export function sanitizeImageAssetUrl(rawUrl: string | null | undefined): string | undefined {
  if (!rawUrl || typeof rawUrl !== "string") return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;

  if (/^\/logos\/[a-z0-9._/-]+$/i.test(trimmed) && !trimmed.includes("..")) {
    return trimmed;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^data:image\/svg\+xml/i.test(trimmed)) {
    return sanitizeSvgDataUrl(trimmed) ?? undefined;
  }
  return undefined;
}
