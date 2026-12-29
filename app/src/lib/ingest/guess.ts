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

const codeGuess = (): TextGuess => ({
  kind: "code",
  ext: "txt",
  mime: "text/plain",
  label: "Code",
});

// Comments and quoted strings can contain backticks before the template.
// Use declarations and calls to distinguish source from Markdown prose.
function hasJavaScriptTemplate(text: string): boolean {
  if (!text.includes("`")) return false;
  return (
    /^[ \t]*(?:export\s+)?(?:const|let|var)\s+[\w$]+\s*=/m.test(text) ||
    /^[ \t]*(?:export\s+(?:default\s+)?)?(?:async\s+)?function(?:\s+[\w$]+)?\s*\(/m.test(text) ||
    /^[ \t]*(?:export\s+(?:default\s+)?)?class\s+[\w$]+\s*(?:extends\s+|\{)/m.test(text) ||
    /^[ \t]*import\s+(?:\{|\*|[\w$]+(?:\s*,|\s+from\s+["']))/m.test(text) ||
    /^[ \t]*[\w$]+(?:\.[\w$]+)*\(\s*`/m.test(text)
  );
}

// Only infer a bare diagram from a distinct header followed by source.
// Other diagram types can always use a fenced mermaid block.
export function isMermaidSource(text: string): boolean {
  return /^(?:(?:flowchart|graph)[ \t]+(?:LR|RL|TB|TD|BT)|sequenceDiagram|classDiagram|stateDiagram(?:-v2)?|erDiagram)[ \t]*;?[ \t]*\r?\n\s*\S/.test(
    text.trimStart(),
  );
}

export function hasMarkdownTable(text: string): boolean {
  return /^ {0,3}(?:\| *:?-+:? *\||\|? *:?-+:? *(?:\| *:?-+:? *)+\|?) *\r?$/m.test(text);
}

function looksLikeTable(text: string): boolean {
  const lines = text.split(/\r?\n/, 12);
  if (lines.length < 2) return false;
  for (const delimiter of [",", "\t", ";"]) {
    const counts = lines.map((line) => line.split(delimiter).length - 1);
    if (counts[0] >= 1 && counts.every((count) => count === counts[0])) return true;
  }
  return false;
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
  if (isMermaidSource(text) || /^ {0,3}(?:```|~~~)/m.test(text)) {
    return { kind: "markdown", ext: "md", mime: "text/markdown", label: "Markdown" };
  }
  if (hasJavaScriptTemplate(text)) return codeGuess();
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
  if (hasMarkdownTable(text)) {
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
  if (
    /^#{1,6}\s/m.test(text) ||
    /^ {0,3}(?:>|\d+[.)])\s+\S/m.test(text) ||
    /(?:^|\s)([*_])(?=\S)[^*_\n]+\1(?=\s|[.,!?]|$)/.test(text) ||
    /(\*\*|__|~~)\S[^\n]*?\1|`[^`\n]+`/.test(text) ||
    /^[-*]\s+\S/m.test(text) ||
    /\[[^\]]+\]\([^)]+\)/.test(text)
  ) {
    return { kind: "markdown", ext: "md", mime: "text/markdown", label: "Markdown" };
  }
  if (CODE_START.test(text) || /[{};]\s*$/m.test(text)) {
    return codeGuess();
  }
  return { kind: "text", ext: "txt", mime: "text/plain", label: "Plain text" };
}

function looksLikeYaml(text: string): boolean {
  if (!text.includes(":") || !/:\s+\S/.test(text)) return false;
  if (/^---\s*$/m.test(text)) return true;
  const lines = text.split(/\r?\n/).filter((line) => line.trim() && !line.trim().startsWith("#"));
  if (lines.length < 2) return false;
  const keyed = lines.filter((line) => /^[A-Za-z_][\w-]*:\s+\S/.test(line));
  return keyed.length >= 2 && keyed.length >= Math.ceil(lines.length * 0.5);
}

export function isHttpUrl(text: string): boolean {
  return /^https?:\/\/\S+$/i.test(text.trim());
}
