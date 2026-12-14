import React from "react";

/**
 * Valida estritamente se uma URL usa protocolo `https:` seguro.
 * Rejeita `javascript:`, `data:`, `http:`, `vbscript:` e URLs malformadas.
 */
export function isSafeHttpsUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || !/^https:\/\//i.test(trimmed)) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function splitTableCells(line: string): string[] {
  const trimmed = line.trim();
  const withoutOuterPipes = trimmed.replace(/^\|/, "").replace(/\|$/, "");
  return withoutOuterPipes.split("|").map((cell) => cell.trim());
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("-")) return false;
  const cells = splitTableCells(trimmed);
  return cells.length >= 2 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function parseInline(text: string, keyPrefix: string, depth = 0): React.ReactNode[] {
  if (!text) return [];
  if (depth > 4) return [text];

  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  let tokenIdx = 0;
  let plainBuffer = "";

  const flushPlain = () => {
    if (plainBuffer) {
      nodes.push(plainBuffer);
      plainBuffer = "";
    }
  };

  while (cursor < text.length) {
    const ch = text[cursor];

    // 1. Código inline: `code`
    if (ch === "`") {
      const closeIdx = text.indexOf("`", cursor + 1);
      if (closeIdx > cursor + 1) {
        flushPlain();
        const codeText = text.slice(cursor + 1, closeIdx);
        nodes.push(
          <code
            key={`${keyPrefix}-code-${tokenIdx++}`}
            className="rounded bg-[var(--surface-chip-muted)] px-1 py-0.5 font-mono text-[11px] text-[var(--ink-primary)]"
          >
            {codeText}
          </code>,
        );
        cursor = closeIdx + 1;
        continue;
      }
    }

    // 2. Link Markdown: [label](url) — apenas https:// vira <a>
    if (ch === "[") {
      const closeBracket = text.indexOf("]", cursor + 1);
      if (closeBracket > cursor + 1 && text[closeBracket + 1] === "(") {
        const closeParen = text.indexOf(")", closeBracket + 2);
        if (closeParen > closeBracket + 2) {
          flushPlain();
          const label = text.slice(cursor + 1, closeBracket);
          const rawUrl = text.slice(closeBracket + 2, closeParen).trim();
          const linkKey = `${keyPrefix}-link-${tokenIdx++}`;
          const labelNodes = parseInline(label, linkKey, depth + 1);

          if (isSafeHttpsUrl(rawUrl)) {
            nodes.push(
              <a
                key={linkKey}
                href={rawUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--ink-clinical)] underline underline-offset-2 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-focus)]"
              >
                {labelNodes}
              </a>,
            );
          } else {
            nodes.push(<React.Fragment key={linkKey}>{labelNodes}</React.Fragment>);
          }
          cursor = closeParen + 1;
          continue;
        }
      }
    }

    // 3. Negrito: **texto**
    if (ch === "*" && text[cursor + 1] === "*") {
      const closeBold = text.indexOf("**", cursor + 2);
      if (closeBold > cursor + 2) {
        const inner = text.slice(cursor + 2, closeBold);
        if (inner.trim().length > 0 && !inner.startsWith(" ") && !inner.endsWith(" ")) {
          flushPlain();
          const boldKey = `${keyPrefix}-b-${tokenIdx++}`;
          nodes.push(
            <strong key={boldKey} className="font-semibold text-[var(--ink-primary)]">
              {parseInline(inner, boldKey, depth + 1)}
            </strong>,
          );
          cursor = closeBold + 2;
          continue;
        }
      }
    }

    // 4. Itálico: *texto*
    if (ch === "*" && text[cursor + 1] !== "*" && text[cursor + 1] !== " ") {
      let closeItalic = -1;
      for (let j = cursor + 2; j < text.length; j++) {
        if (text[j] === "*" && text[j - 1] !== "*" && text[j + 1] !== "*" && text[j - 1] !== " ") {
          closeItalic = j;
          break;
        }
      }
      if (closeItalic > cursor + 1) {
        flushPlain();
        const inner = text.slice(cursor + 1, closeItalic);
        const italicKey = `${keyPrefix}-i-${tokenIdx++}`;
        nodes.push(
          <em key={italicKey} className="italic">
            {parseInline(inner, italicKey, depth + 1)}
          </em>,
        );
        cursor = closeItalic + 1;
        continue;
      }
    }

    plainBuffer += ch;
    cursor += 1;
  }

  flushPlain();
  return nodes;
}

const HEADING_RE = /^(#{1,4})\s+(\S.*)$/;
const HORIZONTAL_RULE_RE = /^(?:---+|\*\*\*+|___+)\s*$/;
const UNORDERED_LIST_RE = /^\s*[-*•]\s+(\S.*)$/;
const ORDERED_LIST_RE = /^\s*\d+\.\s+(\S.*)$/;
const BLOCKQUOTE_RE = /^\s*>\s?/;

function isBlockStarter(lines: string[], index: number): boolean {
  const line = lines[index] ?? "";
  if (!line.trim()) return true;
  if (/^```/.test(line.trim())) return true;
  if (HEADING_RE.test(line)) return true;
  if (HORIZONTAL_RULE_RE.test(line.trim())) return true;
  if (UNORDERED_LIST_RE.test(line)) return true;
  if (ORDERED_LIST_RE.test(line)) return true;
  if (BLOCKQUOTE_RE.test(line)) return true;
  if (line.includes("|") && index + 1 < lines.length && isTableSeparatorLine(lines[index + 1])) {
    return true;
  }
  return false;
}

export interface SafeClinicalMarkdownProps {
  content: string;
  className?: string;
}

/**
 * Renderizador Markdown clínico 100% declarativo em React (sem injeção de HTML bruto).
 * Suporta headings, negrito, itálico, código inline/bloco, listas, tabelas e links `https://`.
 * Qualquer tag HTML crua ou esquema perigoso (`javascript:`, `data:`, `http:`) é neutralizado.
 */
export const SafeClinicalMarkdown: React.FC<SafeClinicalMarkdownProps> = ({
  content,
  className = "",
}) => {
  const normalized = content.replace(/\r\n?/g, "\n");
  const lines = normalized.split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Bloco de código cercado (```)
    if (trimmed.startsWith("```")) {
      const startLine = i;
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push(
        <pre
          key={`code-${startLine}`}
          className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-chip-muted)] p-2 font-mono text-[11px] leading-snug text-[var(--ink-primary)]"
        >
          <code>{codeLines.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    // Heading (# a ####)
    const headingMatch = line.match(HEADING_RE);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2].trim();
      const key = `h-${i}`;
      if (level <= 3) {
        blocks.push(
          <h3
            key={key}
            className={`${level <= 2 ? "text-[13px]" : "text-xs"} font-semibold text-[var(--ink-primary)] pt-0.5`}
          >
            {parseInline(headingText, key)}
          </h3>,
        );
      } else {
        blocks.push(
          <h4 key={key} className="text-xs font-semibold text-[var(--ink-secondary)]">
            {parseInline(headingText, key)}
          </h4>,
        );
      }
      i += 1;
      continue;
    }

    // Linha horizontal
    if (HORIZONTAL_RULE_RE.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className="border-[var(--border-subtle)] my-1" />);
      i += 1;
      continue;
    }

    // Tabela Markdown simples
    if (line.includes("|") && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1])) {
      const startLine = i;
      const headers = splitTableCells(line).map((text, col) => ({
        colKey: `c${col}`,
        colIdx: col,
        text,
      }));
      i += 2;
      const rows: { lineNo: number; cells: string[] }[] = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
        rows.push({ lineNo: i, cells: splitTableCells(lines[i]) });
        i += 1;
      }
      blocks.push(
        <div key={`tbl-${startLine}`} className="overflow-x-auto my-1">
          <table className="w-full border-collapse text-[11px] text-left">
            <thead className="bg-[var(--surface-chip-muted)]">
              <tr>
                {headers.map((header) => (
                  <th
                    key={`th-${startLine}-${header.colKey}`}
                    className="border border-[var(--border-subtle)] px-2 py-1 font-semibold text-[var(--ink-primary)]"
                  >
                    {parseInline(header.text, `th-${startLine}-${header.colKey}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`tr-${row.lineNo}`}>
                  {headers.map((header) => (
                    <td
                      key={`td-${row.lineNo}-${header.colKey}`}
                      className="border border-[var(--border-subtle)] px-2 py-1 text-[var(--ink-secondary)] align-top"
                    >
                      {parseInline(
                        row.cells[header.colIdx] ?? "",
                        `td-${row.lineNo}-${header.colKey}`,
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Lista não-ordenada (- item / * item)
    if (UNORDERED_LIST_RE.test(line)) {
      const startLine = i;
      const items: { lineNo: number; text: string }[] = [];
      while (i < lines.length) {
        const m = lines[i].match(UNORDERED_LIST_RE);
        if (!m) break;
        items.push({ lineNo: i, text: m[1].trim() });
        i += 1;
      }
      if (i === startLine) i += 1;
      blocks.push(
        <ul
          key={`ul-${startLine}`}
          className="list-disc pl-4 space-y-0.5 text-[var(--ink-primary)]"
        >
          {items.map((item) => (
            <li key={`uli-${item.lineNo}`}>{parseInline(item.text, `uli-${item.lineNo}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // Lista ordenada (1. item)
    if (ORDERED_LIST_RE.test(line)) {
      const startLine = i;
      const items: { lineNo: number; text: string }[] = [];
      while (i < lines.length) {
        const m = lines[i].match(ORDERED_LIST_RE);
        if (!m) break;
        items.push({ lineNo: i, text: m[1].trim() });
        i += 1;
      }
      if (i === startLine) i += 1;
      blocks.push(
        <ol
          key={`ol-${startLine}`}
          className="list-decimal pl-4 space-y-0.5 text-[var(--ink-primary)]"
        >
          {items.map((item) => (
            <li key={`oli-${item.lineNo}`}>{parseInline(item.text, `oli-${item.lineNo}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    // Citação (> texto)
    if (BLOCKQUOTE_RE.test(line)) {
      const startLine = i;
      const quoteLines: { lineNo: number; text: string }[] = [];
      while (i < lines.length && BLOCKQUOTE_RE.test(lines[i])) {
        quoteLines.push({ lineNo: i, text: lines[i].replace(BLOCKQUOTE_RE, "") });
        i += 1;
      }
      if (i === startLine) i += 1;
      blocks.push(
        <blockquote
          key={`bq-${startLine}`}
          className="border-l-2 border-[var(--border-medium)] pl-2.5 text-[var(--ink-secondary)] space-y-0.5"
        >
          {quoteLines.map((qLine) => (
            <p key={`bql-${qLine.lineNo}`}>{parseInline(qLine.text, `bql-${qLine.lineNo}`)}</p>
          ))}
        </blockquote>,
      );
      continue;
    }

    // Parágrafo comum (linhas consecutivas até novo bloco)
    const startLine = i;
    const paraLines: { lineNo: number; text: string }[] = [{ lineNo: i, text: line }];
    i += 1;
    while (i < lines.length && !isBlockStarter(lines, i)) {
      paraLines.push({ lineNo: i, text: lines[i] });
      i += 1;
    }
    blocks.push(
      <p key={`p-${startLine}`} className="text-[var(--ink-primary)]">
        {paraLines.map((pLine) => (
          <React.Fragment key={`pl-${pLine.lineNo}`}>
            {pLine.lineNo > startLine && <br />}
            {parseInline(pLine.text, `pl-${pLine.lineNo}`)}
          </React.Fragment>
        ))}
      </p>,
    );
  }

  return (
    <div className={`space-y-1.5 text-xs leading-relaxed break-words ${className}`}>{blocks}</div>
  );
};
