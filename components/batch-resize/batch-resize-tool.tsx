"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  AlertCircle,
  Archive,
  Check,
  Download,
  FileImage,
  ImagePlus,
  Images,
  Info,
  Loader2,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { DownloadCard } from "@/components/tools/download-card";
import { FileDrop } from "@/components/tools/file-drop";
import { fileStem, sanitizeFilename, triggerDownload } from "@/lib/download";
import { cn, formatBytes } from "@/lib/utils";

type ResizeMode = "fit" | "crop";
type OutputFormat = "source" | "jpeg" | "png" | "webp";
type OutputKind = "jpeg" | "png" | "webp";

type ImageItem = {
  id: string;
  file: File;
  name: string;
  size: number;
  width: number;
  height: number;
  type: string;
  url: string;
};

type ResultFile = {
  id: string;
  name: string;
  url: string;
  size: number;
  width: number;
  height: number;
};

type ResizeResult = {
  zipName: string;
  zipUrl: string;
  zipSize: number;
  files: ResultFile[];
};

const MAX_IMAGES = 100;
const MAX_FILE_SIZE = 25 * 1024 * 1024;
const MIN_SIDE = 16;
const MAX_SIDE = 8000;
const MAX_AREA = 40_000_000;
const DEFAULT_DIMENSION = 1600;
const MIN_QUALITY = 50;
const MAX_QUALITY = 95;
const DEFAULT_QUALITY = 82;

const ACCEPT = "image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif";

const SUPPORTED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/bmp",
  "image/x-ms-bmp",
  "image/avif",
]);

const SUPPORTED_EXTENSION = /\.(jpe?g|png|webp|gif|bmp|avif)$/i;

const FORMAT_META: Record<OutputKind, { extension: string; mime: string; label: string }> = {
  jpeg: { extension: "jpg", mime: "image/jpeg", label: "JPG" },
  png: { extension: "png", mime: "image/png", label: "PNG" },
  webp: { extension: "webp", mime: "image/webp", label: "WebP" },
};

const FORMAT_OPTIONS: Array<{ value: OutputFormat; label: string; detail: string }> = [
  { value: "source", label: "Match source", detail: "Keep type" },
  { value: "jpeg", label: "JPG", detail: "Smallest" },
  { value: "png", label: "PNG", detail: "Lossless" },
  { value: "webp", label: "WebP", detail: "Modern" },
];

const FORMAT_LABELS: Record<OutputFormat, string> = {
  source: "Match source",
  jpeg: "JPG",
  png: "PNG",
  webp: "WebP",
};

const MODE_OPTIONS: Array<{ value: ResizeMode; label: string; detail: string }> = [
  { value: "fit", label: "Fit inside", detail: "Keep ratio" },
  { value: "crop", label: "Crop to fill", detail: "Exact size" },
];

function loadBrowserImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The image could not be decoded."));
    image.src = url;
  });
}

function nextFrame() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("This browser could not encode the image."));
      },
      mime,
      quality,
    );
  });
}

function clampDimension(value: number) {
  if (!Number.isFinite(value)) return MIN_SIDE;
  return Math.min(MAX_SIDE, Math.max(MIN_SIDE, Math.round(value)));
}

function clampTarget(width: number, height: number) {
  let nextWidth = clampDimension(width);
  let nextHeight = clampDimension(height);

  if (nextWidth * nextHeight > MAX_AREA) {
    const scale = Math.sqrt(MAX_AREA / (nextWidth * nextHeight));
    nextWidth = Math.max(MIN_SIDE, Math.floor(nextWidth * scale));
    nextHeight = Math.max(MIN_SIDE, Math.floor(nextHeight * scale));
  }

  return { width: nextWidth, height: nextHeight };
}

function capCanvasSize(width: number, height: number) {
  const safeWidth = Math.max(1, Math.round(width));
  const safeHeight = Math.max(1, Math.round(height));
  const scale = Math.min(
    1,
    MAX_SIDE / safeWidth,
    MAX_SIDE / safeHeight,
    Math.sqrt(MAX_AREA / (safeWidth * safeHeight)),
  );

  if (scale >= 1) return { width: safeWidth, height: safeHeight };

  return {
    width: Math.max(1, Math.floor(safeWidth * scale)),
    height: Math.max(1, Math.floor(safeHeight * scale)),
  };
}

function outputSize(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
  mode: ResizeMode,
  noEnlarge: boolean,
) {
  if (mode === "crop") return capCanvasSize(targetWidth, targetHeight);

  const fit = Math.min(targetWidth / sourceWidth, targetHeight / sourceHeight);
  const scale = noEnlarge ? Math.min(fit, 1) : fit;

  return capCanvasSize(
    Math.max(1, Math.round(sourceWidth * scale)),
    Math.max(1, Math.round(sourceHeight * scale)),
  );
}

function resolveOutputKind(item: Pick<ImageItem, "type" | "name">, format: OutputFormat): OutputKind {
  if (format !== "source") return format;
  if (item.type === "image/jpeg" || /\.jpe?g$/i.test(item.name)) return "jpeg";
  if (item.type === "image/webp" || /\.webp$/i.test(item.name)) return "webp";
  return "png";
}

function renderResized(
  image: HTMLImageElement,
  target: { width: number; height: number },
  mode: ResizeMode,
  noEnlarge: boolean,
  kind: OutputKind,
) {
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  if (!sourceWidth || !sourceHeight) {
    throw new Error("An image has no readable dimensions.");
  }

  const size = outputSize(
    sourceWidth,
    sourceHeight,
    target.width,
    target.height,
    mode,
    noEnlarge,
  );

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser could not create a canvas for the image.");

  canvas.width = size.width;
  canvas.height = size.height;

  if (kind === "jpeg") {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, size.width, size.height);
  }

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";

  if (mode === "crop") {
    const scale = Math.max(size.width / sourceWidth, size.height / sourceHeight);
    const drawWidth = sourceWidth * scale;
    const drawHeight = sourceHeight * scale;
    context.drawImage(
      image,
      (size.width - drawWidth) / 2,
      (size.height - drawHeight) / 2,
      drawWidth,
      drawHeight,
    );
  } else {
    context.drawImage(image, 0, 0, size.width, size.height);
  }

  return { canvas, width: size.width, height: size.height };
}

function parseDimension(value: string) {
  if (!/^\d+$/.test(value.trim())) return null;
  return clampDimension(Number(value));
}

function normalizeDimension(value: string) {
  if (!value.trim()) return String(DEFAULT_DIMENSION);
  const parsed = parseDimension(value);
  return String(parsed ?? DEFAULT_DIMENSION);
}

function uniqueName(name: string, used: Set<string>) {
  if (!used.has(name.toLowerCase())) return name;

  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot) : "";
  let counter = 2;

  while (used.has(`${base}-${counter}${extension}`.toLowerCase())) counter += 1;

  return `${base}-${counter}${extension}`;
}

function listNames(names: string[]) {
  if (names.length <= 2) return names.join(", ");
  return `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
}

export function BatchResizeTool() {
  const [items, setItems] = useState<ImageItem[]>([]);
  const [prefix, setPrefix] = useState("bench-resized");
  const [widthInput, setWidthInput] = useState(String(DEFAULT_DIMENSION));
  const [heightInput, setHeightInput] = useState(String(DEFAULT_DIMENSION));
  const [mode, setMode] = useState<ResizeMode>("fit");
  const [format, setFormat] = useState<OutputFormat>("source");
  const [quality, setQuality] = useState(DEFAULT_QUALITY);
  const [noEnlarge, setNoEnlarge] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<ResizeResult | null>(null);

  const addInputRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef<ImageItem[]>([]);
  const resultsRef = useRef<ResizeResult | null>(null);
  const processingRef = useRef(false);
  const mountedRef = useRef(true);

  const busy = isReading || isResizing;
  const totalSize = items.reduce((sum, item) => sum + item.size, 0);

  const parsedWidth = parseDimension(widthInput);
  const parsedHeight = parseDimension(heightInput);
  const target = clampTarget(
    parsedWidth ?? DEFAULT_DIMENSION,
    parsedHeight ?? DEFAULT_DIMENSION,
  );
  const rawWidth = clampDimension(parsedWidth ?? DEFAULT_DIMENSION);
  const rawHeight = clampDimension(parsedHeight ?? DEFAULT_DIMENSION);
  const areaCapped = rawWidth * rawHeight > MAX_AREA;

  const showQuality =
    format === "jpeg" ||
    format === "webp" ||
    (format === "source" &&
      items.some((item) => {
        const kind = resolveOutputKind(item, "source");
        return kind === "jpeg" || kind === "webp";
      }));

  function revokeResult(value: ResizeResult | null) {
    if (!value) return;
    URL.revokeObjectURL(value.zipUrl);
    value.files.forEach((file) => URL.revokeObjectURL(file.url));
  }

  function setResizeResult(next: ResizeResult | null) {
    if (resultsRef.current !== next) revokeResult(resultsRef.current);
    resultsRef.current = next;
    setResults(next);
  }

  function invalidateResults() {
    setResizeResult(null);
  }

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      itemsRef.current.forEach((item) => URL.revokeObjectURL(item.url));
      revokeResult(resultsRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function addFiles(fileList: FileList | File[]) {
    const incoming = Array.from(fileList);
    if (incoming.length === 0 || processingRef.current) return;

    invalidateResults();
    setError(null);

    const room = Math.max(0, MAX_IMAGES - itemsRef.current.length);

    if (room === 0) {
      setError(`This batch already has ${MAX_IMAGES} images. Remove one before adding another.`);
      return;
    }

    const selected = incoming.slice(0, room);
    const skippedForLimit = incoming.length - selected.length;
    const unsupported: string[] = [];
    const oversized: string[] = [];
    const failed: string[] = [];
    const loaded: ImageItem[] = [];

    processingRef.current = true;
    setIsReading(true);

    try {
      for (const file of selected) {
        if (!SUPPORTED_TYPES.has(file.type) && !SUPPORTED_EXTENSION.test(file.name)) {
          unsupported.push(file.name);
          continue;
        }
        if (file.size > MAX_FILE_SIZE) {
          oversized.push(file.name);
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
            type: file.type,
            url,
          });
        } catch {
          URL.revokeObjectURL(url);
          failed.push(file.name);
        }
      }

      if (!mountedRef.current) {
        loaded.forEach((item) => URL.revokeObjectURL(item.url));
        return;
      }

      if (loaded.length > 0) {
        setItems((previous) => [...previous, ...loaded].slice(0, MAX_IMAGES));
      }

      const messages: string[] = [];

      if (unsupported.length > 0) {
        messages.push(
          `${listNames(unsupported)} ${
            unsupported.length === 1 ? "isn't a supported image" : "aren't supported images"
          }. Use JPG, PNG, WebP, GIF, BMP, or AVIF.`,
        );
      }
      if (oversized.length > 0) {
        messages.push(
          `${listNames(oversized)} ${
            oversized.length === 1 ? "is" : "are"
          } over 25 MB. Choose smaller files.`,
        );
      }
      if (failed.length > 0) {
        messages.push(
          `${listNames(failed)} could not be decoded. The file may be damaged or mislabeled.`,
        );
      }
      if (skippedForLimit > 0) {
        messages.push(
          `Only ${room} more ${room === 1 ? "image fits" : "images fit"} in this batch (limit ${MAX_IMAGES}).`,
        );
      }

      if (messages.length > 0) setError(messages.join(" "));
    } finally {
      processingRef.current = false;
      if (mountedRef.current) setIsReading(false);
    }
  }

  function handleAddInput(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) void addFiles(event.target.files);
    event.target.value = "";
  }

  function removeItem(id: string) {
    if (busy) return;
    invalidateResults();
    setError(null);
    setItems((previous) => {
      const targetItem = previous.find((item) => item.id === id);
      if (targetItem) URL.revokeObjectURL(targetItem.url);
      return previous.filter((item) => item.id !== id);
    });
  }

  function clearAll() {
    if (busy) return;
    items.forEach((item) => URL.revokeObjectURL(item.url));
    setItems([]);
    setError(null);
    setProgress("");
    invalidateResults();
  }

  function handleMode(next: ResizeMode) {
    invalidateResults();
    setMode(next);
  }

  function handleFormat(next: OutputFormat) {
    invalidateResults();
    setFormat(next);
  }

  function handleQuality(next: number) {
    invalidateResults();
    setQuality(next);
  }

  function handleNoEnlarge(next: boolean) {
    invalidateResults();
    setNoEnlarge(next);
  }

  function handlePrefix(next: string) {
    invalidateResults();
    setPrefix(next.slice(0, 64));
  }

  async function resizeAll() {
    if (items.length === 0 || busy || processingRef.current) return;

    const nextWidth = parseDimension(widthInput);
    const nextHeight = parseDimension(heightInput);

    if (nextWidth === null || nextHeight === null) {
      setError("Both width and height are required. Use a value between 16 and 8,000 pixels.");
      return;
    }

    const targetSize = clampTarget(nextWidth, nextHeight);
    const snapshot = [...items];
    const created: ResultFile[] = [];
    const used = new Set<string>();

    invalidateResults();
    setError(null);
    setProgress("");
    processingRef.current = true;
    setIsResizing(true);
    await nextFrame();

    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();

      for (let index = 0; index < snapshot.length; index += 1) {
        const item = snapshot[index];
        setProgress(`Resizing ${index + 1} of ${snapshot.length}…`);
        await nextFrame();

        if (!mountedRef.current) {
          created.forEach((file) => URL.revokeObjectURL(file.url));
          return;
        }

        let image: HTMLImageElement;

        try {
          image = await loadBrowserImage(item.url);
        } catch {
          throw new Error(`“${item.name}” could not be decoded. Try removing and re-adding it.`);
        }

        const kind = resolveOutputKind(item, format);
        const meta = FORMAT_META[kind];
        const rendered = renderResized(image, targetSize, mode, noEnlarge, kind);
        const blob = await canvasToBlob(
          rendered.canvas,
          meta.mime,
          kind === "png" ? undefined : quality / 100,
        );

        rendered.canvas.width = 0;
        rendered.canvas.height = 0;

        const fileBase = sanitizeFilename(
          `${fileStem(item.name)}-${rendered.width}x${rendered.height}`,
          meta.extension,
          "image",
        );
        const fileName = uniqueName(fileBase, used);
        used.add(fileName.toLowerCase());

        zip.file(fileName, blob);
        created.push({
          id: `${item.id}-${index}`,
          name: fileName,
          url: URL.createObjectURL(blob),
          size: blob.size,
          width: rendered.width,
          height: rendered.height,
        });
      }

      setProgress("Packing the ZIP…");
      await nextFrame();

      const zipBlob = await zip.generateAsync({ type: "blob", compression: "STORE" });
      const zipName = sanitizeFilename(prefix, "zip", "bench-resized");
      const zipUrl = URL.createObjectURL(zipBlob);

      if (!mountedRef.current) {
        URL.revokeObjectURL(zipUrl);
        created.forEach((file) => URL.revokeObjectURL(file.url));
        return;
      }

      setResizeResult({
        zipName,
        zipUrl,
        zipSize: zipBlob.size,
        files: created,
      });
      setProgress("");
      triggerDownload(zipUrl, zipName);
    } catch (cause) {
      created.forEach((file) => URL.revokeObjectURL(file.url));
      if (mountedRef.current) {
        setError(
          cause instanceof Error && cause.message
            ? cause.message
            : "The images could not be resized. Please try again.",
        );
        setProgress("");
      }
    } finally {
      processingRef.current = false;
      if (mountedRef.current) setIsResizing(false);
    }
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px] xl:gap-10">
      <input
        ref={addInputRef}
        type="file"
        accept={ACCEPT}
        multiple
        className="sr-only"
        tabIndex={-1}
        onChange={handleAddInput}
      />

      <div className="min-w-0">
        {items.length === 0 ? (
          <FileDrop
            accept={ACCEPT}
            multiple
            title="Drop your images here"
            activeTitle="Drop them right here"
            prompt={
              <>
                or choose <span className="font-medium text-accent">image files</span> from your
                device. JPG, PNG, WebP, GIF, BMP, or AVIF.
              </>
            }
            note="Up to 100 images · 25 MB each · nothing leaves your browser"
            icon={<ImagePlus className="size-5" strokeWidth={1.7} />}
            busy={isReading}
            onFiles={(files) => void addFiles(files)}
          />
        ) : (
          <div>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="eyebrow text-muted">Batch</p>
                <h2 className="mt-2 text-[22px] font-medium tracking-[-0.035em]">
                  {items.length} {items.length === 1 ? "image" : "images"}
                  <span className="ml-2 font-mono text-[10px] font-normal uppercase tracking-[0.12em] text-muted">
                    · {formatBytes(totalSize)}
                  </span>
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => addInputRef.current?.click()}
                  disabled={busy || items.length >= MAX_IMAGES}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 text-[11.5px] font-medium text-ink transition-colors hover:border-line-strong disabled:cursor-not-allowed disabled:opacity-50"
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

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {items.map((item) => {
                const output = outputSize(
                  item.width,
                  item.height,
                  target.width,
                  target.height,
                  mode,
                  noEnlarge,
                );
                const kind = resolveOutputKind(item, format);

                return (
                  <div
                    key={item.id}
                    className="group flex items-start gap-3 rounded-2xl border border-line bg-surface p-3 shadow-sm"
                  >
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-line bg-paper-deep">
                      {/* User-selected local previews — intentionally not next/image. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.url}
                        alt={`Preview of ${item.name}`}
                        draggable={false}
                        className="size-full object-cover"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p
                        className="truncate text-[12px] font-medium text-ink"
                        title={item.name}
                      >
                        {item.name}
                      </p>
                      <p className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.1em] text-muted">
                        {item.width} × {item.height}px
                        <span className="mx-1 text-line-strong">/</span>
                        {formatBytes(item.size)}
                      </p>
                      <p className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-paper/60 px-2 py-1 font-mono text-[8px] uppercase tracking-[0.08em] text-ink-soft">
                        <span className="text-muted">Target</span>
                        <span className="truncate">
                          {output.width} × {output.height} · {FORMAT_META[kind].label}
                        </span>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      disabled={busy}
                      className="grid size-7 shrink-0 place-items-center rounded-full text-muted/70 transition-colors hover:bg-accent-soft hover:text-accent-dark disabled:opacity-30"
                      aria-label={`Remove ${item.name}`}
                      title="Remove image"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            {isReading ? (
              <div
                className="mt-3 flex items-center gap-2.5 rounded-xl border border-line bg-surface px-4 py-3 text-[11.5px] text-muted"
                role="status"
                aria-live="polite"
              >
                <Loader2 className="size-3.5 animate-spin text-accent" />
                Reading images…
              </div>
            ) : null}
          </div>
        )}

        {error ? (
          <div
            className="mt-4 flex items-start gap-3 rounded-xl border border-accent/20 bg-accent-soft/55 px-4 py-3.5 text-[12.5px] leading-relaxed text-accent-dark"
            role="alert"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-accent" />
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

        {items.length === 0 && !isReading ? (
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              {
                number: "01",
                title: "Add images",
                body: "Drop in a folder's worth, up to 100 files.",
              },
              {
                number: "02",
                title: "Set the frame",
                body: "Choose a size, fit or crop, then a format.",
              },
              {
                number: "03",
                title: "Download the ZIP",
                body: "Every resized image, packed in one pass.",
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

        {results ? (
          <div className="mt-8">
            <div className="mb-3 flex items-center justify-between gap-4">
              <p className="eyebrow text-muted">Outputs</p>
              <span className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-muted">
                {results.files.length} {results.files.length === 1 ? "file" : "files"}
              </span>
            </div>

            <div className="max-h-[340px] overflow-y-auto rounded-xl border border-line bg-surface">
              <div className="divide-y divide-line">
                {results.files.map((file) => (
                  <div key={file.id} className="flex items-center gap-3 px-3.5 py-2.5">
                    <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-line bg-paper/60 text-accent">
                      <FileImage className="size-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11.5px] font-medium" title={file.name}>
                        {file.name}
                      </p>
                      <p className="mt-0.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">
                        {file.width} × {file.height}px · {formatBytes(file.size)}
                      </p>
                    </div>
                    <a
                      href={file.url}
                      download={file.name}
                      className="inline-flex items-center gap-1 rounded-full border border-line bg-paper/50 px-2.5 py-1.5 text-[10px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-paper"
                      aria-label={`Download ${file.name}`}
                    >
                      <Download className="size-3" />
                      Save
                    </a>
                  </div>
                ))}
              </div>
            </div>

            <p className="mt-2 text-[10px] leading-relaxed text-muted">
              The ZIP downloaded automatically. Individual files stay available here until you
              clear the batch or change the settings.
            </p>
          </div>
        ) : null}

        <div className="mt-5 flex items-start gap-3 rounded-xl border border-line bg-paper/40 p-4 text-[11px] leading-relaxed text-muted">
          <Info className="mt-0.5 size-3.5 shrink-0 text-accent" />
          <p>
            Fit inside keeps the whole frame; Crop to fill covers the target and trims the edges.
            JPG flattens transparency onto white, while PNG and WebP keep it. Images are drawn
            through your browser&apos;s image engine, so EXIF rotation is applied automatically.
          </p>
        </div>
      </div>

      <aside className="lg:sticky lg:top-[92px]">
        <div className="overflow-hidden rounded-[1.6rem] border border-line bg-surface shadow-paper">
          <div className="flex items-center justify-between border-b border-line bg-paper/55 px-5 py-4">
            <div>
              <p className="eyebrow text-muted">Output</p>
              <h2 className="mt-1.5 text-[16px] font-medium tracking-[-0.025em]">Resize setup</h2>
            </div>
            <span className="grid size-9 place-items-center rounded-xl border border-line bg-surface text-accent">
              <Images className="size-4" />
            </span>
          </div>

          <div className="space-y-5 p-5">
            <div>
              <label htmlFor="batch-prefix" className="text-[11.5px] font-medium text-ink">
                File prefix
              </label>
              <div className="relative mt-2">
                <input
                  id="batch-prefix"
                  type="text"
                  value={prefix}
                  onChange={(event) => handlePrefix(event.target.value)}
                  disabled={busy}
                  maxLength={64}
                  placeholder="bench-resized"
                  className="h-10 w-full rounded-xl border border-line bg-paper/50 px-3 pr-12 text-[12px] text-ink outline-none transition-colors placeholder:text-muted focus:border-line-strong focus:bg-surface disabled:opacity-60"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                  .zip
                </span>
              </div>
              <p className="mt-1.5 text-[9.5px] leading-relaxed text-muted">
                Names the ZIP. Each output keeps its source name plus the new size.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11.5px] font-medium text-ink">Target size</p>
                <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">
                  Pixels
                </span>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <div>
                  <label
                    htmlFor="batch-width"
                    className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted"
                  >
                    Width
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="batch-width"
                      type="text"
                      inputMode="numeric"
                      value={widthInput}
                      onChange={(event) => {
                        invalidateResults();
                        setWidthInput(event.target.value.replace(/\D/g, "").slice(0, 4));
                      }}
                      onBlur={() => setWidthInput(normalizeDimension(widthInput))}
                      disabled={busy}
                      maxLength={4}
                      aria-describedby="batch-size-hint"
                      className="h-10 w-full rounded-xl border border-line bg-paper/50 px-3 pr-7 text-[12px] text-ink outline-none transition-colors placeholder:text-muted focus:border-line-strong focus:bg-surface disabled:opacity-60"
                    />
                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-[8px] text-muted">
                      px
                    </span>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="batch-height"
                    className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted"
                  >
                    Height
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="batch-height"
                      type="text"
                      inputMode="numeric"
                      value={heightInput}
                      onChange={(event) => {
                        invalidateResults();
                        setHeightInput(event.target.value.replace(/\D/g, "").slice(0, 4));
                      }}
                      onBlur={() => setHeightInput(normalizeDimension(heightInput))}
                      disabled={busy}
                      maxLength={4}
                      aria-describedby="batch-size-hint"
                      className="h-10 w-full rounded-xl border border-line bg-paper/50 px-3 pr-7 text-[12px] text-ink outline-none transition-colors placeholder:text-muted focus:border-line-strong focus:bg-surface disabled:opacity-60"
                    />
                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-[8px] text-muted">
                      px
                    </span>
                  </div>
                </div>
              </div>

              <p
                id="batch-size-hint"
                className="mt-1.5 text-[9.5px] leading-relaxed text-muted"
              >
                16–8,000 px per side · 40 MP max
                {areaCapped ? ` · capped to ${target.width} × ${target.height}` : ""}
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11.5px] font-medium text-ink">Resize mode</p>
                <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">
                  {mode === "fit" ? "No crop" : "Exact size"}
                </span>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-1 rounded-xl border border-line bg-paper/55 p-1">
                {MODE_OPTIONS.map((option) => {
                  const active = mode === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => handleMode(option.value)}
                      disabled={busy}
                      aria-pressed={active}
                      className={cn(
                        "rounded-lg px-2 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                        active
                          ? "bg-surface text-ink shadow-sm ring-1 ring-line"
                          : "text-muted hover:text-ink",
                      )}
                    >
                      <span className="block text-[10.5px] font-medium">{option.label}</span>
                      <span className="mt-0.5 block font-mono text-[7px] uppercase tracking-[0.06em]">
                        {option.detail}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="mt-1.5 text-[9.5px] leading-relaxed text-muted">
                {mode === "fit"
                  ? "Keeps the whole image inside your target."
                  : "Fills the target and trims the overflow from the center."}
              </p>
            </div>

            <div>
              <p className="text-[11.5px] font-medium text-ink">Output format</p>

              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {FORMAT_OPTIONS.map((option) => {
                  const active = format === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => handleFormat(option.value)}
                      disabled={busy}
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

              {format === "source" ? (
                <p className="mt-1.5 text-[9.5px] leading-relaxed text-muted">
                  JPG and WebP keep their type. PNG, GIF, BMP, and AVIF are saved as PNG.
                </p>
              ) : null}
            </div>

            {showQuality ? (
              <div>
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="batch-quality" className="text-[11.5px] font-medium text-ink">
                    Quality
                  </label>
                  <span className="rounded-full bg-surface px-2 py-1 font-mono text-[8px] text-muted ring-1 ring-line">
                    {quality}
                  </span>
                </div>

                <input
                  id="batch-quality"
                  type="range"
                  min={MIN_QUALITY}
                  max={MAX_QUALITY}
                  step={1}
                  value={quality}
                  onChange={(event) => handleQuality(Number(event.target.value))}
                  disabled={busy}
                  className="mt-2.5 w-full accent-[#566da1] disabled:opacity-60"
                />

                <div className="mt-1 flex justify-between font-mono text-[8px] uppercase tracking-[0.08em] text-muted">
                  <span>50 · smaller</span>
                  <span>95 · sharper</span>
                </div>
              </div>
            ) : (
              <p className="rounded-xl border border-line bg-paper/45 px-3.5 py-3 text-[9.5px] leading-relaxed text-muted">
                Quality applies to JPG and WebP only. PNG is always lossless.
              </p>
            )}

            <div
              className={cn(
                "rounded-xl border border-line bg-paper/55 p-3.5 transition-opacity",
                mode === "crop" ? "opacity-60" : "",
              )}
            >
              <label htmlFor="batch-no-enlarge" className="flex cursor-pointer items-start gap-2.5">
                <input
                  id="batch-no-enlarge"
                  type="checkbox"
                  checked={noEnlarge}
                  onChange={(event) => handleNoEnlarge(event.target.checked)}
                  disabled={busy || mode === "crop"}
                  className="mt-0.5 size-3.5 accent-[#566da1] disabled:cursor-not-allowed"
                />
                <span>
                  <span className="block text-[11.5px] font-medium text-ink">
                    Don&apos;t enlarge
                  </span>
                  <span className="mt-1 block text-[10px] leading-relaxed text-muted">
                    {mode === "crop"
                      ? "Only used with Fit inside."
                      : "Small images stay at their original size."}
                  </span>
                </span>
              </label>
            </div>

            <div className="rounded-xl border border-line bg-paper/60 p-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-medium">
                  {items.length === 0
                    ? "No images yet"
                    : `${items.length} ${items.length === 1 ? "image" : "images"} ready`}
                </span>
                <span className="rounded-full bg-surface px-2 py-1 font-mono text-[8px] uppercase tracking-[0.1em] text-muted ring-1 ring-line">
                  {mode === "fit" ? "Fit" : "Crop"} · {FORMAT_LABELS[format]}
                </span>
              </div>
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
                {mode === "fit"
                  ? `Each image fits inside ${target.width} × ${target.height}px${
                      noEnlarge ? ", never enlarged" : ""
                    }.`
                  : `Each image is cover-cropped to exactly ${target.width} × ${target.height}px.`}
              </p>
            </div>

            <div>
              <button
                type="button"
                onClick={() => void resizeAll()}
                disabled={items.length === 0 || busy}
                className="group flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3.5 text-[13px] font-semibold text-white shadow-sm transition-all hover:bg-accent-dark hover:shadow-md disabled:cursor-not-allowed disabled:bg-line disabled:text-muted disabled:shadow-none"
              >
                {isResizing ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Resizing…
                  </>
                ) : (
                  <>
                    <Archive className="size-4" />
                    {items.length === 0
                      ? "Resize images"
                      : `Resize ${items.length} ${items.length === 1 ? "image" : "images"}`}
                  </>
                )}
              </button>

              <p
                role="status"
                aria-live="polite"
                className={cn(
                  "mt-2.5 flex items-center justify-center gap-1.5 text-[10px] text-muted",
                  isResizing ? "" : "sr-only",
                )}
              >
                {isResizing ? progress || "Working…" : ""}
              </p>

              <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[9.5px] text-muted">
                <Lock className="size-3" />
                Nothing is uploaded. Everything runs right here.
              </div>
            </div>

            {results ? (
              <DownloadCard
                title="Images ready"
                name={`${results.zipName} · ${results.files.length} ${
                  results.files.length === 1 ? "image" : "images"
                }`}
                size={results.zipSize}
                href={results.zipUrl}
                onDismiss={() => setResizeResult(null)}
                buttonLabel="Download ZIP again"
              />
            ) : null}
          </div>

          <div className="flex items-start gap-2.5 border-t border-line bg-paper/45 px-5 py-3.5">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-forest" />
            <p className="text-[9.5px] leading-relaxed text-muted">
              Images are resized by your browser. No server, no retention, no account.
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between px-1 text-[9.5px] text-muted">
          <span className="flex items-center gap-1.5">
            <Sparkles className="size-3.5" />
            JPG · PNG · WebP
          </span>
          <span className="flex items-center gap-1.5">
            <Check className="size-3.5" />
            {results ? "ZIP ready" : "ZIP not built yet"}
          </span>
        </div>
      </aside>
    </div>
  );
}
