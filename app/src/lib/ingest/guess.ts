import { stripYamlFrontmatter } from "./html";

export type GuessKind =
  | "text"
  | "json"
  | "html"
  | "xml"
  | "svg"
  | "url"
  | "markdown"
  | "code"
  | "csv"
  | "yaml";

export interface TextGuess {
  kind: GuessKind;
  ext: string;
  mime: string;
  label: string;
  formatted?: string;
}

const CODE_START =
  /^(?:import |export |function |const |let |var |class |def |package |#include|using |<\?php|SELECT |#!\/)/m;

function gfmTableCells(line: string): string[] {
  let cells = line.trim();
  if (cells.startsWith("|")) cells = cells.slice(1);
  if (cells.endsWith("|")) cells = cells.slice(0, -1);
  return cells.split("|");
}

function isGfmTableDelimiterLine(line: string): boolean {
  if (!line.includes("|")) return false;
  return gfmTableCells(line).every((cell) => /^[\s:]*-{3,}[\s:]*$/.test(cell));
}

function hasGfmTable(text: string): boolean {
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length - 1; i++) {
    if (!lines[i].includes("|") || !isGfmTableDelimiterLine(lines[i + 1])) continue;
    if (gfmTableCells(lines[i]).length === gfmTableCells(lines[i + 1]).length) return true;
  }
  return false;
}

function hasMarkdownBlockSyntax(text: string): boolean {
  return (
    /^#{1,6}\s+\S/m.test(text) ||
    /^(?:```|~~~)/m.test(text) ||
    /^\s*[-*+]\s+(?:\[[ xX]\]\s+)?\S/m.test(text) ||
    /^\s*\d+\.\s+\S/m.test(text) ||
    /^\s*>\s+\S/m.test(text) ||
    hasGfmTable(text)
  );
}

function hasMarkdownInlineSyntax(text: string): boolean {
  return (
    /\[[^\]]+\]\([^)]+\)/.test(text) ||
    /(?:^|[^\w*])\*\*[^\s*](?:[^*\n]*[^\s*])?\*\*(?:[^\w*]|$)/.test(text) ||
    /~~[^\s~](?:[^~\n]*[^\s~])?~~/.test(text) ||
    /`[^`\n]+`/.test(text)
  );
}

function hasFrontmatterWithBody(text: string): boolean {
  const stripped = stripYamlFrontmatter(text);
  return stripped !== text && stripped.trim().length > 0;
}

function looksLikeTable(text: string): boolean {
  if (hasGfmTable(text)) return false;
  const lines = text.split(/\r?\n/, 12);
  if (lines.length < 2) return false;
  if (lines.some((line) => /^(?:#{1,6}\s|```|~~~|>\s|[-*+]\s+\[[ xX]\])/.test(line))) return false;
  for (const delimiter of [",", "\t", ";"]) {
    const counts = lines.map((line) => line.split(delimiter).length - 1);
    if (counts[0] >= 1 && counts.every((count) => count === counts[0])) return true;
  }
  return false;
}

export function looksLikeMarkdown(raw: string): boolean {
  return guessText(raw).kind === "markdown";
}

export function guessText(raw: string): TextGuess {
  const text = raw.trim();
  if (!text) return { kind: "text", ext: "txt", mime: "text/plain", label: "Empty text" };
  if (/^data:[^;,]*;base64,/i.test(text)) {
    return { kind: "text", ext: "txt", mime: "text/plain", label: "Data URL" };
  }
  if (/^<\?xml[\s\S]*<svg[\s>]/i.test(text) || /^<svg[\s>]/i.test(text)) {
    return { kind: "svg", ext: "svg", mime: "image/svg+xml", label: "SVG image" };
  }
  if (text.startsWith("{") || text.startsWith("[")) {
    try {
      const parsed: unknown = JSON.parse(text);
      return {
        kind: "json",
        ext: "json",
        mime: "application/json",
        label: "JSON",
        formatted: JSON.stringify(parsed, null, 2),
      };
    } catch {
      // fall through
    }
  }
  if (
    /^<!doctype html/i.test(text) ||
    /^<html[\s>]/i.test(text) ||
    /<\/(?:div|p|body|table|span|a)>/i.test(text)
  ) {
    return { kind: "html", ext: "html", mime: "text/html", label: "HTML" };
  }
  if (/^<\?xml/i.test(text) || /^<[a-z][\w:-]*[\s\S]*<\/[a-z][\w:-]*>$/i.test(text)) {
    return { kind: "xml", ext: "xml", mime: "application/xml", label: "XML" };
  }
  if (/^https?:\/\/\S+$/i.test(text)) {
    return { kind: "url", ext: "txt", mime: "text/plain", label: "Link" };
  }
  if (hasFrontmatterWithBody(text)) {
    return { kind: "markdown", ext: "md", mime: "text/markdown", label: "Markdown" };
  }
  if (looksLikeYaml(text)) {
    return { kind: "yaml", ext: "yml", mime: "text/yaml", label: "YAML" };
  }
  if (looksLikeTable(text)) {
    if (text.split(/\r?\n/, 1)[0]?.includes("\t")) {
      return { kind: "csv", ext: "tsv", mime: "text/tab-separated-values", label: "Table (TSV)" };
    }
    return { kind: "csv", ext: "csv", mime: "text/csv", label: "Table (CSV)" };
  }
  if (!text.startsWith("#!") && hasMarkdownBlockSyntax(text)) {
    return { kind: "markdown", ext: "md", mime: "text/markdown", label: "Markdown" };
  }
  if (CODE_START.test(text) || /[{};]\s*$/m.test(text)) {
    return { kind: "code", ext: "txt", mime: "text/plain", label: "Code" };
  }
  if (hasMarkdownInlineSyntax(text)) {
    return { kind: "markdown", ext: "md", mime: "text/markdown", label: "Markdown" };
  }
  return { kind: "text", ext: "txt", mime: "text/plain", label: "Plain text" };
}

function looksLikeYaml(text: string): boolean {
  if (hasFrontmatterWithBody(text)) return false;
  if (!text.includes(":") || !/:\s+\S/.test(text)) return false;
  if (/^---\s*(?:\r?\n|$)/.test(text)) return true;
  const lines = text.split(/\r?\n/).filter((line) => line.trim() && !line.trim().startsWith("#"));
  if (lines.length < 2) return false;
  const keyed = lines.filter((line) => /^[A-Za-z_][\w-]*:\s+\S/.test(line));
  return keyed.length >= 2 && keyed.length >= Math.ceil(lines.length * 0.5);
}

export function isHttpUrl(text: string): boolean {
  return /^https?:\/\/\S+$/i.test(text.trim());
}
