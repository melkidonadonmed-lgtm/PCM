import React, { useMemo } from "react";
import { DOMPurify } from "../../utils/sanitizeHtml";

const VOID_TAGS = new Set(["br", "hr", "img"]);
const ALLOWED_RENDER_TAGS = new Set([
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "ul",
  "ol",
  "li",
  "h1",
  "h2",
  "h3",
  "h4",
  "blockquote",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "div",
  "span",
  "hr",
  "sub",
  "sup",
  "a",
  "img",
]);

function safeFromCodePoint(cp: number, fallback: string): string {
  if (!Number.isInteger(cp) || cp < 0 || cp > 0x10ffff) {
    return fallback;
  }
  return String.fromCodePoint(cp);
}

function decodeEntities(text: string): string {
  return text.replace(
    /&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,
    (match, entity: string) => {
      const lower = entity.toLowerCase();
      if (lower === "amp") return "&";
      if (lower === "lt") return "<";
      if (lower === "gt") return ">";
      if (lower === "quot") return '"';
      if (lower === "apos") return "'";
      if (lower === "nbsp") return "\u00a0";
      if (lower.startsWith("#x")) {
        const cp = Number.parseInt(lower.slice(2), 16);
        return safeFromCodePoint(cp, match);
      }
      if (lower.startsWith("#")) {
        const cp = Number.parseInt(lower.slice(1), 10);
        return safeFromCodePoint(cp, match);
      }
      return match;
    },
  );
}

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

function parseStyleAttribute(rawStyle: string): React.CSSProperties {
  const style: Record<string, string> = {};
  for (const decl of rawStyle.split(";")) {
    const colon = decl.indexOf(":");
    if (colon <= 0) continue;
    const prop = decl.slice(0, colon).trim().toLowerCase();
    const val = decl.slice(colon + 1).trim();
    if (!prop || !val) continue;
    const camel = prop.replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());
    style[camel] = val;
  }
  return style as React.CSSProperties;
}

function parseTagProps(rawAttrs: string, key: string): Record<string, unknown> {
  const props: Record<string, unknown> = { key };
  const cleanedAttrs = rawAttrs.replace(/\/\s*$/, "");
  const attrRegex = /([a-zA-Z_:][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const match of cleanedAttrs.matchAll(attrRegex)) {
    const name = match[1].toLowerCase();
    const value = decodeEntities(match[2] ?? match[3] ?? match[4] ?? "");
    if (name === "class") {
      props.className = value;
    } else if (name === "style") {
      props.style = parseStyleAttribute(value);
    } else if (name === "colspan") {
      const n = Number.parseInt(value, 10);
      if (Number.isFinite(n)) props.colSpan = n;
    } else if (name === "rowspan") {
      const n = Number.parseInt(value, 10);
      if (Number.isFinite(n)) props.rowSpan = n;
    } else if (
      name === "href" ||
      name === "target" ||
      name === "rel" ||
      name === "src" ||
      name === "alt" ||
      name === "width" ||
      name === "height"
    ) {
      props[name] = value;
    }
  }
  return props;
}

interface ElementFrame {
  tag: string;
  props: Record<string, unknown>;
  children: React.ReactNode[];
}

export function parseSanitizedHtmlToNodes(sanitizedHtml: string): React.ReactNode[] {
  const root: ElementFrame = { tag: "root", props: {}, children: [] };
  const stack: ElementFrame[] = [root];
  let nodeSeq = 0;
  let pos = 0;

  while (pos < sanitizedHtml.length) {
    if (sanitizedHtml[pos] !== "<") {
      const nextLt = sanitizedHtml.indexOf("<", pos);
      const end = nextLt === -1 ? sanitizedHtml.length : nextLt;
      const decoded = decodeEntities(sanitizedHtml.slice(pos, end));
      if (decoded.length > 0) {
        stack[stack.length - 1].children.push(decoded);
      }
      pos = end;
      continue;
    }

    const closeIdx = findTagCloseIndex(sanitizedHtml, pos + 1);
    if (closeIdx === -1) {
      const decoded = decodeEntities(sanitizedHtml.slice(pos));
      if (decoded.length > 0) {
        stack[stack.length - 1].children.push(decoded);
      }
      break;
    }

    const inner = sanitizedHtml.slice(pos + 1, closeIdx);
    const tagMatch = /^(\/?)([a-zA-Z][a-zA-Z0-9]*)(?:\s([\s\S]*)|(\s*\/?))$/.exec(inner);
    if (!tagMatch) {
      stack[stack.length - 1].children.push("<");
      pos += 1;
      continue;
    }

    pos = closeIdx + 1;
    const isClosing = tagMatch[1] === "/";
    const tag = tagMatch[2].toLowerCase();
    const attrsRaw = tagMatch[3] ?? tagMatch[4] ?? "";
    if (!ALLOWED_RENDER_TAGS.has(tag)) continue;

    if (isClosing) {
      for (let i = stack.length - 1; i >= 1; i -= 1) {
        if (stack[i].tag === tag) {
          while (stack.length - 1 >= i) {
            const finished = stack.pop();
            if (!finished) break;
            const el = React.createElement(
              finished.tag,
              finished.props,
              finished.children.length > 0 ? finished.children : undefined,
            );
            stack[stack.length - 1].children.push(el);
          }
          break;
        }
      }
      continue;
    }

    nodeSeq += 1;
    const props = parseTagProps(attrsRaw, `sh-${tag}-${nodeSeq}`);
    const selfClosing = VOID_TAGS.has(tag) || /\/\s*$/.test(attrsRaw);
    if (selfClosing) {
      stack[stack.length - 1].children.push(React.createElement(tag, props));
    } else {
      stack.push({ tag, props, children: [] });
    }
  }

  while (stack.length > 1) {
    const unclosed = stack.pop();
    if (!unclosed) break;
    const el = React.createElement(
      unclosed.tag,
      unclosed.props,
      unclosed.children.length > 0 ? unclosed.children : undefined,
    );
    stack[stack.length - 1].children.push(el);
  }

  return root.children;
}

export interface SanitizedHtmlViewProps {
  html: string;
  className?: string;
}

/**
 * Renderiza HTML previamente sanitizado via allowlist (`DOMPurify.sanitize`) em nós React nativos,
 * eliminando `dangerouslySetInnerHTML` tanto no Browser quanto em SSR/Vitest.
 */
export const SanitizedHtmlView: React.FC<SanitizedHtmlViewProps> = ({ html, className }) => {
  const nodes = useMemo(() => {
    const clean = DOMPurify.sanitize(html);
    return parseSanitizedHtmlToNodes(clean);
  }, [html]);

  return <div className={className}>{nodes}</div>;
};
