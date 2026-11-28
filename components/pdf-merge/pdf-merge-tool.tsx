"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Files,
  GripVertical,
  Info,
  Loader2,
  Lock,
  Merge,
  Plus,
  RotateCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { DownloadCard } from "@/components/tools/download-card";
import { FileDrop } from "@/components/tools/file-drop";
import { fileStem, sanitizeFilename, triggerDownload } from "@/lib/download";
import { loadPdf, renderPageToCanvas } from "@/lib/pdf";
import { cn, formatBytes } from "@/lib/utils";

type PageRotation = 0 | 90 | 180 | 270;

type PageItem = {
  id: string;
  sourceId: string;
  sourceName: string;
  pageIndex: number;
  rotation: PageRotation;
  thumb: string;
};

type SourceItem = {
  id: string;
  name: string;
  size: number;
  pageCount: number;
  file: File;
};

type GeneratedPdf = {
  name: string;
  size: number;
  count: number;
  url: string;
};

const MAX_FILES = 20;
const MAX_PAGES = 200;
const MAX_TOTAL_SIZE = 100 * 1024 * 1024;

function makeId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function isPdf(file: File) {
  return file.name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf";
}

function describePdfError(cause: unknown) {
  const message = cause instanceof Error ? cause.message : "";
  if (/password|encrypt/i.test(message)) {
    return "One of these PDFs is password-protected. Unlock it first, then try again.";
  }
  if (/invalid|header|structure/i.test(message)) {
    return "One of these files isn't a readable PDF. It may be damaged.";
  }
  return "One of these PDFs could not be opened. Try another file.";
}

export function PdfMergeTool() {
  const [pages, setPages] = useState<PageItem[]>([]);
  const [sources, setSources] = useState<SourceItem[]>([]);
  const [filename, setFilename] = useState("bench-merged");
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [generated, setGenerated] = useState<GeneratedPdf | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const addInputRef = useRef<HTMLInputElement>(null);
  const generatedRef = useRef<GeneratedPdf | null>(null);

  function revokeGenerated(value: GeneratedPdf | null) {
    if (value) URL.revokeObjectURL(value.url);
  }

  useEffect(() => {
    return () => revokeGenerated(generatedRef.current);
  }, []);

  function setGeneratedPdf(next: GeneratedPdf | null) {
    if (generatedRef.current !== next) revokeGenerated(generatedRef.current);
    generatedRef.current = next;
    setGenerated(next);
  }

  function invalidateOutput() {
    setGeneratedPdf(null);
  }

  async function addPdfs(selected: File[]) {
    if (isLoading || isExporting || selected.length === 0) return;

    const valid = selected.filter(isPdf);
    if (valid.length === 0) {
      setError("Those files aren't PDFs. Choose one or more .pdf files.");
      return;
    }

    if (sources.length + valid.length > MAX_FILES) {
      setError(
        `You can add ${Math.max(0, MAX_FILES - sources.length)} more ${
          MAX_FILES - sources.length === 1 ? "PDF" : "PDFs"
        }. This tool takes up to ${MAX_FILES}.`,
      );
      return;
    }

    const currentSize = sources.reduce((total, source) => total + source.size, 0);
    const incomingSize = valid.reduce((total, file) => total + file.size, 0);
    if (currentSize + incomingSize > MAX_TOTAL_SIZE) {
      setError("These PDFs would push the document past 100 MB. Choose smaller files.");
      return;
    }

    setIsLoading(true);
    setError(null);
    setProgress("Reading PDFs…");
    invalidateOutput();

    const nextPages = [...pages];
    const nextSources = [...sources];
    const failures: string[] = [];
    let skippedForSize = 0;

    try {
      for (let index = 0; index < valid.length; index += 1) {
        const file = valid[index];
        setProgress(`Reading ${file.name} (${index + 1} of ${valid.length})…`);

        let pdf: Awaited<ReturnType<typeof loadPdf>> | null = null;
        try {
          pdf = await loadPdf(file);

          if (nextPages.length + pdf.numPages > MAX_PAGES) {
            await pdf.cleanup();
            pdf = null;
            skippedForSize += 1;
            failures.push(`${file.name} would pass the ${MAX_PAGES}-page limit.`);
            continue;
          }

          const sourceId = makeId();
          const thumbPages: PageItem[] = [];

          for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
            setProgress(
              `Rendering ${file.name} · page ${pageNumber} of ${pdf.numPages}`,
            );
            const page = await pdf.getPage(pageNumber);
            const base = page.getViewport({ scale: 1 });
            const scale = Math.min(0.34, 170 / base.width, 230 / base.height);
            const { canvas, viewport } = renderPageToCanvas(page, scale);
            const context = canvas.getContext("2d");
            if (!context) throw new Error("Your browser could not create a preview canvas.");

            context.fillStyle = "#ffffff";
            context.fillRect(0, 0, canvas.width, canvas.height);
            await page.render({ canvasContext: context, viewport, canvas }).promise;

            thumbPages.push({
              id: makeId(),
              sourceId,
              sourceName: file.name,
              pageIndex: pageNumber - 1,
              rotation: 0,
              thumb: canvas.toDataURL("image/jpeg", 0.72),
            });
            page.cleanup();
          }

          nextPages.push(...thumbPages);
          nextSources.push({
            id: sourceId,
            name: file.name,
            size: file.size,
            pageCount: pdf.numPages,
            file,
          });
          await pdf.cleanup();
          pdf = null;
        } catch (cause) {
          if (pdf) await pdf.cleanup().catch(() => undefined);
          failures.push(`${file.name}: ${describePdfError(cause)}`);
        }
      }

      setPages(nextPages);
      setSources(nextSources);

      if (nextPages.length === 0) {
        setError(failures[0] ?? "No pages could be read from these PDFs.");
      } else if (skippedForSize > 0) {
        setError(
          `Some files were skipped to stay under ${MAX_PAGES} pages. You now have ${nextPages.length}.`,
        );
      } else if (failures.length > 0) {
        setError(
          `${failures.length} ${failures.length === 1 ? "file was" : "files were"} skipped. ${
            failures[0]
          }`,
        );
      }
      setProgress("");
    } finally {
      setIsLoading(false);
    }
  }

  function removeSource(sourceId: string) {
    if (isLoading || isExporting) return;
    const nextPages = pages.filter((page) => page.sourceId !== sourceId);
    setPages(nextPages);
    setSources((current) => current.filter((source) => source.id !== sourceId));
    setError(null);
    invalidateOutput();
  }

  function clearAll() {
    if (isLoading || isExporting) return;
    setPages([]);
    setSources([]);
    setError(null);
    setProgress("");
    invalidateOutput();
  }

  function movePage(id: string, direction: -1 | 1) {
    if (isExporting) return;
    const from = pages.findIndex((page) => page.id === id);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= pages.length) return;
    const next = [...pages];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setPages(next);
    invalidateOutput();
  }

  function removePage(id: string) {
    if (isExporting) return;
    const target = pages.find((page) => page.id === id);
    if (!target) return;

    const nextPages = pages.filter((page) => page.id !== id);
    setPages(nextPages);
    setSources((current) =>
      current.filter(
        (source) =>
          source.id !== target.sourceId ||
          nextPages.some((page) => page.sourceId === source.id),
      ),
    );
    invalidateOutput();
  }

  function rotatePage(id: string) {
    if (isExporting) return;
    setPages((current) =>
      current.map((page) =>
        page.id === id
          ? { ...page, rotation: ((page.rotation + 90) % 360) as PageRotation }
          : page,
      ),
    );
    invalidateOutput();
  }

  function dropBefore(targetId: string) {
    if (!dragId || dragId === targetId || isExporting) {
      setDragId(null);
      setOverId(null);
      return;
    }
    const from = pages.findIndex((page) => page.id === dragId);
    const target = pages.findIndex((page) => page.id === targetId);
    if (from < 0 || target < 0) {
      setDragId(null);
      setOverId(null);
      return;
    }

    const next = [...pages];
    const [moved] = next.splice(from, 1);
    const insertAt = from < target ? target - 1 : target;
    next.splice(insertAt, 0, moved);
    setPages(next);
    setDragId(null);
    setOverId(null);
    invalidateOutput();
  }

  function moveDragToEnd() {
    if (!dragId || isExporting) return;
    const from = pages.findIndex((page) => page.id === dragId);
    if (from < 0) return;
    const next = [...pages];
    const [moved] = next.splice(from, 1);
    next.push(moved);
    setPages(next);
    setDragId(null);
    setOverId(null);
    invalidateOutput();
  }

  async function exportPdf() {
    if (pages.length === 0 || isExporting || isLoading) return;

    setIsExporting(true);
    setError(null);
    setProgress("Copying pages into a new PDF…");
    invalidateOutput();

    try {
      const { PDFDocument, degrees } = await import("pdf-lib");
      const output = await PDFDocument.create();
      const sourceDocs = new Map<string, Awaited<ReturnType<typeof PDFDocument.load>>>();

      for (const page of pages) {
        let sourceDoc = sourceDocs.get(page.sourceId);
        if (!sourceDoc) {
          const source = sources.find((item) => item.id === page.sourceId);
          if (!source) throw new Error("A source PDF is missing from this document.");
          setProgress(`Opening ${source.name}…`);
          sourceDoc = await PDFDocument.load(await source.file.arrayBuffer());
          sourceDocs.set(page.sourceId, sourceDoc);
        }

        const [copied] = await output.copyPages(sourceDoc, [page.pageIndex]);
        const baseRotation = copied.getRotation().angle;
        copied.setRotation(degrees((baseRotation + page.rotation) % 360));
        output.addPage(copied);
      }

      setProgress("Writing the merged PDF…");
      output.setTitle(fileStem(filename) || "bench-merged");
      output.setAuthor("Bench");
      output.setCreator("Bench");
      output.setProducer("Bench");

      const bytes = await output.save();
      const blob = new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
      const name = sanitizeFilename(filename, "pdf", "bench-merged");
      const url = URL.createObjectURL(blob);

      setGeneratedPdf({ name, size: blob.size, count: pages.length, url });
      triggerDownload(url, name);
      setProgress("");
    } catch (cause) {
      const message = describePdfError(cause);
      setError(
        /password|encrypt/i.test(cause instanceof Error ? cause.message : "")
          ? "One of these PDFs is password-protected. Unlock it first, then merge."
          : message,
      );
      setProgress("");
    } finally {
      setIsExporting(false);
    }
  }

  const busy = isLoading || isExporting;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px] xl:gap-10">
      <div className="min-w-0">
        {pages.length === 0 ? (
          <FileDrop
            accept=".pdf,application/pdf"
            multiple
            title="Drop your PDFs here"
            activeTitle="Drop the PDFs right here"
            prompt={
              <>
                or choose <span className="font-medium text-accent">.pdf files</span> from your
                device. Combine them into one document, in your order.
              </>
            }
            note={`Up to ${MAX_FILES} PDFs · ${MAX_PAGES} pages · nothing leaves your browser`}
            icon={<Files className="size-5" strokeWidth={1.7} />}
            busy={busy}
            onFiles={(files) => void addPdfs(files)}
          />
        ) : (
          <div className="overflow-hidden rounded-[1.5rem] border border-line bg-surface shadow-paper">
            <div className="p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="eyebrow text-muted">Document order</p>
                  <h2 className="mt-1.5 text-[22px] font-medium tracking-[-0.03em]">
                    {pages.length} {pages.length === 1 ? "page" : "pages"}
                    <span className="ml-2 font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
                      from {sources.length} {sources.length === 1 ? "file" : "files"}
                    </span>
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => addInputRef.current?.click()}
                    disabled={busy}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-paper/55 px-3 text-[11px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-paper disabled:opacity-50"
                  >
                    <Plus className="size-3.5" />
                    Add PDFs
                  </button>
                  <button
                    type="button"
                    onClick={clearAll}
                    disabled={busy}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium text-muted transition-colors hover:bg-accent-soft/60 hover:text-accent-dark disabled:opacity-50"
                  >
                    <Trash2 className="size-3.5" />
                    Clear
                  </button>
                  <input
                    ref={addInputRef}
                    type="file"
                    accept=".pdf,application/pdf"
                    multiple
                    className="sr-only"
                    onChange={(event) => {
                      void addPdfs(Array.from(event.target.files ?? []));
                      event.target.value = "";
                    }}
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {sources.map((source) => (
                  <span
                    key={source.id}
                    className="inline-flex max-w-full items-center gap-2 rounded-full border border-line bg-paper/55 py-1.5 pl-3 pr-1.5 text-[10.5px] text-ink-soft"
                  >
                    <FileText className="size-3 shrink-0 text-accent" />
                    <span className="max-w-[180px] truncate">{source.name}</span>
                    <span className="font-mono text-[8px] uppercase tracking-[0.08em] text-muted">
                      {source.pageCount}p
                    </span>
                    <button
                      type="button"
                      onClick={() => removeSource(source.id)}
                      disabled={busy}
                      aria-label={`Remove ${source.name}`}
                      className="grid size-5 place-items-center rounded-full text-muted transition-colors hover:bg-accent-soft hover:text-accent-dark disabled:opacity-40"
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div className="border-t border-line bg-paper/30 px-4 py-4 sm:px-5">
              <div className="mb-3 flex items-center justify-between gap-3 px-1">
                <p className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-muted">
                  Page order
                </p>
                <p className="flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.08em] text-muted">
                  <GripVertical className="size-3" />
                  Drag to reorder
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
                {pages.map((page, index) => {
                  const turned = page.rotation === 90 || page.rotation === 270;
                  return (
                    <div
                      key={page.id}
                      data-page-id={page.id}
                      data-source={page.sourceName}
                      data-source-page={page.pageIndex + 1}
                      draggable={!busy}
                      onDragStart={(event) => {
                        setDragId(page.id);
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData("text/plain", page.id);
                      }}
                      onDragEnd={() => {
                        setDragId(null);
                        setOverId(null);
                      }}
                      onDragOver={(event) => {
                        if (!dragId) return;
                        event.preventDefault();
                        event.dataTransfer.dropEffect = "move";
                        setOverId(page.id);
                      }}
                      onDragLeave={() => {
                        if (overId === page.id) setOverId(null);
                      }}
                      onDrop={(event) => {
                        event.preventDefault();
                        dropBefore(page.id);
                      }}
                      className={cn(
                        "group min-w-0 rounded-xl border bg-surface p-1.5 transition-all",
                        dragId === page.id ? "opacity-45" : "opacity-100",
                        overId === page.id
                          ? "border-accent ring-2 ring-accent/25"
                          : "border-line",
                      )}
                    >
                      <div className="relative aspect-[3/4] overflow-hidden rounded-lg border border-line bg-white">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={page.thumb}
                          alt={`${page.sourceName}, page ${page.pageIndex + 1}`}
                          className="size-full object-contain transition-transform duration-200"
                          style={{
                            transform: `rotate(${page.rotation}deg) scale(${turned ? 0.72 : 1})`,
                          }}
                          draggable={false}
                        />
                        <span className="absolute left-1.5 top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-ink/85 px-1 font-mono text-[8px] text-paper backdrop-blur-sm">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-surface/90 text-muted shadow-sm">
                          <GripVertical className="size-3" />
                        </span>
                        {page.rotation !== 0 ? (
                          <span className="absolute bottom-1.5 right-1.5 rounded-full bg-lime px-1.5 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.06em] text-forest">
                            {page.rotation}°
                          </span>
                        ) : null}
                      </div>

                      <div className="px-0.5 pb-0.5 pt-1.5">
                        <p className="truncate text-[10px] font-medium text-ink-soft" title={page.sourceName}>
                          {page.sourceName}
                        </p>
                        <div className="mt-1.5 flex items-center justify-between gap-0.5">
                          <button
                            type="button"
                            onClick={() => movePage(page.id, -1)}
                            disabled={busy || index === 0}
                            aria-label={`Move page ${index + 1} earlier`}
                            className="grid size-6 place-items-center rounded-md text-muted transition-colors hover:bg-paper hover:text-ink disabled:opacity-25"
                          >
                            <ChevronLeft className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => movePage(page.id, 1)}
                            disabled={busy || index === pages.length - 1}
                            aria-label={`Move page ${index + 1} later`}
                            className="grid size-6 place-items-center rounded-md text-muted transition-colors hover:bg-paper hover:text-ink disabled:opacity-25"
                          >
                            <ChevronRight className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => rotatePage(page.id)}
                            disabled={busy}
                            aria-label={`Rotate page ${index + 1} 90 degrees`}
                            className="grid size-6 place-items-center rounded-md text-muted transition-colors hover:bg-paper hover:text-ink disabled:opacity-25"
                          >
                            <RotateCw className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removePage(page.id)}
                            disabled={busy}
                            aria-label={`Remove page ${index + 1}`}
                            className="grid size-6 place-items-center rounded-md text-muted transition-colors hover:bg-accent-soft hover:text-accent-dark disabled:opacity-25"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {dragId ? (
                  <button
                    type="button"
                    onDragOver={(event) => {
                      event.preventDefault();
                      event.dataTransfer.dropEffect = "move";
                      setOverId("__end");
                    }}
                    onDragLeave={() => {
                      if (overId === "__end") setOverId(null);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      moveDragToEnd();
                    }}
                    onClick={moveDragToEnd}
                    className={cn(
                      "grid min-h-[160px] place-items-center rounded-xl border border-dashed p-4 text-center transition-colors",
                      overId === "__end"
                        ? "border-accent bg-accent-soft/40 text-accent-dark"
                        : "border-line-strong bg-paper/40 text-muted",
                    )}
                  >
                    <span className="font-mono text-[8.5px] uppercase leading-relaxed tracking-[0.08em]">
                      Drop here
                      <br />
                      to place last
                    </span>
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        )}

        {error ? (
          <div
            className={cn(
              "mt-4 flex items-start gap-3 rounded-xl border px-4 py-3.5 text-[12.5px] leading-relaxed",
              pages.length > 0
                ? "border-line bg-paper/60 text-muted"
                : "border-accent/20 bg-accent-soft/55 text-accent-dark",
            )}
            role={pages.length > 0 ? "status" : "alert"}
          >
            <AlertCircle
              className={cn("mt-0.5 size-4 shrink-0", pages.length > 0 ? "text-muted" : "text-accent")}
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

        {busy ? (
          <div
            className="mt-4 flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-[11.5px] text-muted"
            role="status"
          >
            <Loader2 className="size-4 animate-spin text-accent" />
            {progress || "Working…"}
          </div>
        ) : null}

        {pages.length === 0 ? (
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              { number: "01", title: "Add your PDFs", body: "Choose up to 20 files at once." },
              { number: "02", title: "Set the order", body: "Drag pages or use the arrows." },
              { number: "03", title: "Merge one PDF", body: "Rotate, remove, then download." },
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
            Pages are copied from the original PDFs, so text and images stay sharp. Outlines,
            bookmarks, forms, and links are not carried into the merged file. Password-protected
            PDFs need to be unlocked first.
          </p>
        </div>
      </div>

      <aside className="lg:sticky lg:top-[92px]">
        <div className="overflow-hidden rounded-[1.6rem] border border-line bg-surface shadow-paper">
          <div className="flex items-center justify-between border-b border-line bg-paper/55 px-5 py-4">
            <div>
              <p className="eyebrow text-muted">Output</p>
              <h2 className="mt-1.5 text-[16px] font-medium tracking-[-0.025em]">Merge setup</h2>
            </div>
            <span className="grid size-9 place-items-center rounded-xl border border-line bg-surface text-accent">
              <Merge className="size-4" />
            </span>
          </div>

          <div className="space-y-5 p-5">
            <div>
              <label htmlFor="pdf-merge-filename" className="text-[11.5px] font-medium text-ink">
                File name
              </label>
              <div className="relative mt-2">
                <input
                  id="pdf-merge-filename"
                  type="text"
                  value={filename}
                  onChange={(event) => {
                    setFilename(event.target.value);
                    invalidateOutput();
                  }}
                  disabled={busy}
                  maxLength={64}
                  placeholder="bench-merged"
                  className="h-10 w-full rounded-xl border border-line bg-paper/50 px-3 pr-14 text-[12px] text-ink outline-none transition-colors placeholder:text-muted focus:border-line-strong focus:bg-surface disabled:opacity-60"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                  .pdf
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-line bg-paper/60 p-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-medium">
                  {pages.length === 0 ? "No pages yet" : "Ready to merge"}
                </span>
                <span className="rounded-full bg-surface px-2 py-1 font-mono text-[8px] uppercase tracking-[0.1em] text-muted ring-1 ring-line">
                  PDF → PDF
                </span>
              </div>
              <div className="mt-2.5 flex items-baseline justify-between gap-3">
                <p className="text-[10.5px] leading-relaxed text-muted">
                  {pages.length === 0
                    ? "Add two or more PDFs to combine."
                    : `${pages.length} ${pages.length === 1 ? "page" : "pages"} selected from ${
                        sources.length
                      } ${sources.length === 1 ? "file" : "files"}.`}
                </p>
                <span className="shrink-0 font-mono text-[16px] tracking-[-0.04em] text-ink">
                  {String(pages.length).padStart(2, "0")}
                </span>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => void exportPdf()}
                disabled={pages.length === 0 || busy}
                className="group flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3.5 text-[13px] font-semibold text-white shadow-sm transition-all hover:bg-accent-dark hover:shadow-md disabled:cursor-not-allowed disabled:bg-line disabled:text-muted disabled:shadow-none"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Merging pages…
                  </>
                ) : (
                  <>
                    <Merge className="size-4" />
                    Merge {pages.length || ""} {pages.length === 1 ? "page" : "pages"}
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
                title="Merged PDF ready"
                name={`${generated.name} · ${generated.count} ${
                  generated.count === 1 ? "page" : "pages"
                }`}
                size={generated.size}
                href={generated.url}
                onDismiss={() => setGeneratedPdf(null)}
                buttonLabel="Download again"
              />
            ) : null}
          </div>

          <div className="flex items-start gap-2.5 border-t border-line bg-paper/45 px-5 py-3.5">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-forest" />
            <p className="text-[9.5px] leading-relaxed text-muted">
              Pages stay on your device. No server, no retention, no account.
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between px-1 text-[9.5px] text-muted">
          <span className="flex items-center gap-1.5">
            <Sparkles className="size-3.5" />
            Up to {MAX_PAGES} pages
          </span>
          <span className="flex items-center gap-1.5">
            <Check className="size-3.5" />
            Quality preserved
          </span>
        </div>
      </aside>
    </div>
  );
}
