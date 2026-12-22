export const DEFAULT_TTS_MAX_CHARS = 3_500;

export interface FormatTextForSpeechResult {
  text: string;
  truncated: boolean;
}

const GREEK_AND_MATH_NAMES: Array<[RegExp, string]> = [
  [/\\(?:alpha)\b/gi, "alpha"],
  [/\\(?:beta)\b/gi, "beta"],
  [/\\(?:gamma)\b/gi, "gamma"],
  [/\\(?:delta)\b/gi, "delta"],
  [/\\(?:epsilon|varepsilon)\b/gi, "epsilon"],
  [/\\(?:theta)\b/gi, "theta"],
  [/\\(?:lambda)\b/gi, "lambda"],
  [/\\(?:mu)\b/gi, "mu"],
  [/\\(?:pi)\b/gi, "pi"],
  [/\\(?:sigma)\b/gi, "sigma"],
  [/\\(?:omega)\b/gi, "omega"],
  [/\\(?:phi|varphi)\b/gi, "phi"],
  [/\\(?:infty)\b/gi, "infinity"],
  [/\\(?:cdot|times)\b/gi, " times "],
  [/\\(?:div)\b/gi, " divided by "],
  [/\\(?:pm)\b/gi, " plus or minus "],
  [/\\(?:leq|le)\b/gi, " less than or equal to "],
  [/\\(?:geq|ge)\b/gi, " greater than or equal to "],
  [/\\(?:neq|ne)\b/gi, " not equal to "],
  [/\\(?:approx)\b/gi, " approximately "],
  [/\\(?:rightarrow|to|implies|Rightarrow)\b/gi, " implies "],
  [/\\(?:leftarrow|Leftarrow)\b/gi, " from "],
  [/\\(?:leftrightarrow|iff|Leftrightarrow)\b/gi, " if and only if "],
  [/\\(?:sum)\b/gi, " sum of "],
  [/\\(?:prod)\b/gi, " product of "],
  [/\\(?:int)\b/gi, " integral of "],
  [/\\(?:partial)\b/gi, " partial "],
  [/\\(?:nabla)\b/gi, " nabla "],
  [/\\(?:in)\b/gi, " in "],
  [/\\(?:notin)\b/gi, " not in "],
  [/\\(?:subset|subseteq)\b/gi, " subset of "],
  [/\\(?:cup)\b/gi, " union "],
  [/\\(?:cap)\b/gi, " intersection "],
];

function convertLatexExpression(expr: string): string {
  let out = expr;

  // \text{...}, \mathrm{...}, \mathbf{...}, \operatorname{...}
  out = out.replace(/\\(?:text|mathrm|mathbf|mathit|operatorname|left|right)\s*\{([^{}]*)\}/g, "$1");
  out = out.replace(/\\(?:left|right)\s*[()[\]|.]/g, " ");

  // Run \sqrt before \frac so nested numerators like \frac{-b \pm \sqrt{b^2 - 4ac}}{2a} collapse cleanly
  for (let i = 0; i < 2; i++) {
    out = out.replace(/\\sqrt\s*\{([^{}]+)\}/g, "square root of $1");
  }

  // Nested-safe simple \frac{a}{b} -> "a over b"
  for (let i = 0; i < 3; i++) {
    out = out.replace(/\\d?frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, "$1 over $2");
  }

  for (const [pattern, replacement] of GREEK_AND_MATH_NAMES) {
    out = out.replace(pattern, replacement);
  }

  // Superscripts & subscripts
  out = out.replace(/\^\s*\{2\}|\^2\b/g, " squared");
  out = out.replace(/\^\s*\{3\}|\^3\b/g, " cubed");
  out = out.replace(/\^\s*\{([^{}]+)\}/g, " to the power of $1");
  out = out.replace(/\^([a-zA-Z0-9])/g, " to the power of $1");
  out = out.replace(/_\s*\{([^{}]+)\}/g, " sub $1");

  // Strip remaining LaTeX commands backslashes
  out = out.replace(/\\[a-zA-Z]+/g, " ");
  out = out.replace(/[{}]/g, " ");
  return out;
}

function replaceDenseTables(markdown: string): string {
  const lines = markdown.split("\n");
  const result: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    const next = (lines[i + 1] || "").trim();
    const isTableHeader = line.includes("|") && next.includes("|") && /^\|?[\s:-]+\|[\s|:-]+\|?$/.test(next);

    if (isTableHeader) {
      let rowCount = 0;
      i += 2;
      while (i < lines.length && lines[i].trim().includes("|") && lines[i].trim().length > 1) {
        rowCount++;
        i++;
      }
      if (rowCount >= 2 || line.split("|").filter(Boolean).length >= 3) {
        result.push(" See the comparison table on screen. ");
      } else {
        result.push(" See the table on screen. ");
      }
      continue;
    }

    result.push(lines[i]);
    i++;
  }

  return result.join("\n");
}

/**
 * Pure, deterministic speech sanitizer for AI Tutor messages.
 * NEVER prepends prompt instructions like "Read this aloud:" because Gemini 3.8 TTS
 * reads the supplied text verbatim.
 */
export function formatTextForSpeech(
  rawText: string,
  maxChars: number = DEFAULT_TTS_MAX_CHARS
): FormatTextForSpeechResult {
  if (!rawText || typeof rawText !== "string") {
    return { text: "", truncated: false };
  }

  let s = rawText.replace(/\r\n/g, "\n");

  // 1. Strip internal attachment markers and untrusted wrapper tags
  s = s.replace(/^\[\[ATTACHMENTS:[^\n]*\]\]\s*/gm, "");
  s = s.replace(/<student_attachment\b[^>]*>[\s\S]*?<\/student_attachment>/gi, "");
  s = s.replace(/<\/?(?:untrusted_[a-z0-9_]+|student_attachment)\b[^>]*>/gi, " ");

  // 2. Replace fenced code blocks with concise spoken cue
  s = s.replace(/```[\s\S]*?```/g, " See the code example on screen. ");

  // 3. Replace Markdown tables cleanly
  s = replaceDenseTables(s);

  // 4. Convert Markdown links [label](url) -> label, remove images ![alt](url) -> alt, strip raw URLs
  s = s.replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1");
  s = s.replace(/\[([^\]]+)\]\((?:https?:\/\/|mailto:|\/)[^)]+\)/g, "$1");
  s = s.replace(/https?:\/\/[^\s)>]+/gi, "");

  // 5. Convert LaTeX / display & inline math before stripping markdown punctuation
  s = s.replace(/\$\$([\s\S]*?)\$\$/g, (_m, expr: string) => ` ${convertLatexExpression(expr)} `);
  s = s.replace(/\\\[([\s\S]*?)\\\]/g, (_m, expr: string) => ` ${convertLatexExpression(expr)} `);
  s = s.replace(/\\\(([\s\S]*?)\\\)/g, (_m, expr: string) => ` ${convertLatexExpression(expr)} `);
  s = s.replace(/(?<!\\)\$([^$\n]+?)\$/g, (_m, expr: string) => ` ${convertLatexExpression(expr)} `);
  // Also catch stray LaTeX commands outside dollar delimiters
  if (/\\[a-zA-Z]+/.test(s)) {
    s = convertLatexExpression(s);
  }

  // 6. Convert common Unicode math & arrow symbols to natural spoken words
  s = s
    .replace(/×/g, " times ")
    .replace(/÷/g, " divided by ")
    .replace(/≤/g, " less than or equal to ")
    .replace(/≥/g, " greater than or equal to ")
    .replace(/≠/g, " not equal to ")
    .replace(/≈/g, " approximately ")
    .replace(/±/g, " plus or minus ")
    .replace(/→|⇒|➔/g, " implies ")
    .replace(/←|⇐/g, " from ")
    .replace(/²/g, " squared")
    .replace(/³/g, " cubed")
    .replace(/√/g, " square root of ")
    .replace(/∞/g, " infinity ");

  // 7. Strip inline backticks (keep contents)
  s = s.replace(/`([^`]+)`/g, "$1");
  s = s.replace(/`/g, "");

  // 8. Strip Markdown horizontal rules, headings, blockquotes, emphasis, and list prefixes
  s = s.replace(/^\s*(?:---+|\*\*\*+|___+)\s*$/gm, " ");
  s = s.replace(/^\s*#{1,6}\s+/gm, "");
  s = s.replace(/^\s*>\s?/gm, "");
  s = s.replace(/^\s*[-*+]\s+/gm, "");
  s = s.replace(/^\s*\d+\.\s+/gm, "");
  s = s.replace(/\*\*([^*]+)\*\*/g, "$1");
  s = s.replace(/__([^_]+)__/g, "$1");
  s = s.replace(/(?<!\w)\*([^*\n]+)\*(?!\w)/g, "$1");
  s = s.replace(/(?<!\w)_([^_\n]+)_(?!\w)/g, "$1");
  s = s.replace(/~~([^~]+)~~/g, "$1");
  s = s.replace(/[*#~]+/g, " ");

  // 9. Turn paragraph/line breaks into natural sentence pauses
  s = s.replace(/\n{2,}/g, ". ");
  s = s.replace(/\n/g, ". ");
  s = s.replace(/\s*\.\s*\.+/g, ".");
  s = s.replace(/([!?])\s*\./g, "$1");
  s = s.replace(/:\s*\./g, ":");
  s = s.replace(/\s+([,.;:!?])/g, "$1");
  s = s.replace(/\s+/g, " ").trim();

  if (s.length <= maxChars) {
    return { text: s, truncated: false };
  }

  const suffix = " That's a summary of the first part — read on screen for the rest.";
  const budget = Math.max(100, maxChars - suffix.length);
  const windowSlice = s.slice(0, budget);

  // Truncate cleanly at nearest sentence boundary within the budget
  const lastSentenceEnd = Math.max(
    windowSlice.lastIndexOf(". "),
    windowSlice.lastIndexOf("! "),
    windowSlice.lastIndexOf("? ")
  );

  let cut: string;
  if (lastSentenceEnd >= Math.floor(budget * 0.45)) {
    cut = windowSlice.slice(0, lastSentenceEnd + 1).trim();
  } else {
    const lastSpace = windowSlice.lastIndexOf(" ");
    cut = (lastSpace > 0 ? windowSlice.slice(0, lastSpace) : windowSlice).trim();
    if (!/[.!?]$/.test(cut)) cut += ".";
  }

  return {
    text: `${cut}${suffix}`.trim(),
    truncated: true,
  };
}
