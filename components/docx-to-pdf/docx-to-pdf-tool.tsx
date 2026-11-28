"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Download,
  FileDown,
  FileText,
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
import { cn, formatBytes } from "@/lib/utils";

type GeneratedPdf = {
  name: string;
  size: number;
  pages: number;
  url: string;
};

const MAX_PAGES = 50;
const MAX_FILE_SIZE = 50 * 1024 * 1024;

const QUALITY_OPTIONS = [
  { value: 1.5, label: "Standard", detail: "1.5×" },
  { value: 2, label: "High", detail: "2×" },
  { value: 3, label: "Print", detail: "3×" },
] as const;

export function DocxToPdfTool() {
  const [file, setFile] = useState<File | null>(null);
  const [filename, setFilename] = useState("bench-document");
  const [quality, setQuality] = useState<number>(2);
  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [generated, setGenerated] = useState<GeneratedPdf | null>(null);

  const generatedRef = useRef<GeneratedPdf | null>(null);

  useEffect(() => {
    return () => {
      if (generatedRef.current) URL.revokeObjectURL(generatedRef.current.url);
    };
  }, []);

  function setGeneratedPdf(next: GeneratedPdf | null) {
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

    if (!next.name.toLowerCase().endsWith(".docx")) {
      setError("That file isn't a .docx. Save old .doc files as .docx in Word first.");
      return;
    }

    if (next.size > MAX_FILE_SIZE) {
      setError("This file is over 50 MB. Try a smaller document.");
      return;
    }

    setGeneratedPdf(null);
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
    setGeneratedPdf(null);
  }

  async function convert() {
    if (!file || isConverting) return;

    setIsConverting(true);
    setError(null);
    setGeneratedPdf(null);
    setProgress("Reading the document…");

    const host = document.createElement("div");
    host.setAttribute("aria-hidden", "true");
    Object.assign(host.style, {
      position: "fixed",
      left: "-12000px",
      top: "0",
      width: "900px",
      background: "#ffffff",
      zIndex: "-1",
      pointerEvents: "none",
    });
    document.body.appendChild(host);

    try {
      const [{ renderAsync }, { default: html2canvas }, { jsPDF }] = await Promise.all([
        import("docx-preview"),
        import("html2canvas-pro"),
        import("jspdf"),
      ]);

      await renderAsync(file, host, undefined, {
        className: "docx",
        inWrapper: true,
        breakPages: true,
        ignoreWidth: false,
        ignoreHeight: false,
        renderHeaders: true,
        renderFooters: true,
        renderFootnotes: true,
        renderEndnotes: true,
        useBase64URL: true,
      });

      await document.fonts.ready.catch(() => undefined);
      await Promise.all(
        Array.from(host.querySelectorAll("img")).map((image) =>
          image.complete
            ? Promise.resolve()
            : new Promise<void>((resolve) => {
                image.addEventListener("load", () => resolve(), { once: true });
                image.addEventListener("error", () => resolve(), { once: true });
                window.setTimeout(resolve, 4000);
              }),
        ),
      );
      await new Promise((resolve) => window.setTimeout(resolve, 80));

      const pages = Array.from(host.querySelectorAll<HTMLElement>("section.docx")).filter(
        (page) => page.getBoundingClientRect().width > 0,
      );

      if (pages.length === 0) {
        throw new Error("This document has no visible pages to convert.");
      }
      if (pages.length > MAX_PAGES) {
        throw new Error(`This document has ${pages.length} pages. The limit is ${MAX_PAGES}.`);
      }

      let pdf: InstanceType<typeof jsPDF> | null = null;

      for (let index = 0; index < pages.length; index += 1) {
        setProgress(`Rendering page ${index + 1} of ${pages.length}…`);
        const page = pages[index];
        page.style.boxShadow = "none";
        page.style.backgroundColor = "#ffffff";

        const rect = page.getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1) continue;

        const canvas = await html2canvas(page, {
          scale: quality,
          backgroundColor: "#ffffff",
          useCORS: true,
          logging: false,
        });

        const widthPt = rect.width * 0.75;
        const heightPt = rect.height * 0.75;
        const orientation = widthPt > heightPt ? "landscape" : "portrait";

        if (!pdf) {
          pdf = new jsPDF({
            unit: "pt",
            format: [widthPt, heightPt],
            orientation,
            compress: true,
          });
        } else {
          pdf.addPage([widthPt, heightPt], orientation);
        }

        pdf.addImage(
          canvas.toDataURL("image/jpeg", 0.92),
          "JPEG",
          0,
          0,
          widthPt,
          heightPt,
          undefined,
          "FAST",
        );
      }

      if (!pdf) throw new Error("The document produced no renderable pages.");

      const name = sanitizeFilename(filename, "pdf", "bench-document");
      pdf.setProperties({ title: name.replace(/\.pdf$/i, ""), creator: "Bench" });
      const blob = pdf.output("blob");
      const url = URL.createObjectURL(blob);

      setGeneratedPdf({ name, size: blob.size, pages: pages.length, url });
      triggerDownload(url, name);
      setProgress("");
    } catch (cause) {
      const message =
        cause instanceof Error && cause.message
          ? cause.message
          : "The document could not be converted. Try saving it again from Word.";
      setError(message);
      setProgress("");
    } finally {
      host.remove();
      setIsConverting(false);
    }
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px] xl:gap-10">
      <div className="min-w-0">
        {!file ? (
          <FileDrop
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            title="Drop a Word document here"
            activeTitle="Drop the .docx right here"
            prompt={
              <>
                or choose a <span className="font-medium text-accent">.docx file</span> from your
                device. Word 2007 and newer.
              </>
            }
            note="One .docx at a time · up to 50 pages · nothing leaves your browser"
            icon={<FileText className="size-5" strokeWidth={1.7} />}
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
                  Word document · {formatBytes(file.size)}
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
                { icon: FileText, title: "Layout rendered", body: "Margins, tables, and images are kept." },
                { icon: Sparkles, title: "Page by page", body: "Each Word page becomes one PDF page." },
                { icon: ShieldCheck, title: "Local only", body: "The file never leaves the tab." },
              ].map((item) => (
                <div key={item.title} className="rounded-xl border border-line bg-paper/55 p-3.5">
                  <item.icon className="size-3.5 text-accent" strokeWidth={1.7} />
                  <p className="mt-2 text-[11.5px] font-medium">{item.title}</p>
                  <p className="mt-1 text-[10.5px] leading-relaxed text-muted">{item.body}</p>
                </div>
              ))}
            </div>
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
              { number: "01", title: "Add a .docx", body: "Drop in the Word file you need to share." },
              { number: "02", title: "Keep the layout", body: "Choose a quality; pages are rendered as they look." },
              { number: "03", title: "Export one PDF", body: "Download instantly. The Word file stays untouched." },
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
            PDF pages are rendered as high-resolution images, so the layout stays put even where
            fonts or Word features aren&apos;t available. The text in the PDF won&apos;t be
            selectable. Complex documents with unusual fonts may shift slightly.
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
              <h2 className="mt-1.5 text-[16px] font-medium tracking-[-0.025em]">PDF setup</h2>
            </div>
            <span className="grid size-9 place-items-center rounded-xl border border-line bg-surface text-accent">
              <FileDown className="size-4" />
            </span>
          </div>

          <div className="space-y-5 p-5">
            <div>
              <label htmlFor="docx-pdf-filename" className="text-[11.5px] font-medium text-ink">
                File name
              </label>
              <div className="relative mt-2">
                <input
                  id="docx-pdf-filename"
                  type="text"
                  value={filename}
                  onChange={(event) => setFilename(event.target.value)}
                  disabled={isConverting}
                  maxLength={80}
                  placeholder="bench-document"
                  className="h-10 w-full rounded-xl border border-line bg-paper/50 px-3 pr-12 text-[12px] text-ink outline-none transition-colors placeholder:text-muted focus:border-line-strong focus:bg-surface disabled:opacity-60"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                  .pdf
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11.5px] font-medium text-ink">Render quality</p>
                <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">
                  Sharper · larger
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {QUALITY_OPTIONS.map((option) => {
                  const active = quality === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setQuality(option.value)}
                      disabled={isConverting}
                      aria-pressed={active}
                      className={cn(
                        "rounded-xl border px-1 py-2.5 text-center transition-colors disabled:opacity-60",
                        active
                          ? "border-ink bg-ink text-paper"
                          : "border-line bg-paper/40 text-ink-soft hover:border-line-strong hover:bg-paper",
                      )}
                    >
                      <span className="block text-[11.5px] font-medium">{option.label}</span>
                      <span
                        className={cn(
                          "mt-0.5 block font-mono text-[7.5px] uppercase tracking-[0.06em]",
                          active ? "text-paper/50" : "text-muted",
                        )}
                      >
                        {option.detail}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-line bg-paper/60 p-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-medium">
                  {file ? "Ready to render" : "No document yet"}
                </span>
                <span className="rounded-full bg-surface px-2 py-1 font-mono text-[8px] uppercase tracking-[0.1em] text-muted ring-1 ring-line">
                  DOCX → PDF
                </span>
              </div>
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
                {file
                  ? "A4, Letter, and custom page sizes are preserved from the document."
                  : "Add a Word document to get started."}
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
                    Building PDF…
                  </>
                ) : (
                  <>
                    <FileDown className="size-4" />
                    Convert to PDF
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
                title="PDF ready"
                name={`${generated.name} · ${generated.pages} ${
                  generated.pages === 1 ? "page" : "pages"
                }`}
                size={generated.size}
                href={generated.url}
                onDismiss={() => setGeneratedPdf(null)}
              />
            ) : null}
          </div>

          <div className="flex items-start gap-2.5 border-t border-line bg-paper/45 px-5 py-3.5">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-forest" />
            <p className="text-[9.5px] leading-relaxed text-muted">
              The Word file is read by your browser&apos;s own engine. No server, no retention, no
              account.
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between px-1 text-[9.5px] text-muted">
          <span className="flex items-center gap-1.5">
            <FileText className="size-3.5" />
            .docx in · .pdf out
          </span>
          <span className="flex items-center gap-1.5">
            <Check className="size-3.5" />
            Layout kept
          </span>
        </div>
      </aside>
    </div>
  );
}
