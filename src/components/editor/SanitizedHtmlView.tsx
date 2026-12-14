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
        return Number.isFinite(cp) ? String.fromCodePoint(cp) : match;
      }
      if (lower.startsWith("#")) {
        const cp = Number.parseInt(lower.slice(1), 10);
        return Number.isFinite(cp) ? String.fromCodePoint(cp) : match;
      }
      return match;
    },
  );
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
  const attrRegex = /([a-zA-Z_:][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const match of rawAttrs.matchAll(attrRegex)) {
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

function parseSanitizedHtmlToNodes(sanitizedHtml: string): React.ReactNode[] {
  const root: ElementFrame = { tag: "root", props: {}, children: [] };
  const stack: ElementFrame[] = [root];
  const tokenRegex = /<\/?([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>|([^<]+)/g;
  let nodeSeq = 0;

  for (const match of sanitizedHtml.matchAll(tokenRegex)) {
    const full = match[0];
    const tagRaw = match[1];
    const attrsRaw = match[2] ?? "";
    const textChunk = match[3];

    if (textChunk !== undefined) {
      const decoded = decodeEntities(textChunk);
      if (decoded.length > 0) {
        stack[stack.length - 1].children.push(decoded);
      }
      continue;
    }

    if (!tagRaw) continue;
    const tag = tagRaw.toLowerCase();
    if (!ALLOWED_RENDER_TAGS.has(tag)) continue;

    if (full.startsWith("</")) {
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
    const selfClosing = VOID_TAGS.has(tag) || attrsRaw.trimEnd().endsWith("/");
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
