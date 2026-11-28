"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Eraser,
  Info,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Type,
  Wand2,
  X,
} from "lucide-react";
import { sanitizeFilename, triggerDownload } from "@/lib/download";
import { cn, formatBytes } from "@/lib/utils";

type CleanupRules = {
  collapseSpaces: boolean;
  trimLines: boolean;
  removeBlankLines: boolean;
  joinWrappedLines: boolean;
  straightenQuotes: boolean;
  stripHtml: boolean;
  fixPunctuation: boolean;
};

const DEFAULT_RULES: CleanupRules = {
  collapseSpaces: true,
  trimLines: true,
  removeBlankLines: true,
  joinWrappedLines: false,
  straightenQuotes: true,
  stripHtml: true,
  fixPunctuation: true,
};

const RULE_ITEMS: Array<{ key: keyof CleanupRules; label: string; hint: string }> = [
  {
    key: "collapseSpaces",
    label: "Collapse repeated spaces and tabs",
    hint: "Runs of two or more spaces or tabs become one space.",
  },
  {
    key: "trimLines",
    label: "Trim each line",
    hint: "Remove leading and trailing whitespace on every line.",
  },
  {
    key: "removeBlankLines",
    label: "Remove blank lines",
    hint: "Drop empty lines left behind by copy-paste.",
  },
  {
    key: "joinWrappedLines",
    label: "Join wrapped lines into paragraphs",
    hint: "Merge single line breaks; lists and blank-line paragraphs stay put.",
  },
  {
    key: "straightenQuotes",
    label: "Straighten smart quotes and dashes",
    hint: "Curly quotes, en and em dashes, and ellipses become plain ASCII.",
  },
  {
    key: "stripHtml",
    label: "Strip HTML tags",
    hint: "Remove tags, comments, and scripts; decode common entities.",
  },
  {
    key: "fixPunctuation",
    label: "Fix spacing around punctuation",
    hint: "No space before , . ! ? and one space after , ; :",
  },
];

const SAMPLE_TEXT = `  <p>“The best tools disappear,” she said — and that is the whole idea.</p>

  This paragraph came from a web page.&nbsp;It arrived with   extra spaces, a stray tab, and a line
that wrapped in the middle of a sentence.

  Things to try:
  • Turn on “Join wrapped lines” to merge broken sentences.
  • Turn off “Remove blank lines” to keep the air in a draft.
  • Watch the word count update as you type.

  “Clean it, then copy it.”   `;

const LIST_LINE_PATTERN =
  /^(?:[-*+•·▪◦–—]\s+|\d{1,3}[.)]\s+|[a-zA-Z][.)]\s+|#{1,6}\s+|>\s+|\|)/;

function normalizeText(value: string) {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u00a0\u2007\u202f]/g, " ")
    .replace(/[\u2000-\u200a\u205f]/g, " ")
    .replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g, "");
}

const HTML_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  mdash: "\u2014",
  ndash: "\u2013",
  hellip: "\u2026",
  rsquo: "\u2019",
  lsquo: "\u2018",
  rdquo: "\u201d",
  ldquo: "\u201c",
};

function decodeEntities(value: string) {
  return value.replace(
    /&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g,
    (match, entity: string) => {
      if (entity.startsWith("#")) {
        const isHex = entity[1] === "x" || entity[1] === "X";
        const code = Number.parseInt(isHex ? entity.slice(2) : entity.slice(1), isHex ? 16 : 10);
        if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
          try {
            return String.fromCodePoint(code);
          } catch {
            return match;
          }
        }
        return match;
      }

      return HTML_ENTITIES[entity.toLowerCase()] ?? match;
    },
  );
}

function stripHtmlTags(value: string) {
  const withoutMarkup = value
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(
      /<\/\s*(?:p|div|section|article|header|footer|h[1-6]|blockquote|pre|tr)\s*>/gi,
      "\n\n",
    )
    .replace(/<\/\s*li\s*>/gi, "\n")
    .replace(/<\/?[a-zA-Z][^>]*>/g, "");

  return decodeEntities(withoutMarkup);
}

function straightenQuotes(value: string) {
  return value
    .replace(/[\u2018\u2019\u201a\u201b\u2032]/g, "'")
    .replace(/[\u201c\u201d\u201e\u201f\u2033]/g, '"')
    .replace(/[\u2013\u2014\u2015\u2212]/g, "-")
    .replace(/\u2011/g, "-")
    .replace(/\u2026/g, "...");
}

function collapseSpaces(value: string) {
  return value.replace(/[ \t]+/g, " ");
}

function trimLines(value: string) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .join("\n");
}

function removeBlankLines(value: string) {
  return value
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .join("\n");
}

function joinWrapped(value: string) {
  return value
    .split(/\n{2,}/)
    .map((paragraph) => {
      const blocks: string[] = [];
      let buffer: string[] = [];

      const flush = () => {
        if (buffer.length > 0) {
          blocks.push(buffer.join(" "));
          buffer = [];
        }
      };

      for (const line of paragraph.split("\n")) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        if (LIST_LINE_PATTERN.test(trimmed)) {
          flush();
          blocks.push(trimmed);
        } else {
          buffer.push(trimmed);
        }
      }

      flush();
      return blocks.join("\n");
    })
    .filter((paragraph) => paragraph.length > 0)
    .join("\n\n");
}

function fixPunctuation(value: string) {
  return value
    .replace(/[ \t]+([,.;:!?%])/g, "$1")
    .replace(/[ \t]+([)\]}])/g, "$1")
    .replace(/([([{])[ \t]+/g, "$1")
    .replace(/([,;:])(?=[A-Za-z])/g, "$1 ")
    .replace(/([!?])(?=[A-Z])/g, "$1 ")
    .replace(/([a-z]\.)(?=[A-Z])/g, "$1 ");
}

function applyCleanupRules(value: string, rules: CleanupRules) {
  let next = normalizeText(value);

  if (rules.stripHtml) next = stripHtmlTags(next);
  if (rules.straightenQuotes) next = straightenQuotes(next);
  if (rules.collapseSpaces) next = collapseSpaces(next);
  if (rules.trimLines) next = trimLines(next);
  if (rules.joinWrappedLines) next = joinWrapped(next);
  if (rules.removeBlankLines && !rules.joinWrappedLines) next = removeBlankLines(next);
  if (rules.fixPunctuation) next = fixPunctuation(next);

  return next.trim();
}

function getStats(value: string) {
  const trimmed = value.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const lines = value ? value.split(/\r\n?|\n/).length : 0;
  const readMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / 200));

  return { words, characters: value.length, lines, readMinutes };
}

function byteLength(value: string) {
  if (typeof TextEncoder === "undefined") return value.length;
  return new TextEncoder().encode(value).length;
}

export function TextCleanupTool() {
  const [text, setText] = useState("");
  const [rules, setRules] = useState<CleanupRules>(DEFAULT_RULES);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const copyTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    };
  }, []);

  const stats = useMemo(() => getStats(text), [text]);
  const bytes = useMemo(() => byteLength(text), [text]);
  const hasText = text.trim().length > 0;
  const activeRules = RULE_ITEMS.filter((item) => rules[item.key]).length;

  const downloadName = useMemo(() => {
    const firstLine =
      text
        .split("\n")
        .map((line) => line.trim())
        .find((line) => line.length > 0) ?? "bench-text";
    return sanitizeFilename(firstLine.slice(0, 60), "txt", "bench-text");
  }, [text]);

  function cleanNow() {
    setError(null);

    if (!hasText) {
      setMessage("Add some text first — or load the sample.");
      return;
    }

    const next = applyCleanupRules(text, rules);

    if (next === text) {
      setMessage("Already clean — nothing to change with these rules.");
      return;
    }

    setText(next);

    if (!next.trim()) {
      setMessage("Cleaned. Nothing was left after the selected rules ran.");
      return;
    }

    const nextWords = getStats(next).words;
    setMessage(`Cleaned. ${nextWords.toLocaleString()} words ready to copy.`);
  }

  async function copyText() {
    if (!hasText) return;

    setError(null);

    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(text);

      setCopied(true);
      setMessage("Copied to clipboard.");
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
      setError(
        "Your browser blocked clipboard access. Select the text and press Ctrl/Cmd + C instead.",
      );
    }
  }

  function downloadText() {
    if (!hasText) return;

    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, downloadName);
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    setError(null);
    setMessage(`Downloading ${downloadName}.`);
  }

  function clearText() {
    setText("");
    setCopied(false);
    setError(null);
    setMessage("Editor cleared — paste something new.");
    textareaRef.current?.focus();
  }

  function loadSample() {
    if (hasText && !window.confirm("Replace the current text with the sample?")) return;

    setText(SAMPLE_TEXT);
    setCopied(false);
    setError(null);
    setMessage("Sample loaded. Try a rule, then press Clean text.");
  }

  function toggleRule(key: keyof CleanupRules) {
    const item = RULE_ITEMS.find((rule) => rule.key === key);
    setRules((current) => ({ ...current, [key]: !current[key] }));
    if (item) setMessage(`${item.label} ${rules[key] ? "off" : "on"}.`);
  }

  function resetRules() {
    setRules({ ...DEFAULT_RULES });
    setMessage("Rules reset to their defaults.");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      cleanNow();
    }
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px] xl:gap-10">
      <div className="min-w-0">
        <div className="overflow-hidden rounded-[1.6rem] border border-line bg-surface shadow-paper">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-paper/45 px-5 py-4">
            <div>
              <p className="eyebrow text-muted">Editor</p>
              <h2
                id="text-cleanup-editor-title"
                className="mt-1.5 text-[16px] font-medium tracking-[-0.025em]"
              >
                Your text
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-line bg-surface px-2.5 py-1 font-mono text-[8.5px] uppercase tracking-[0.1em] text-muted">
                {stats.words.toLocaleString()} words
              </span>
              <button
                type="button"
                onClick={loadSample}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[10.5px] font-medium text-ink-soft transition-colors hover:border-line-strong hover:text-accent"
              >
                <Sparkles className="size-3" />
                Load sample
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-px border-b border-line bg-line sm:grid-cols-4">
            {[
              { label: "Words", value: stats.words.toLocaleString() },
              { label: "Characters", value: stats.characters.toLocaleString() },
              { label: "Lines", value: stats.lines.toLocaleString() },
              {
                label: "Read time",
                value: stats.words === 0 ? "0 min" : `${stats.readMinutes} min`,
              },
            ].map((stat) => (
              <div key={stat.label} className="bg-surface px-4 py-3">
                <p className="text-[14px] font-medium tracking-[-0.02em] tabular-nums">
                  {stat.value}
                </p>
                <p className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.12em] text-muted">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>

          <div className="p-4 sm:p-5">
            <label htmlFor="text-cleanup-editor" className="sr-only">
              Your text
            </label>
            <textarea
              id="text-cleanup-editor"
              ref={textareaRef}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setMessage(null);
              }}
              onKeyDown={handleKeyDown}
              aria-labelledby="text-cleanup-editor-title"
              aria-describedby="text-cleanup-shortcut"
              spellCheck={false}
              placeholder="Paste an article, a transcript, or an email draft. Stray spaces, smart quotes, HTML tags, and wrapped lines get cleaned up here — nothing is uploaded."
              className="block min-h-[340px] w-full resize-y rounded-xl border border-line bg-paper/35 px-4 py-3.5 text-[13px] leading-[1.8] text-ink outline-none transition-colors placeholder:text-muted/80 focus:border-line-strong focus:bg-paper/55 sm:min-h-[400px]"
            />

            <div
              id="text-cleanup-shortcut"
              className="mt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.1em] text-muted"
            >
              <span>Ctrl / ⌘ + Enter to clean</span>
              <span className="flex items-center gap-1.5">
                <Lock className="size-3" />
                Stays in this tab
              </span>
            </div>

            <div
              role="status"
              aria-live="polite"
              className="mt-3 flex min-h-[40px] items-start gap-2.5 rounded-xl border border-line bg-paper/40 px-3.5 py-2.5 text-[11px] leading-relaxed text-muted"
            >
              <Info className="mt-0.5 size-3.5 shrink-0 text-accent" />
              <p className="flex-1">
                {message ??
                  "Everything happens in this tab — no upload, no account, no tracking."}
              </p>
            </div>

            {error ? (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2.5 rounded-xl border border-accent/20 bg-accent-soft/55 px-3.5 py-3 text-[11.5px] leading-relaxed text-accent-dark"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <p className="flex-1">{error}</p>
                <button
                  type="button"
                  onClick={() => setError(null)}
                  aria-label="Dismiss message"
                  className="grid size-5 shrink-0 place-items-center rounded-full transition-colors hover:bg-accent/10"
                >
                  <X className="size-3" />
                </button>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-line bg-paper/45 px-4 py-4 sm:px-5">
            <button
              type="button"
              onClick={cleanNow}
              disabled={!hasText}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-[12px] font-semibold text-white shadow-sm transition-all hover:bg-accent-dark hover:shadow-md disabled:cursor-not-allowed disabled:bg-line disabled:text-muted disabled:shadow-none"
            >
              <Wand2 className="size-3.5" />
              Clean text
            </button>

            <button
              type="button"
              onClick={() => void copyText()}
              disabled={!hasText}
              className={cn(
                "inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-[12px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45",
                copied
                  ? "border-accent/30 bg-accent-soft/50 text-accent-dark"
                  : "border-line bg-surface text-ink hover:border-line-strong",
              )}
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>

            <button
              type="button"
              onClick={clearText}
              disabled={!hasText}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-[11px] font-medium text-muted transition-colors hover:text-accent disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Eraser className="size-3.5" />
              Clear
            </button>

            <span className="ml-auto hidden items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted sm:flex">
              <ShieldCheck className="size-3 text-forest" />
              Local only
            </span>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-3 rounded-xl border border-line bg-paper/40 p-4 text-[11px] leading-relaxed text-muted">
          <Info className="mt-0.5 size-3.5 shrink-0 text-accent" />
          <p>
            Rules change whitespace, punctuation, and markup only. Your words are never rewritten,
            summarized, or sent anywhere. With every rule off, only line endings and invisible
            characters are normalized.
          </p>
        </div>
      </div>

      <aside className="lg:sticky lg:top-[92px]">
        <div className="overflow-hidden rounded-[1.6rem] border border-line bg-surface shadow-paper scrollbar-thin lg:max-h-[calc(100vh-112px)] lg:overflow-y-auto">
          <div className="flex items-center justify-between gap-3 border-b border-line bg-paper/55 px-5 py-4">
            <div>
              <p className="eyebrow text-muted">Rules</p>
              <h2 className="mt-1.5 text-[16px] font-medium tracking-[-0.025em]">Cleanup rules</h2>
            </div>
            <span className="grid size-9 place-items-center rounded-xl border border-line bg-surface text-accent">
              <Wand2 className="size-4" />
            </span>
          </div>

          <div className="p-5">
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-muted">
                {activeRules} of {RULE_ITEMS.length} on
              </span>
              <button
                type="button"
                onClick={resetRules}
                className="inline-flex items-center gap-1.5 text-[10px] font-medium text-muted transition-colors hover:text-accent"
              >
                <RotateCcw className="size-3" />
                Reset rules
              </button>
            </div>

            <div className="mt-4 space-y-2">
              {RULE_ITEMS.map((item) => {
                const on = rules[item.key];
                const hintId = `text-cleanup-hint-${item.key}`;

                return (
                  <button
                    key={item.key}
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={item.label}
                    aria-describedby={hintId}
                    onClick={() => toggleRule(item.key)}
                    className="flex w-full items-start justify-between gap-3 rounded-xl border border-line bg-paper/40 px-3.5 py-3 text-left transition-colors hover:border-line-strong"
                  >
                    <span className="min-w-0">
                      <span className="block text-[11.5px] font-medium leading-snug text-ink">
                        {item.label}
                      </span>
                      <span
                        id={hintId}
                        className="mt-0.5 block text-[10px] leading-relaxed text-muted"
                      >
                        {item.hint}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors",
                        on ? "bg-accent" : "bg-line-strong",
                      )}
                    >
                      <span
                        className={cn(
                          "absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-transform",
                          on ? "translate-x-[18px]" : "translate-x-0.5",
                        )}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 border-t border-line bg-paper/45 p-5">
            <div className="rounded-xl border border-line bg-surface p-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-medium">
                  {hasText ? "Ready to export" : "Nothing to export"}
                </span>
                <span className="rounded-full bg-paper px-2 py-1 font-mono text-[8px] uppercase tracking-[0.1em] text-muted ring-1 ring-line">
                  {activeRules}/{RULE_ITEMS.length} rules
                </span>
              </div>
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
                {hasText
                  ? `${stats.words.toLocaleString()} words · ${formatBytes(bytes)} as plain text.`
                  : "Paste text or load the sample to get started."}
              </p>
            </div>

            <button
              type="button"
              onClick={downloadText}
              disabled={!hasText}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-[12.5px] font-semibold text-ink transition-all hover:border-line-strong hover:shadow-paper disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Download className="size-4 text-accent" />
              Download .txt
            </button>

            <div className="flex items-start gap-2.5 border-t border-line pt-3">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-forest" />
              <p className="text-[9.5px] leading-relaxed text-muted">
                The text is processed by your browser. No server, no retention, no account.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between px-1 text-[9.5px] text-muted">
          <span className="flex items-center gap-1.5">
            <Type className="size-3.5" />
            Plain text
          </span>
          <span className="flex items-center gap-1.5">
            <Check className="size-3.5" />
            No uploads
          </span>
        </div>
      </aside>
    </div>
  );
}
