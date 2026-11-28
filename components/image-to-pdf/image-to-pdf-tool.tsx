"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Download,
  FileDown,
  FileImage,
  FileText,
  GripVertical,
  ImagePlus,
  Loader2,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { jsPDF } from "jspdf";
import { cn, formatBytes, sanitizePdfFilename } from "@/lib/utils";

type PageSize = "a4" | "letter" | "fit";
type Orientation = "auto" | "portrait" | "landscape";
type Margin = "none" | "small" | "normal" | "wide";

type ImageItem = {
  id: string;
  file: File;
  name: string;
  size: number;
  width: number;
  height: number;
  url: string;
};

type GeneratedPdf = {
  url: string;
  name: string;
  size: number;
  pages: number;
};

type PageMetrics = {
  pageWidth: number;
  pageHeight: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

const MAX_IMAGES = 100;
const MAX_EDGE = 3200;

const PAGE_SIZES: Array<{ value: PageSize; label: string; detail: string }> = [
  { value: "a4", label: "A4", detail: "210 × 297" },
  { value: "letter", label: "Letter", detail: "8.5 × 11" },
  { value: "fit", label: "Fit", detail: "To image" },
];

const ORIENTATIONS: Array<{ value: Orientation; label: string }> = [
  { value: "auto", label: "Auto" },
  { value: "portrait", label: "Portrait" },
  { value: "landscape", label: "Landscape" },
];

const MARGINS: Array<{ value: Margin; label: string; points: number }> = [
  { value: "none", label: "None", points: 0 },
  { value: "small", label: "Small", points: 18 },
  { value: "normal", label: "Normal", points: 36 },
  { value: "wide", label: "Wide", points: 54 },
];

const PAGE_LABELS: Record<PageSize, string> = {
  a4: "A4",
  letter: "Letter",
  fit: "Fit to image",
};

const MARGIN_LABELS: Record<Margin, string> = {
  none: "No margin",
  small: "Small margin",
  normal: "Normal margin",
  wide: "Wide margin",
};

const SUPPORTED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/bmp",
  "image/x-ms-bmp",
  "image/avif",
]);

function loadBrowserImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The image could not be decoded."));
    image.src = url;
  });
}

function getPageMetrics(
  item: Pick<ImageItem, "width" | "height">,
  pageSize: PageSize,
  orientation: Orientation,
  margin: Margin,
): PageMetrics {
  const marginPoints = MARGINS.find((entry) => entry.value === margin)?.points ?? 0;

  if (pageSize === "fit") {
    const maxSide = 842;
    const scale = maxSide / Math.max(item.width, item.height);
    const width = item.width * scale;
    const height = item.height * scale;

    return {
      pageWidth: width + marginPoints * 2,
      pageHeight: height + marginPoints * 2,
      x: marginPoints,
      y: marginPoints,
      width,
      height,
    };
  }

  const base =
    pageSize === "a4"
      ? { width: 595.28, height: 841.89 }
      : { width: 612, height: 792 };
  const useLandscape =
    orientation === "landscape" || (orientation === "auto" && item.width > item.height);
  const pageWidth = useLandscape ? base.height : base.width;
  const pageHeight = useLandscape ? base.width : base.height;
  const availableWidth = Math.max(1, pageWidth - marginPoints * 2);
  const availableHeight = Math.max(1, pageHeight - marginPoints * 2);
  const scale = Math.min(availableWidth / item.width, availableHeight / item.height);
  const width = item.width * scale;
  const height = item.height * scale;

  return {
    pageWidth,
    pageHeight,
    x: (pageWidth - width) / 2,
    y: (pageHeight - height) / 2,
    width,
    height,
  };
}

async function renderJpeg(item: ImageItem) {
  const image = await loadBrowserImage(item.url);
  const naturalWidth = image.naturalWidth || item.width;
  const naturalHeight = image.naturalHeight || item.height;
  const scale = Math.min(1, MAX_EDGE / Math.max(naturalWidth, naturalHeight));
  const width = Math.max(1, Math.round(naturalWidth * scale));
  const height = Math.max(1, Math.round(naturalHeight * scale));
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  if (!context) throw new Error("This browser could not prepare the image.");

  canvas.width = width;
  canvas.height = height;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, width, height);

  return canvas.toDataURL("image/jpeg", 0.92);
}

function nextFrame() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

export function ImageToPdfTool() {
  const [items, setItems] = useState<ImageItem[]>([]);
  const [pageSize, setPageSize] = useState<PageSize>("a4");
  const [orientation, setOrientation] = useState<Orientation>("auto");
  const [margin, setMargin] = useState<Margin>("normal");
  const [filename, setFilename] = useState("bench-export");
  const [isReading, setIsReading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generated, setGenerated] = useState<GeneratedPdf | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const generatedRef = useRef<GeneratedPdf | null>(null);

  const pageCount = items.length;
  const busy = isReading || isGenerating;

  function invalidateGenerated() {
    if (generatedRef.current) {
      URL.revokeObjectURL(generatedRef.current.url);
      generatedRef.current = null;
    }
    setGenerated(null);
  }

  function setGeneratedPdf(next: GeneratedPdf | null) {
    generatedRef.current = next;
    setGenerated(next);
  }

  function openPicker() {
    inputRef.current?.click();
  }

  async function addFiles(fileList: FileList | File[]) {
    const incoming = Array.from(fileList);
    if (incoming.length === 0 || busy) return;

    invalidateGenerated();
    setError(null);

    const room = Math.max(0, MAX_IMAGES - items.length);
    const selected = incoming.slice(0, room);
    const skippedForLimit = incoming.length - selected.length;
    const failures: string[] = [];
    const loaded: ImageItem[] = [];

    if (selected.length === 0) {
      setError(`You can add up to ${MAX_IMAGES} images at once.`);
      return;
    }

    setIsReading(true);

    for (const file of selected) {
      if (file.type && !SUPPORTED_TYPES.has(file.type)) {
        failures.push(file.name);
        continue;
      }

      const url = URL.createObjectURL(file);

      try {
        const image = await loadBrowserImage(url);
        if (!image.naturalWidth || !image.naturalHeight) {
          throw new Error("Image has no dimensions.");
        }

        loaded.push({
          id: crypto.randomUUID(),
          file,
          name: file.name,
          size: file.size,
          width: image.naturalWidth,
          height: image.naturalHeight,
          url,
        });
      } catch {
        URL.revokeObjectURL(url);
        failures.push(file.name);
      }
    }

    if (loaded.length > 0) {
      setItems((previous) => [...previous, ...loaded]);
    }

    const messages: string[] = [];

    if (failures.length > 0) {
      const names = failures.slice(0, 2).join(", ");
      const extra = failures.length > 2 ? ` and ${failures.length - 2} more` : "";
      messages.push(
        `${names}${extra} could not be read. Use JPG, PNG, WebP, GIF, BMP, or AVIF files.`,
      );
    }

    if (skippedForLimit > 0) {
      messages.push(`Only the first ${room} images were added (limit ${MAX_IMAGES}).`);
    }

    if (messages.length > 0) setError(messages.join(" "));
    setIsReading(false);
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) void addFiles(event.target.files);
    event.target.value = "";
  }

  function removeItem(id: string) {
    invalidateGenerated();
    setError(null);
    setItems((previous) => {
      const target = previous.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return previous.filter((item) => item.id !== id);
    });
  }

  function clearAll() {
    invalidateGenerated();
    items.forEach((item) => URL.revokeObjectURL(item.url));
    setItems([]);
    setError(null);
  }

  function moveItem(id: string, direction: -1 | 1) {
    invalidateGenerated();
    setItems((previous) => {
      const index = previous.findIndex((item) => item.id === id);
      const targetIndex = index + direction;
      if (index < 0 || targetIndex < 0 || targetIndex >= previous.length) return previous;
      const next = [...previous];
      [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
      return next;
    });
  }

  function reorderItem(targetId: string) {
    const sourceId = draggedId;
    setDraggedId(null);
    setDragOverId(null);
    if (!sourceId || sourceId === targetId) return;

    invalidateGenerated();
    setItems((previous) => {
      const sourceIndex = previous.findIndex((item) => item.id === sourceId);
      if (sourceIndex < 0) return previous;
      const next = [...previous];
      const [moved] = next.splice(sourceIndex, 1);
      const targetIndex = next.findIndex((item) => item.id === targetId);
      if (targetIndex < 0) return previous;
      next.splice(targetIndex, 0, moved);
      return next;
    });
  }

  function handlePageSize(value: PageSize) {
    invalidateGenerated();
    setPageSize(value);
  }

  function handleOrientation(value: Orientation) {
    invalidateGenerated();
    setOrientation(value);
  }

  function handleMargin(value: Margin) {
    invalidateGenerated();
    setMargin(value);
  }

  function handleFilename(value: string) {
    invalidateGenerated();
    setFilename(value.slice(0, 80));
  }

  async function generatePdf() {
    if (items.length === 0 || busy) return;

    invalidateGenerated();
    setError(null);
    setIsGenerating(true);
    await nextFrame();

    try {
      const snapshot = [...items];
      let doc: jsPDF | null = null;

      for (let index = 0; index < snapshot.length; index += 1) {
        const item = snapshot[index];
        const metrics = getPageMetrics(item, pageSize, orientation, margin);
        const dataUrl = await renderJpeg(item);
        const pageOrientation = metrics.pageWidth > metrics.pageHeight ? "landscape" : "portrait";

        if (!doc) {
          doc = new jsPDF({
            unit: "pt",
            format: [metrics.pageWidth, metrics.pageHeight],
            orientation: pageOrientation,
            compress: true,
          });
        } else {
          doc.addPage([metrics.pageWidth, metrics.pageHeight], pageOrientation);
        }

        doc.addImage(dataUrl, "JPEG", metrics.x, metrics.y, metrics.width, metrics.height);
        await nextFrame();
      }

      if (!doc) throw new Error("There were no images to export.");

      const safeName = sanitizePdfFilename(filename);
      doc.setProperties({
        title: safeName.replace(/\.pdf$/i, ""),
        subject: "Images combined into a PDF with Bench",
        creator: "Bench",
      });

      const blob = doc.output("blob");
      const url = URL.createObjectURL(blob);
      const nextGenerated = {
        url,
        name: safeName,
        size: blob.size,
        pages: snapshot.length,
      };

      setGeneratedPdf(nextGenerated);

      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = safeName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch (caught) {
      const message =
        caught instanceof Error
          ? caught.message
          : "Something went wrong while creating the PDF. Please try again.";
      setError(message);
    } finally {
      setIsGenerating(false);
    }
  }

  function onDropzoneDragEnter(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    dragDepth.current += 1;
    setIsDraggingFiles(true);
  }

  function onDropzoneDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  }

  function onDropzoneDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setIsDraggingFiles(false);
  }

  function onDropzoneDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    dragDepth.current = 0;
    setIsDraggingFiles(false);
    if (event.dataTransfer.files.length > 0) void addFiles(event.dataTransfer.files);
  }

  const orientationLabel =
    pageSize === "fit"
      ? "Per image"
      : orientation === "auto"
        ? "Auto"
        : orientation === "portrait"
          ? "Portrait"
          : "Landscape";

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px] xl:gap-10">
      <input
        ref={inputRef}
        type="file"
        className="sr-only"
        accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif"
        multiple
        onChange={handleInputChange}
        tabIndex={-1}
      />

      <div className="min-w-0">
        <div
          onDragEnter={onDropzoneDragEnter}
          onDragOver={onDropzoneDragOver}
          onDragLeave={onDropzoneDragLeave}
          onDrop={onDropzoneDrop}
          className={cn(
            "relative overflow-hidden rounded-[1.6rem] border-2 border-dashed p-7 text-center transition-colors sm:p-9",
            isDraggingFiles
              ? "border-accent bg-accent-soft/50"
              : "border-line-strong bg-surface/55 hover:border-line-strong hover:bg-surface",
          )}
        >
          <div
            className={cn(
              "pointer-events-none absolute inset-0 dot-paper opacity-30 transition-opacity",
              isDraggingFiles ? "opacity-50" : "",
            )}
          />
          <div className="relative">
            <span
              className={cn(
                "mx-auto grid size-14 place-items-center rounded-2xl border transition-colors",
                isDraggingFiles
                  ? "border-accent/30 bg-accent text-white"
                  : "border-line bg-surface text-accent",
              )}
            >
              {isReading ? (
                <Loader2 className="size-5 animate-spin" />
              ) : (
                <UploadCloud className="size-5" strokeWidth={1.7} />
              )}
            </span>

            <p className="mt-4 text-[16px] font-medium tracking-[-0.02em]">
              {isReading
                ? "Reading your images…"
                : isDraggingFiles
                  ? "Drop them right here"
                  : items.length > 0
                    ? "Add more images"
                    : "Drop your images here"}
            </p>
            <p className="mx-auto mt-1.5 max-w-sm text-[12.5px] leading-relaxed text-muted">
              or{" "}
              <button
                type="button"
                onClick={openPicker}
                disabled={busy}
                className="font-medium text-accent underline decoration-accent/30 underline-offset-2 transition-colors hover:decoration-accent disabled:cursor-not-allowed disabled:opacity-50"
              >
                choose files from your device
              </button>
              . JPG, PNG, WebP, GIF, BMP, or AVIF.
            </p>
            <p className="mt-4 font-mono text-[9px] uppercase tracking-[0.14em] text-muted/80">
              Up to {MAX_IMAGES} images · nothing leaves your browser
            </p>
          </div>
        </div>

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

        {pageCount === 0 && !isReading ? (
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              {
                number: "01",
                title: "Add images",
                body: "Drop in as many as you need, in any order.",
              },
              {
                number: "02",
                title: "Arrange the stack",
                body: "Drag rows or use the arrows to set page order.",
              },
              {
                number: "03",
                title: "Export one PDF",
                body: "Pick a page size, then download instantly.",
              },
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

        {pageCount > 0 ? (
          <div className="mt-8">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="eyebrow text-muted">Document order</p>
                <h2 className="mt-2 text-[22px] font-medium tracking-[-0.035em]">
                  {pageCount} {pageCount === 1 ? "image" : "images"}
                  <span className="ml-2 font-mono text-[10px] font-normal uppercase tracking-[0.12em] text-muted">
                    = {pageCount} {pageCount === 1 ? "page" : "pages"}
                  </span>
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={openPicker}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 text-[11.5px] font-medium text-ink transition-colors hover:border-line-strong disabled:opacity-50"
                >
                  <Plus className="size-3.5" />
                  Add images
                </button>
                <button
                  type="button"
                  onClick={clearAll}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[11.5px] font-medium text-muted transition-colors hover:bg-accent-soft/60 hover:text-accent-dark disabled:opacity-50"
                >
                  <Trash2 className="size-3.5" />
                  Clear
                </button>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2.5">
              {items.map((item, index) => (
                <div
                  key={item.id}
                  draggable={!busy}
                  onDragStart={(event) => {
                    setDraggedId(item.id);
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", item.id);
                  }}
                  onDragOver={(event) => {
                    if (!draggedId) return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                    setDragOverId(item.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverId === item.id) setDragOverId(null);
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    reorderItem(item.id);
                  }}
                  onDragEnd={() => {
                    setDraggedId(null);
                    setDragOverId(null);
                  }}
                  className={cn(
                    "group flex items-center gap-3 rounded-2xl border bg-surface p-3 shadow-sm transition-all sm:gap-4 sm:p-3.5",
                    draggedId === item.id ? "opacity-45" : "",
                    dragOverId === item.id && draggedId !== item.id
                      ? "border-accent bg-accent-soft/30 ring-2 ring-accent/15"
                      : "border-line",
                  )}
                >
                  <div
                    className="hidden shrink-0 cursor-grab touch-none text-muted/50 transition-colors group-hover:text-muted active:cursor-grabbing sm:block"
                    title="Drag to reorder"
                    aria-hidden="true"
                  >
                    <GripVertical className="size-4.5" />
                  </div>

                  <div className="relative h-[76px] w-[62px] shrink-0 overflow-hidden rounded-lg border border-line bg-paper-deep">
                    {/* User-selected local previews — intentionally not next/image. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.url}
                      alt={`Preview of ${item.name}`}
                      draggable={false}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute left-1.5 top-1.5 rounded bg-ink/85 px-1.5 py-0.5 font-mono text-[8.5px] font-medium text-paper backdrop-blur-sm">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-medium text-ink" title={item.name}>
                      {item.name}
                    </p>
                    <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
                      {item.width} × {item.height}px
                      <span className="mx-1.5 text-line-strong">/</span>
                      {formatBytes(item.size)}
                    </p>
                    <div className="mt-2 flex gap-1 sm:hidden">
                      <button
                        type="button"
                        onClick={() => moveItem(item.id, -1)}
                        disabled={index === 0 || busy}
                        className="grid size-7 place-items-center rounded-md border border-line bg-paper text-ink disabled:opacity-30"
                        aria-label={`Move ${item.name} earlier`}
                      >
                        <ArrowUp className="size-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(item.id, 1)}
                        disabled={index === items.length - 1 || busy}
                        className="grid size-7 place-items-center rounded-md border border-line bg-paper text-ink disabled:opacity-30"
                        aria-label={`Move ${item.name} later`}
                      >
                        <ArrowDown className="size-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        disabled={busy}
                        className="grid size-7 place-items-center rounded-md border border-line bg-paper text-muted transition-colors hover:border-accent/20 hover:text-accent-dark disabled:opacity-30"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="size-3" />
                      </button>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <div className="hidden items-center gap-1 sm:flex">
                      <button
                        type="button"
                        onClick={() => moveItem(item.id, -1)}
                        disabled={index === 0 || busy}
                        className="grid size-7 place-items-center rounded-full border border-transparent text-muted transition-colors hover:border-line hover:bg-paper hover:text-ink disabled:pointer-events-none disabled:opacity-25"
                        aria-label={`Move ${item.name} earlier`}
                        title="Move earlier"
                      >
                        <ArrowUp className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(item.id, 1)}
                        disabled={index === items.length - 1 || busy}
                        className="grid size-7 place-items-center rounded-full border border-transparent text-muted transition-colors hover:border-line hover:bg-paper hover:text-ink disabled:pointer-events-none disabled:opacity-25"
                        aria-label={`Move ${item.name} later`}
                        title="Move later"
                      >
                        <ArrowDown className="size-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      disabled={busy}
                      className="ml-0.5 grid size-8 place-items-center rounded-full text-muted/70 transition-colors hover:bg-accent-soft hover:text-accent-dark disabled:opacity-30"
                      aria-label={`Remove ${item.name}`}
                      title="Remove image"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-line px-4 py-3 text-[10.5px] text-muted">
              <span className="flex items-center gap-1.5">
                <GripVertical className="size-3.5" />
                Drag rows to reorder, or use the arrow buttons.
              </span>
              <span className="font-mono uppercase tracking-[0.1em]">
                Page 01 → {String(pageCount).padStart(2, "0")}
              </span>
            </div>
          </div>
        ) : null}
      </div>

      <aside className="lg:sticky lg:top-[92px]">
        <div className="overflow-hidden rounded-[1.6rem] border border-line bg-surface shadow-paper">
          <div className="flex items-center justify-between border-b border-line bg-paper/55 px-5 py-4">
            <div>
              <p className="eyebrow text-muted">Output</p>
              <h2 className="mt-1.5 text-[16px] font-medium tracking-[-0.025em]">Document setup</h2>
            </div>
            <span className="grid size-9 place-items-center rounded-xl border border-line bg-surface text-accent">
              <FileText className="size-4" />
            </span>
          </div>

          <div className="space-y-5 p-5">
            <div>
              <label htmlFor="pdf-filename" className="text-[11.5px] font-medium text-ink">
                File name
              </label>
              <div className="relative mt-2">
                <input
                  id="pdf-filename"
                  type="text"
                  value={filename}
                  onChange={(event) => handleFilename(event.target.value)}
                  disabled={isGenerating}
                  maxLength={80}
                  placeholder="bench-export"
                  className="h-10 w-full rounded-xl border border-line bg-paper/50 px-3 pr-12 text-[12px] text-ink outline-none transition-colors placeholder:text-muted focus:border-line-strong focus:bg-surface disabled:opacity-60"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                  .pdf
                </span>
              </div>
            </div>

            <div>
              <p className="text-[11.5px] font-medium text-ink">Page size</p>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {PAGE_SIZES.map((option) => {
                  const active = pageSize === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => handlePageSize(option.value)}
                      disabled={isGenerating}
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

            <div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11.5px] font-medium text-ink">Orientation</p>
                <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">
                  {pageSize === "fit" ? "From image" : "Auto fits each"}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl border border-line bg-paper/55 p-1">
                {ORIENTATIONS.map((option) => {
                  const active = orientation === option.value;
                  const disabled = pageSize === "fit" || isGenerating;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => handleOrientation(option.value)}
                      disabled={disabled}
                      aria-pressed={active}
                      className={cn(
                        "rounded-lg px-1 py-1.5 text-[10px] font-medium transition-colors",
                        active && !disabled
                          ? "bg-surface text-ink shadow-sm ring-1 ring-line"
                          : "text-muted hover:text-ink",
                        disabled ? "cursor-not-allowed opacity-40 hover:text-muted" : "",
                      )}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11.5px] font-medium text-ink">Margin</p>
                <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">
                  {MARGIN_LABELS[margin]}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-4 gap-1 rounded-xl border border-line bg-paper/55 p-1">
                {MARGINS.map((option) => {
                  const active = margin === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => handleMargin(option.value)}
                      disabled={isGenerating}
                      aria-pressed={active}
                      className={cn(
                        "rounded-lg px-1 py-1.5 text-[9.5px] font-medium transition-colors",
                        active
                          ? "bg-surface text-ink shadow-sm ring-1 ring-line"
                          : "text-muted hover:text-ink",
                        isGenerating ? "cursor-not-allowed opacity-50" : "",
                      )}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-line bg-paper/60 p-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-medium">
                  {pageCount === 0
                    ? "No pages yet"
                    : `${pageCount} ${pageCount === 1 ? "page" : "pages"} ready`}
                </span>
                <span className="rounded-full bg-surface px-2 py-1 font-mono text-[8px] uppercase tracking-[0.1em] text-muted ring-1 ring-line">
                  {PAGE_LABELS[pageSize]} · {orientationLabel}
                </span>
              </div>
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
                {pageSize === "fit"
                  ? "Each page is sized around its image."
                  : orientation === "auto"
                    ? "Portrait images stay portrait; wide images rotate."
                    : `${orientation === "portrait" ? "Portrait" : "Landscape"} pages for every image.`}
              </p>
            </div>

            <div>
              <button
                type="button"
                onClick={() => void generatePdf()}
                disabled={pageCount === 0 || busy}
                className="group flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3.5 text-[13px] font-semibold text-white shadow-sm transition-all hover:bg-accent-dark hover:shadow-md disabled:cursor-not-allowed disabled:bg-line disabled:text-muted disabled:shadow-none"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Creating PDF…
                  </>
                ) : (
                  <>
                    <FileDown className="size-4" />
                    Create PDF
                    {pageCount > 0 ? (
                      <span className="rounded-full bg-white/20 px-1.5 py-0.5 font-mono text-[9px] font-medium">
                        {pageCount}
                      </span>
                    ) : null}
                  </>
                )}
              </button>

              <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[9.5px] text-muted">
                <Lock className="size-3" />
                Nothing is uploaded. Everything runs right here.
              </div>
            </div>

            {generated ? (
              <div className="rounded-xl border border-[#cdd8ef] bg-[#edf2fb] p-3.5">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-forest" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11.5px] font-semibold text-forest">PDF ready</p>
                    <p className="mt-0.5 truncate font-mono text-[9px] text-forest/65">
                      {generated.name} · {formatBytes(generated.size)}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex gap-2">
                  <a
                    href={generated.url}
                    download={generated.name}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-forest px-3 py-2 text-[10.5px] font-semibold text-white transition-colors hover:bg-ink"
                  >
                    <Download className="size-3.5" />
                    Download again
                  </a>
                  <button
                    type="button"
                    onClick={() => invalidateGenerated()}
                    className="grid size-8 place-items-center rounded-lg border border-forest/15 text-forest/60 transition-colors hover:bg-forest/5 hover:text-forest"
                    aria-label="Dismiss download"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex items-start gap-2.5 border-t border-line bg-paper/45 px-5 py-3.5">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-forest" />
            <p className="text-[9.5px] leading-relaxed text-muted">
              Files are processed with your browser&apos;s own image engine. No server, no
              retention, no account.
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between px-1 text-[9.5px] text-muted">
          <span className="flex items-center gap-1.5">
            <FileImage className="size-3.5" />
            {pageCount}/{MAX_IMAGES} images
          </span>
          <span className="flex items-center gap-1.5">
            <Check className="size-3.5 text-forest" />
            {generated ? "PDF exported" : "PDF not exported yet"}
          </span>
        </div>
      </aside>
    </div>
  );
}
