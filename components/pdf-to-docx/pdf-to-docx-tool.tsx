"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  FileText,
  FileType2,
  Info,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { FileDrop } from "@/components/tools/file-drop";
import { DownloadCard } from "@/components/tools/download-card";
import { fileStem, sanitizeFilename, triggerDownload } from "@/lib/download";
import { loadPdf } from "@/lib/pdf";
import { cn, formatBytes } from "@/lib/utils";

type GeneratedDocx = {
  name: string;
  size: number;
  pages: number;
  words: number;
  preview: string;
  url: string;
};

type TextLine = {
  text: string;
  size: number;
  y: number;
  x: number;
};

const MAX_FILE_SIZE = 100 * 1024 * 1024;
const MAX_PAGES = 200;

function cleanText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function makeLines(
  items: Array<{ str: string; x: number; y: number; size: number }>,
): TextLine[] {
  const sorted = [...items]
    .filter((item) => item.str.trim().length > 0)
    .sort((a, b) => a.y - b.y || a.x - b.x);

  const lines: TextLine[] = [];

  for (const item of sorted) {
    const tolerance = Math.max(3, Math.min(item.size, 24) * 0.65);
    const line = lines[lines.length - 1];

    if (line && Math.abs(item.y - line.y) <= tolerance) {
      const gap = item.x - (line.x + line.text.length * item.size * 0.48);
      const needsSpace = gap > item.size * 0.28 && !line.text.endsWith(" ");
      line.text += `${needsSpace ? " " : ""}${item.str}`;
      line.size = Math.max(line.size, item.size);
      line.x = Math.min(line.x, item.x);
    } else {
      lines.push({ text: item.str, size: item.size, y: item.y, x: item.x });
    }
  }

  return lines
    .map((line) => ({ ...line, text: cleanText(line.text) }))
    .filter((line) => line.text.length > 0);
}

function median(values: number[]) {
  if (values.length === 0) return 11;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

export function PdfToDocxTool() {
  const [file, setFile] = useState<File | null>(null);
  const [filename, setFilename] = useState("bench-document");
  const [detectHeadings, setDetectHeadings] = useState(true);
  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [generated, setGenerated] = useState<GeneratedDocx | null>(null);

  const generatedRef = useRef<GeneratedDocx | null>(null);

  useEffect(() => {
    return () => {
      if (generatedRef.current) URL.revokeObjectURL(generatedRef.current.url);
    };
  }, []);

  function setGeneratedDocx(next: GeneratedDocx | null) {
    if (generatedRef.current && generatedRef.current.url !== next?.url) {
      URL.revokeObjectURL(generatedRef.current.url);
    }
    generatedRef.current = next;
    setGenerated(next);
  }

  function chooseFile(files: File[]) {
    if (isConverting) return;
    const next = files[0];
    if (!next) return;

    if (!next.name.toLowerCase().endsWith(".pdf") && next.type !== "application/pdf") {
      setError("That file isn't a PDF. Choose a PDF document to convert.");
      return;
    }
    if (next.size > MAX_FILE_SIZE) {
      setError("This file is over 100 MB. Try a smaller PDF.");
      return;
    }

    setGeneratedDocx(null);
    setError(null);
    setProgress("");
    setFile(next);
    setFilename(fileStem(next.name));
  }

  function clearFile() {
    if (isConverting) return;
    setFile(null);
    setError(null);
    setProgress("");
    setGeneratedDocx(null);
  }

  async function convert() {
    if (!file || isConverting) return;

    setIsConverting(true);
    setError(null);
    setGeneratedDocx(null);
    setProgress("Opening the PDF…");

    try {
      const [{ Document, Packer, Paragraph, TextRun, PageBreak, HeadingLevel }, pdfjs] =
        await Promise.all([import("docx"), import("pdfjs-dist")]);

      const pdf = await loadPdf(file);
      const pageCount = pdf.numPages;

      if (pageCount > MAX_PAGES) {
        await pdf.cleanup();
        throw new Error(`This PDF has ${pageCount} pages. The limit is ${MAX_PAGES}.`);
      }

      const pageLines: TextLine[][] = [];
      let totalCharacters = 0;

      for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
        setProgress(`Reading page ${pageNumber} of ${pageCount}…`);
        const page = await pdf.getPage(pageNumber);
        const viewport = page.getViewport({ scale: 1 });
        const content = await page.getTextContent();

        const items: Array<{ str: string; x: number; y: number; size: number }> = [];

        for (const raw of content.items) {
          if (!("str" in raw) || !raw.str) continue;
          const transform = pdfjs.Util.transform(viewport.transform, raw.transform);
          items.push({
            str: raw.str,
            x: transform[4],
            y: transform[5],
            size: Math.max(1, Math.hypot(transform[2], transform[3])),
          });
        }

        const lines = makeLines(items);
        totalCharacters += lines.reduce((sum, line) => sum + line.text.length, 0);
        pageLines.push(lines);
      }

      await pdf.cleanup();

      if (totalCharacters < 3) {
        throw new Error(
          "This PDF has no selectable text. It may be a scan or a picture-only PDF — this tool does not do OCR.",
        );
      }

      setProgress("Building the Word document…");

      const allSizes = pageLines.flatMap((lines) => lines.map((line) => line.size));
      const bodySize = median(allSizes);
      const children: InstanceType<typeof Paragraph>[] = [];

      pageLines.forEach((lines, pageIndex) => {
        let previousBottom = 0;
        let current: { text: string; size: number; headingLevel: 0 | 1 | 2 | 3 } | null = null;

        const flush = () => {
          if (!current) return;
          const text = cleanText(current.text);

          if (text) {
            if (current.headingLevel > 0) {
              children.push(
                new Paragraph({
                  heading:
                    current.headingLevel === 1
                      ? HeadingLevel.HEADING_1
                      : current.headingLevel === 2
                        ? HeadingLevel.HEADING_2
                        : HeadingLevel.HEADING_3,
                  spacing: { before: 240, after: 100 },
                  children: [new TextRun({ text, bold: true })],
                }),
              );
            } else {
              children.push(
                new Paragraph({
                  spacing: { after: 120, line: 276 },
                  children: [new TextRun({ text, size: 22, font: "Calibri" })],
                }),
              );
            }
          }

          current = null;
        };

        lines.forEach((line) => {
          const ratio = line.size / bodySize;
          const isHeading = detectHeadings && ratio >= 1.35 && line.text.length < 110;
          const headingLevel: 0 | 1 | 2 | 3 = !isHeading
            ? 0
            : ratio >= 2.15
              ? 1
              : ratio >= 1.55
                ? 2
                : 3;
          const gap = previousBottom === 0 ? 0 : line.y - previousBottom;
          const startsNewBlock =
            !current ||
            headingLevel > 0 ||
            current.headingLevel > 0 ||
            gap > Math.max(bodySize * 1.55, 12) ||
            /^(\d+[.)]|[-•▪◦])\s+/.test(line.text);

          if (startsNewBlock) flush();

          if (!current) {
            current = { text: line.text, size: line.size, headingLevel };
          } else {
            current.text += ` ${line.text}`;
            current.size = Math.max(current.size, line.size);
          }

          previousBottom = line.y + line.size * 0.35;
        });

        flush();

        if (pageIndex < pageLines.length - 1) {
          children.push(new Paragraph({ children: [new PageBreak()] }));
        }
      });

      const doc = new Document({
        creator: "Bench",
        title: filename || "Bench document",
        description: "Text extracted from a PDF by Bench.",
        styles: {
          default: {
            document: {
              run: { font: "Calibri", size: 22, color: "18201B" },
              paragraph: { spacing: { line: 276 } },
            },
          },
        },
        sections: [
          {
            properties: {
              page: {
                margin: { top: 1134, right: 1134, bottom: 1134, left: 1134 },
              },
            },
            children,
          },
        ],
      });

      const blob = await Packer.toBlob(doc);
      const name = sanitizeFilename(filename, "docx", "bench-document");
      const url = URL.createObjectURL(blob);
      const words = pageLines
        .flatMap((lines) => lines.map((line) => line.text))
        .join(" ")
        .split(/\s+/)
        .filter(Boolean).length;
      const preview = pageLines
        .flatMap((lines) => lines.map((line) => line.text))
        .join(" ")
        .slice(0, 700);

      setGeneratedDocx({ name, size: blob.size, pages: pageCount, words, preview, url });
      triggerDownload(url, name);
      setProgress("");
    } catch (cause) {
      const message =
        cause instanceof Error && cause.message
          ? cause.message
          : "The PDF could not be converted. Try another file.";
      setError(message);
      setProgress("");
    } finally {
      setIsConverting(false);
    }
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px] xl:gap-10">
      <div className="min-w-0">
        {!file ? (
          <FileDrop
            accept=".pdf,application/pdf"
            title="Drop a PDF here"
            activeTitle="Drop the PDF right here"
            prompt={
              <>
                or choose a <span className="font-medium text-accent">.pdf file</span> from your
                device. Text-based PDFs work best.
              </>
            }
            note="One PDF at a time · up to 200 pages · nothing leaves your browser"
            icon={<FileType2 className="size-5" strokeWidth={1.7} />}
            busy={isConverting}
            onFiles={chooseFile}
          />
        ) : (
          <div className="rounded-[1.5rem] border border-line bg-surface p-5 shadow-paper sm:p-6">
            <div className="flex items-start gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-line bg-accent-soft text-accent">
                <FileText className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium tracking-[-0.02em]">{file.name}</p>
                <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
                  PDF document · {formatBytes(file.size)}
                </p>
              </div>
              <button
                type="button"
                onClick={clearFile}
                disabled={isConverting}
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-medium text-muted transition-colors hover:bg-accent-soft/60 hover:text-accent-dark disabled:opacity-50"
              >
                <Trash2 className="size-3.5" />
                Remove
              </button>
            </div>

            <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
              {[
                { icon: Sparkles, title: "Text extracted", body: "Characters are read page by page." },
                { icon: FileType2, title: "Editable .docx", body: "Open it in Word, Pages, or Google Docs." },
                { icon: ShieldCheck, title: "Local only", body: "The PDF never leaves the tab." },
              ].map((item) => (
                <div key={item.title} className="rounded-xl border border-line bg-paper/55 p-3.5">
                  <item.icon className="size-3.5 text-accent" strokeWidth={1.7} />
                  <p className="mt-2 text-[11.5px] font-medium">{item.title}</p>
                  <p className="mt-1 text-[10.5px] leading-relaxed text-muted">{item.body}</p>
                </div>
              ))}
            </div>

            {generated ? (
              <div className="mt-4 rounded-xl border border-line bg-paper/55 p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-muted">
                    Extracted preview
                  </p>
                  <span className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-muted">
                    {generated.words.toLocaleString()} words
                  </span>
                </div>
                <p data-i18n-skip className="mt-2 line-clamp-4 text-[11px] leading-relaxed text-ink-soft">
                  {generated.preview}
                </p>
              </div>
            ) : null}
          </div>
        )}

        {error ? (
          <div
            className="mt-4 flex items-start gap-3 rounded-xl border border-accent/20 bg-accent-soft/55 px-4 py-3.5 text-[12.5px] leading-relaxed text-accent-dark"
            role="alert"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <p className="flex-1">{error}</p>
            <button
              type="button"
              className="grid size-6 shrink-0 place-items-center rounded-full transition-colors hover:bg-accent/10"
              onClick={() => setError(null)}
              aria-label="Dismiss message"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ) : null}

        {!file ? (
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              { number: "01", title: "Add a PDF", body: "Pick a PDF with selectable text." },
              { number: "02", title: "Lift the words", body: "Text is grouped into readable paragraphs." },
              { number: "03", title: "Export .docx", body: "Edit the result in your word processor." },
            ].map((step) => (
              <div key={step.number} className="rounded-xl border border-line bg-surface/50 p-4">
                <span className="font-mono text-[9px] uppercase tracking-[0.15em] text-accent">
                  {step.number}
                </span>
                <p className="mt-2 text-[12.5px] font-medium">{step.title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">{step.body}</p>
              </div>
            ))}
          </div>
        ) : null}

        <div className="mt-5 flex items-start gap-3 rounded-xl border border-line bg-paper/40 p-4 text-[11px] leading-relaxed text-muted">
          <Info className="mt-0.5 size-3.5 shrink-0 text-accent" />
          <p>
            This is a text conversion, not a page-image conversion. Images, charts, and exact
            placement are not copied. Scanned PDFs need OCR first — they have no selectable text to
            extract.
          </p>
        </div>

        {isConverting ? (
          <div
            className="mt-4 flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-[11.5px] text-muted"
            role="status"
          >
            <Loader2 className="size-4 animate-spin text-accent" />
            {progress || "Working…"}
          </div>
        ) : null}
      </div>

      <aside className="lg:sticky lg:top-[92px]">
        <div className="overflow-hidden rounded-[1.6rem] border border-line bg-surface shadow-paper">
          <div className="flex items-center justify-between border-b border-line bg-paper/55 px-5 py-4">
            <div>
              <p className="eyebrow text-muted">Output</p>
              <h2 className="mt-1.5 text-[16px] font-medium tracking-[-0.025em]">Word setup</h2>
            </div>
            <span className="grid size-9 place-items-center rounded-xl border border-line bg-surface text-accent">
              <FileType2 className="size-4" />
            </span>
          </div>

          <div className="space-y-5 p-5">
            <div>
              <label htmlFor="pdf-docx-filename" className="text-[11.5px] font-medium text-ink">
                File name
              </label>
              <div className="relative mt-2">
                <input
                  id="pdf-docx-filename"
                  type="text"
                  value={filename}
                  onChange={(event) => setFilename(event.target.value)}
                  disabled={isConverting}
                  maxLength={80}
                  placeholder="bench-document"
                  className="h-10 w-full rounded-xl border border-line bg-paper/50 px-3 pr-14 text-[12px] text-ink outline-none transition-colors placeholder:text-muted focus:border-line-strong focus:bg-surface disabled:opacity-60"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                  .docx
                </span>
              </div>
            </div>

            <div>
              <p className="text-[11.5px] font-medium text-ink">Text handling</p>
              <button
                type="button"
                onClick={() => setDetectHeadings((value) => !value)}
                disabled={isConverting}
                aria-pressed={detectHeadings}
                className="mt-2 flex w-full items-center justify-between gap-3 rounded-xl border border-line bg-paper/40 px-3.5 py-3 text-left transition-colors hover:border-line-strong disabled:opacity-60"
              >
                <span>
                  <span className="block text-[11.5px] font-medium">Detect headings</span>
                  <span className="mt-0.5 block text-[10px] text-muted">
                    Turn larger lines into Word headings.
                  </span>
                </span>
                <span
                  className={cn(
                    "relative h-5 w-9 shrink-0 rounded-full transition-colors",
                    detectHeadings ? "bg-accent" : "bg-line-strong",
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-transform",
                      detectHeadings ? "translate-x-[18px]" : "translate-x-0.5",
                    )}
                  />
                </span>
              </button>
            </div>

            <div className="rounded-xl border border-line bg-paper/60 p-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-medium">
                  {file ? "Ready to extract" : "No PDF yet"}
                </span>
                <span className="rounded-full bg-surface px-2 py-1 font-mono text-[8px] uppercase tracking-[0.1em] text-muted ring-1 ring-line">
                  PDF → DOCX
                </span>
              </div>
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
                {file
                  ? "Text is rebuilt into paragraphs. Layout and images are not preserved."
                  : "Add a text-based PDF to get started."}
              </p>
            </div>

            <div>
              <button
                type="button"
                onClick={() => void convert()}
                disabled={!file || isConverting}
                className="group flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3.5 text-[13px] font-semibold text-white shadow-sm transition-all hover:bg-accent-dark hover:shadow-md disabled:cursor-not-allowed disabled:bg-line disabled:text-muted disabled:shadow-none"
              >
                {isConverting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Extracting text…
                  </>
                ) : (
                  <>
                    <FileType2 className="size-4" />
                    Convert to Word
                  </>
                )}
              </button>

              <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[9.5px] text-muted">
                <Lock className="size-3" />
                Nothing is uploaded. Everything runs right here.
              </div>
            </div>

            {generated ? (
              <DownloadCard
                title="Word file ready"
                name={`${generated.name} · ${generated.pages} ${
                  generated.pages === 1 ? "page" : "pages"
                }`}
                size={generated.size}
                href={generated.url}
                onDismiss={() => setGeneratedDocx(null)}
              />
            ) : null}
          </div>

          <div className="flex items-start gap-2.5 border-t border-line bg-paper/45 px-5 py-3.5">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-forest" />
            <p className="text-[9.5px] leading-relaxed text-muted">
              The PDF is parsed by your browser. No server, no retention, no account.
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between px-1 text-[9.5px] text-muted">
          <span className="flex items-center gap-1.5">
            <FileText className="size-3.5" />
            Text-based PDFs
          </span>
          <span className="flex items-center gap-1.5">
            <Check className="size-3.5" />
            No OCR
          </span>
        </div>
      </aside>
    </div>
  );
}
