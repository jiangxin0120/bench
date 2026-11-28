"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Archive,
  Check,
  FileImage,
  Images,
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
import { canvasToBlob, loadPdf, renderPageToCanvas } from "@/lib/pdf";
import { cn, formatBytes } from "@/lib/utils";

type ImageFormat = "png" | "jpeg";
type Preview = { page: number; name: string; url: string; width: number; height: number };

type GeneratedImages = {
  name: string;
  size: number;
  count: number;
  format: ImageFormat;
  previews: Preview[];
  zipUrl: string;
};

const MAX_PAGES = 100;
const MAX_FILE_SIZE = 100 * 1024 * 1024;
const MAX_SIDE = 8000;
const MAX_AREA = 40_000_000;

const FORMAT_OPTIONS = [
  { value: "png", label: "PNG", detail: "Lossless" },
  { value: "jpeg", label: "JPG", detail: "Smaller" },
] as const;

const DPI_OPTIONS = [72, 150, 300] as const;

function parsePageRange(value: string, total: number) {
  const trimmed = value.trim();
  if (!trimmed) return Array.from({ length: total }, (_, index) => index + 1);

  const pages = new Set<number>();

  for (const part of trimmed.split(/[\s,]+/).filter(Boolean)) {
    const match = /^(\d+)(?:-(\d+))?$/.exec(part);
    if (!match) {
      throw new Error(`“${part}” isn't a page or range. Try 1-3,5.`);
    }
    const start = Number(match[1]);
    const end = Number(match[2] ?? match[1]);
    if (start < 1 || end < 1 || start > total || end > total) {
      throw new Error(`That range is outside this PDF. It has ${total} pages.`);
    }
    if (start > end) {
      throw new Error(`“${part}” is backwards. Use a smaller number first.`);
    }
    for (let page = start; page <= end; page += 1) pages.add(page);
  }

  return [...pages].sort((a, b) => a - b);
}

export function PdfToImagesTool() {
  const [file, setFile] = useState<File | null>(null);
  const [filename, setFilename] = useState("bench-pages");
  const [format, setFormat] = useState<ImageFormat>("png");
  const [dpi, setDpi] = useState<number>(150);
  const [range, setRange] = useState("");
  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [generated, setGenerated] = useState<GeneratedImages | null>(null);

  const generatedRef = useRef<GeneratedImages | null>(null);

  function revokeGenerated(value: GeneratedImages | null) {
    if (value) {
      URL.revokeObjectURL(value.zipUrl);
      value.previews.forEach((preview) => URL.revokeObjectURL(preview.url));
    }
  }

  useEffect(() => {
    return () => revokeGenerated(generatedRef.current);
  }, []);

  function setGeneratedImages(next: GeneratedImages | null) {
    if (generatedRef.current !== next) revokeGenerated(generatedRef.current);
    generatedRef.current = next;
    setGenerated(next);
  }

  function chooseFile(files: File[]) {
    if (isConverting) return;
    const next = files[0];
    if (!next) return;

    if (!next.name.toLowerCase().endsWith(".pdf") && next.type !== "application/pdf") {
      setError("That file isn't a PDF. Choose a PDF to export pages from.");
      return;
    }
    if (next.size > MAX_FILE_SIZE) {
      setError("This file is over 100 MB. Try a smaller PDF.");
      return;
    }

    setGeneratedImages(null);
    setError(null);
    setProgress("");
    setRange("");
    setFile(next);
    setFilename(fileStem(next.name));
  }

  function clearFile() {
    if (isConverting) return;
    setFile(null);
    setError(null);
    setProgress("");
    setRange("");
    setGeneratedImages(null);
  }

  async function convert() {
    if (!file || isConverting) return;

    setIsConverting(true);
    setError(null);
    setProgress("Opening the PDF…");
    const previews: Preview[] = [];

    try {
      const { default: JSZip } = await import("jszip");
      const pdf = await loadPdf(file);

      if (pdf.numPages > MAX_PAGES) {
        await pdf.cleanup();
        throw new Error(`This PDF has ${pdf.numPages} pages. Export ${MAX_PAGES} or fewer at a time.`);
      }

      const pages = parsePageRange(range, pdf.numPages);
      const extension = format === "png" ? "png" : "jpg";
      const mime = format === "png" ? "image/png" : "image/jpeg";
      const zip = new JSZip();
      let renderScaleNote = "";

      for (let index = 0; index < pages.length; index += 1) {
        const pageNumber = pages[index];
        setProgress(`Rendering page ${pageNumber} (${index + 1} of ${pages.length})…`);

        const page = await pdf.getPage(pageNumber);
        const base = page.getViewport({ scale: 1 });
        const requestedScale = dpi / 72;
        const fitScale = Math.min(
          requestedScale,
          MAX_SIDE / Math.max(base.width, base.height),
          Math.sqrt(MAX_AREA / (base.width * base.height)),
        );
        const scale = Math.max(0.25, fitScale);
        if (fitScale < requestedScale) {
          renderScaleNote = "Some pages were capped at the browser's safe canvas size.";
        }

        const { canvas, viewport } = renderPageToCanvas(page, scale);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Your browser could not create a canvas for this page.");

        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({ canvasContext: context, viewport, canvas }).promise;

        const blob = await canvasToBlob(canvas, mime, format === "jpeg" ? 0.9 : undefined);
        const pageName = `${sanitizeFilename(filename, extension, "bench-pages").replace(
          new RegExp(`\\.${extension}$`, "i"),
          "",
        )}-page-${String(pageNumber).padStart(2, "0")}.${extension}`;

        zip.file(pageName, blob);

        if (previews.length < 9) {
          previews.push({
            page: pageNumber,
            name: pageName,
            url: URL.createObjectURL(blob),
            width: canvas.width,
            height: canvas.height,
          });
        }

        page.cleanup();
      }

      await pdf.cleanup();
      setProgress("Packing the archive…");

      const zipBlob = await zip.generateAsync({ type: "blob", compression: "STORE" });
      const zipName = sanitizeFilename(`${filename}-${extension}`, "zip", "bench-pages");
      const zipUrl = URL.createObjectURL(zipBlob);

      setGeneratedImages({
        name: zipName,
        size: zipBlob.size,
        count: pages.length,
        format,
        previews,
        zipUrl,
      });
      triggerDownload(zipUrl, zipName);
      setProgress("");
      if (renderScaleNote) setError(renderScaleNote);
    } catch (cause) {
      previews.forEach((preview) => URL.revokeObjectURL(preview.url));
      const message =
        cause instanceof Error && cause.message
          ? cause.message
          : "The PDF pages could not be exported. Try another file.";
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
                device. Every page can become an image.
              </>
            }
            note="One PDF at a time · up to 100 pages per export · nothing leaves your browser"
            icon={<FileImage className="size-5" strokeWidth={1.7} />}
            busy={isConverting}
            onFiles={chooseFile}
          />
        ) : (
          <div className="rounded-[1.5rem] border border-line bg-surface p-5 shadow-paper sm:p-6">
            <div className="flex items-start gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-line bg-accent-soft text-accent">
                <FileImage className="size-5" />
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
                { icon: Images, title: "One image per page", body: "Every page becomes its own file." },
                { icon: Archive, title: "ZIP, ready to go", body: "All pages arrive in one download." },
                { icon: ShieldCheck, title: "Local only", body: "Pages render in your browser." },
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
            className={cn(
              "mt-4 flex items-start gap-3 rounded-xl border px-4 py-3.5 text-[12.5px] leading-relaxed",
              generated
                ? "border-line bg-paper/60 text-muted"
                : "border-accent/20 bg-accent-soft/55 text-accent-dark",
            )}
            role={generated ? "status" : "alert"}
          >
            <AlertCircle
              className={cn("mt-0.5 size-4 shrink-0", generated ? "text-muted" : "text-accent")}
            />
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

        {generated ? (
          <div className="mt-5">
            <div className="mb-3 flex items-center justify-between gap-4">
              <p className="eyebrow text-muted">Preview</p>
              <span className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-muted">
                {generated.count} {generated.count === 1 ? "page" : "pages"} ·{" "}
                {generated.format === "png" ? "PNG" : "JPG"}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {generated.previews.map((preview) => (
                <a
                  key={preview.page}
                  href={preview.url}
                  download={preview.name}
                  className="group overflow-hidden rounded-xl border border-line bg-paper/50 transition-colors hover:border-line-strong"
                  title={`Download page ${preview.page}`}
                >
                  <div className="aspect-[3/4] overflow-hidden bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={preview.url}
                      alt={`Page ${preview.page} preview`}
                      className="size-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-1 border-t border-line px-2 py-1.5">
                    <span className="font-mono text-[8px] uppercase tracking-[0.08em] text-muted">
                      Page {String(preview.page).padStart(2, "0")}
                    </span>
                    <span className="font-mono text-[7.5px] text-muted">
                      {preview.width}×{preview.height}
                    </span>
                  </div>
                </a>
              ))}
            </div>
            {generated.count > generated.previews.length ? (
              <p className="mt-2 text-[10px] text-muted">
                Showing the first {generated.previews.length} pages. The ZIP has all{" "}
                {generated.count}. Click a preview to download that page.
              </p>
            ) : null}
          </div>
        ) : null}

        {!file ? (
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              { number: "01", title: "Add a PDF", body: "Choose the document to pull apart." },
              { number: "02", title: "Pick pages", body: "Export everything or a range like 1-3,5." },
              { number: "03", title: "Download images", body: "Get a ZIP of crisp PNGs or JPGs." },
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
            Pages are rendered at 72, 150, or 300 DPI. PNG keeps crisp text and transparency; JPG is
            smaller. Very large pages are automatically capped to a safe canvas size. The ZIP is
            generated in your browser.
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
              <h2 className="mt-1.5 text-[16px] font-medium tracking-[-0.025em]">Image setup</h2>
            </div>
            <span className="grid size-9 place-items-center rounded-xl border border-line bg-surface text-accent">
              <Images className="size-4" />
            </span>
          </div>

          <div className="space-y-5 p-5">
            <div>
              <label htmlFor="pdf-images-filename" className="text-[11.5px] font-medium text-ink">
                File prefix
              </label>
              <div className="relative mt-2">
                <input
                  id="pdf-images-filename"
                  type="text"
                  value={filename}
                  onChange={(event) => setFilename(event.target.value)}
                  disabled={isConverting}
                  maxLength={64}
                  placeholder="bench-pages"
                  className="h-10 w-full rounded-xl border border-line bg-paper/50 px-3 pr-14 text-[12px] text-ink outline-none transition-colors placeholder:text-muted focus:border-line-strong focus:bg-surface disabled:opacity-60"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                  .{format === "png" ? "png" : "jpg"}
                </span>
              </div>
            </div>

            <div>
              <p className="text-[11.5px] font-medium text-ink">Format</p>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {FORMAT_OPTIONS.map((option) => {
                  const active = format === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setFormat(option.value)}
                      disabled={isConverting}
                      aria-pressed={active}
                      className={cn(
                        "rounded-xl border px-3 py-2.5 text-left transition-colors disabled:opacity-60",
                        active
                          ? "border-ink bg-ink text-paper"
                          : "border-line bg-paper/40 text-ink-soft hover:border-line-strong hover:bg-paper",
                      )}
                    >
                      <span className="block text-[11.5px] font-medium">{option.label}</span>
                      <span
                        className={cn(
                          "mt-0.5 block font-mono text-[7.5px] uppercase tracking-[0.08em]",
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

            <div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11.5px] font-medium text-ink">Resolution</p>
                <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">
                  DPI
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {DPI_OPTIONS.map((option) => {
                  const active = dpi === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setDpi(option)}
                      disabled={isConverting}
                      aria-pressed={active}
                      className={cn(
                        "rounded-xl border px-1 py-2.5 text-center text-[11.5px] font-medium transition-colors disabled:opacity-60",
                        active
                          ? "border-ink bg-ink text-paper"
                          : "border-line bg-paper/40 text-ink-soft hover:border-line-strong hover:bg-paper",
                      )}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="pdf-images-range" className="text-[11.5px] font-medium text-ink">
                  Page range
                </label>
                <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">
                  Optional
                </span>
              </div>
              <input
                id="pdf-images-range"
                type="text"
                value={range}
                onChange={(event) => setRange(event.target.value)}
                disabled={isConverting}
                placeholder="All pages — or 1-3,5"
                className="mt-2 h-10 w-full rounded-xl border border-line bg-paper/50 px-3 text-[12px] text-ink outline-none transition-colors placeholder:text-muted focus:border-line-strong focus:bg-surface disabled:opacity-60"
              />
            </div>

            <div className="rounded-xl border border-line bg-paper/60 p-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-medium">
                  {file ? "Ready to render" : "No PDF yet"}
                </span>
                <span className="rounded-full bg-surface px-2 py-1 font-mono text-[8px] uppercase tracking-[0.1em] text-muted ring-1 ring-line">
                  PDF → {format === "png" ? "PNG" : "JPG"}
                </span>
              </div>
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
                {file
                  ? "Every selected page becomes one image, packed into a ZIP."
                  : "Add a PDF to export its pages."}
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
                    Rendering pages…
                  </>
                ) : (
                  <>
                    <Archive className="size-4" />
                    Export {format === "png" ? "PNG" : "JPG"} pages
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
                title="Images ready"
                name={`${generated.name} · ${generated.count} ${
                  generated.count === 1 ? "page" : "pages"
                }`}
                size={generated.size}
                href={generated.zipUrl}
                onDismiss={() => setGeneratedImages(null)}
                buttonLabel="Download ZIP again"
              />
            ) : null}
          </div>

          <div className="flex items-start gap-2.5 border-t border-line bg-paper/45 px-5 py-3.5">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-forest" />
            <p className="text-[9.5px] leading-relaxed text-muted">
              Pages are rendered by your browser. No server, no retention, no account.
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between px-1 text-[9.5px] text-muted">
          <span className="flex items-center gap-1.5">
            <Sparkles className="size-3.5" />
            PNG · JPG
          </span>
          <span className="flex items-center gap-1.5">
            <Check className="size-3.5" />
            ZIP archive
          </span>
        </div>
      </aside>
    </div>
  );
}
