/**
 * Utilitário determinístico de sanitização HTML e prevenção contra XSS (AUDIT-SEC-01).
 *
 * 1. `escapeHtml`: escapa caracteres especiais (`&`, `<`, `>`, `"`, `'`) em campos de texto
 *    do usuário antes de interpolar em templates HTML (preservando símbolos clínicos como
 *    `eTFG < 60 mL/min` ou `lesão > 2 cm` sem quebrar tags HTML).
 * 2. `DOMPurify.sanitize`: remove tags executáveis (`<script>`, `<iframe>`, `<object>`,
 *    `<embed>`, `<form>`, `<meta>`), handlers inline (`onerror=`, `onload=`, `onclick=`)
 *    e protocolos perigosos (`javascript:`, `vbscript:`, `data:text/html`) mantendo
 *    a formatação clínica segura do Editor A4 e dos documentos SUS.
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

const TAGS_BLOQUEADAS_COM_CONTEUDO =
  /<\s*(script|iframe|object|embed|applet|style|math|svg|template|noscript)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const TAGS_PERIGOSAS_ISOLADAS =
  /<\s*\/?\s*(script|iframe|object|embed|applet|form|input|button|select|textarea|meta|link|base|frame|frameset|svg|math|template|noscript)\b[^>]*\/?>/gi;
const ATRIBUTOS_EVENTO_INLINE =
  /(?:\s+|\/|(?<=['"]))on[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const ATRIBUTOS_URL =
  /\s+(href|src|xlink:href|action|formaction)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi;
const EXPRESSOES_CSS_PERIGOSAS = /expression\s*\(|javascript\s*:|vbscript\s*:|-moz-binding/gi;

function decodeHtmlEntitiesForProtocolCheck(raw: string): string {
  return raw
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#([0-9]+);?/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&colon;/gi, ":")
    .replace(/&tab;|&newline;/gi, "")
    .replace(/[\u0000-\u0020]+/g, "");
}

function stripDangerousUrlAttributes(html: string): string {
  return html.replace(ATRIBUTOS_URL, (fullMatch, _attrName: string, rawVal: string) => {
    const unquoted = rawVal.replace(/^['"]|['"]$/g, "");
    const normalized = decodeHtmlEntitiesForProtocolCheck(unquoted).toLowerCase();
    if (
      normalized.startsWith("javascript:") ||
      normalized.startsWith("vbscript:") ||
      normalized.startsWith("data:text/html") ||
      normalized.startsWith("data:application/xhtml")
    ) {
      return "";
    }
    return fullMatch;
  });
}

/**
 * Sanitiza um fragmento HTML em ponto fixo (multi-pass) removendo vetores de injeção XSS
 * (incluindo tags aninhadas reconstruídas, delimitadores `/` sem espaço e protocolos
 * codificados em entidades HTML) e preservando a marcação estrutural de documentos médicos.
 */
export function sanitizeHtml(dirtyHtml: string | null | undefined): string {
  if (!dirtyHtml) return "";
  let clean = String(dirtyHtml);
  let previous = "";
  let iterations = 0;

  while (clean !== previous && iterations < 6) {
    previous = clean;
    iterations += 1;

    // Remove blocos inteiros de script/iframe/object/svg/math
    clean = clean.replace(TAGS_BLOQUEADAS_COM_CONTEUDO, "");
    // Remove tags perigosas remanescentes, aninhadas ou auto-fechadas
    clean = clean.replace(TAGS_PERIGOSAS_ISOLADAS, "");
    // Remove atributos de evento inline (onerror, onload, onclick, inclusive precedidos por /)
    clean = clean.replace(ATRIBUTOS_EVENTO_INLINE, "");
    // Remove URLs com javascript:, vbscript: ou data:text/html (mesmo com entidades numéricas/hex)
    clean = stripDangerousUrlAttributes(clean);
    // Remove expressões maliciosas dentro de atributos style
    clean = clean.replace(EXPRESSOES_CSS_PERIGOSAS, "");
  }

  return clean;
}

export const DOMPurify = {
  sanitize: sanitizeHtml,
};

const SVG_DANGEROUS_BLOCKS =
  /<\s*(script|foreignobject|iframe|object|embed|applet|audio|video|handler|animate|set|animatetransform|animatemotion|style)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const SVG_DANGEROUS_TAGS =
  /<\s*\/?\s*(script|foreignobject|iframe|object|embed|applet|audio|video|handler|animate|set|animatetransform|animatemotion|style|meta|link|base|form|input)\b[^>]*\/?>/gi;
const SVG_PROCESSING_OR_DTD =
  /<\?(?:xml-stylesheet)[\s\S]*?\?>|<!DOCTYPE[\s\S]*?>|<!ENTITY[\s\S]*?>/gi;
const SVG_HREF_ATTR = /\s+((?:xlink:)?href)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi;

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
  let clean = rawSvg.trim();
  if (!/<\s*svg\b/i.test(clean)) return null;

  let previous = "";
  let iterations = 0;
  while (clean !== previous && iterations < 6) {
    previous = clean;
    iterations += 1;

    clean = clean.replace(SVG_PROCESSING_OR_DTD, "");
    clean = clean.replace(SVG_DANGEROUS_BLOCKS, "");
    clean = clean.replace(SVG_DANGEROUS_TAGS, "");
    clean = clean.replace(ATRIBUTOS_EVENTO_INLINE, "");
    clean = clean.replace(EXPRESSOES_CSS_PERIGOSAS, "");
    clean = clean.replace(SVG_HREF_ATTR, (fullMatch, _attr: string, rawVal: string) => {
      const unquoted = rawVal.replace(/^['"]|['"]$/g, "").trim();
      const normalized = decodeHtmlEntitiesForProtocolCheck(unquoted).toLowerCase();
      // Em SVG só permitimos referências internas (#id) seguras
      if (normalized.startsWith("#") && /^#[a-z0-9_-]+$/i.test(unquoted)) {
        return fullMatch;
      }
      return "";
    });
  }

  if (!/<\s*svg\b[^>]*>[\s\S]*<\s*\/\s*svg\s*>/i.test(clean)) {
    return null;
  }
  return clean.trim();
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
