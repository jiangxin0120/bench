"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Bookmark,
  CalendarDays,
  Check,
  Clock3,
  Eye,
  EyeOff,
  Heart,
  Image as ImageIcon,
  Images,
  Info,
  Layers3,
  Loader2,
  LockKeyhole,
  ScanSearch,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { FileDrop } from "@/components/tools/file-drop";
import { cn, formatBytes } from "@/lib/utils";

type PixivArtwork = {
  id: string;
  title: string;
  author: { id: string; name: string; account: string };
  tags: string[];
  createDate: string;
  pageCount: number;
  width: number;
  height: number;
  typeLabel: string;
  isUgoira: boolean;
  xRestrict: number;
  views: number;
  bookmarks: number;
  likes: number;
  image: string | null;
  thumb: string | null;
  pageUrl: string;
};

type IdError = { id: string; message: string };

type ReverseResult = {
  id: string;
  title: string;
  url: string;
  thumbnail: string | null;
  similarity: number;
  service: string;
  tags: string[];
  pixivId: string | null;
  dimensions: string | null;
  rating: string | null;
  nsfw: boolean;
};

type Provider = "iqdb" | "saucenao";
type Mode = "id" | "reverse";

const MAX_IDS = 6;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ACCEPT_IMAGE =
  "image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif";

function formatCount(value: number) {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

function hostLabel(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function parseIds(input: string) {
  const tokens = input.split(/[\s,;]+/).filter(Boolean);
  const ids: string[] = [];

  for (const token of tokens) {
    const fromUrl = token.match(
      /(?:artworks\/|\/i\/|illust_id=)(\d{1,12})/i,
    )?.[1];
    const numeric = /^\d{1,12}$/.test(token) ? token : null;
    const id = fromUrl ?? numeric;
    if (id && !ids.includes(id)) ids.push(id);
    if (ids.length >= MAX_IDS) break;
  }

  return { ids, truncated: tokens.length > MAX_IDS };
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Image decode failed."));
    image.src = url;
  });
}

async function prepareSearchImage(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable.");

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.9),
    );
    if (!blob) throw new Error("Could not prepare the image.");
    return new File([blob], "reverse-search.jpg", { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function SimilarityBar({ value }: { value: number }) {
  const tone =
    value >= 85
      ? "bg-forest"
      : value >= 65
        ? "bg-[#b9852f]"
        : "bg-line-strong";

  return (
    <div className="mt-2.5">
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">
          Similarity
        </span>
        <span className="font-mono text-[10px] font-semibold text-ink">
          {value}%
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-paper ring-1 ring-line">
        <div
          className={cn("h-full rounded-full", tone)}
          style={{ width: `${Math.max(3, value)}%` }}
        />
      </div>
    </div>
  );
}

function PixivArtworkCard({
  artwork,
  revealed,
  onToggleReveal,
}: {
  artwork: PixivArtwork;
  revealed: boolean;
  onToggleReveal: () => void;
}) {
  const isRestricted = artwork.xRestrict > 0;
  const date = formatDate(artwork.createDate);

  return (
    <article className="overflow-hidden rounded-[1.4rem] border border-line bg-surface shadow-paper">
      <div className="grid gap-4 p-4 sm:grid-cols-[150px_minmax(0,1fr)] sm:p-5">
        <div className="relative aspect-square overflow-hidden rounded-xl bg-paper-deep ring-1 ring-line">
          <div className="grid size-full place-items-center bg-[radial-gradient(circle_at_65%_20%,rgba(220,239,163,0.55),transparent_45%)]">
            <ImageIcon className="size-7 text-muted/50" strokeWidth={1.4} />
          </div>
          {artwork.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={artwork.image}
              alt={`Preview of ${artwork.title}`}
              className={cn(
                "absolute inset-0 size-full object-cover transition-all duration-500",
                isRestricted && !revealed ? "scale-110 blur-2xl" : "",
              )}
            />
          ) : null}
          {isRestricted ? (
            <button
              type="button"
              onClick={onToggleReveal}
              className="absolute inset-x-2 bottom-2 flex items-center justify-center gap-1.5 rounded-lg bg-ink/80 px-2 py-2 text-[9px] font-medium text-paper backdrop-blur transition-colors hover:bg-ink"
            >
              {revealed ? <EyeOff className="size-3" /> : <Eye className="size-3" />}
              {revealed ? "Hide R-18" : "Reveal R-18"}
            </button>
          ) : null}
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-accent">
              {artwork.typeLabel}
            </span>
            {artwork.isUgoira ? (
              <span className="rounded-full border border-line bg-paper px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.08em] text-muted">
                Ugoira
              </span>
            ) : null}
            {isRestricted ? (
              <span className="rounded-full bg-accent-soft px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.08em] text-accent-dark">
                R-18
              </span>
            ) : null}
          </div>

          <h3 className="mt-1.5 text-[19px] font-medium leading-tight tracking-[-0.035em]">
            {artwork.title}
          </h3>
          <p className="mt-1.5 text-[12px] text-muted">
            by{" "}
            {artwork.author.id ? (
              <a
                href={`https://www.pixiv.net/users/${artwork.author.id}`}
                target="_blank"
                rel="noreferrer noopener"
                className="font-medium text-ink-soft underline decoration-line underline-offset-2 transition-colors hover:text-accent"
              >
                {artwork.author.name}
              </a>
            ) : (
              <span className="font-medium text-ink-soft">{artwork.author.name}</span>
            )}
            {artwork.author.account ? (
              <span className="ml-1 font-mono text-[10px] text-muted">
                @{artwork.author.account}
              </span>
            ) : null}
          </p>

          {artwork.tags.length ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {artwork.tags.slice(0, 6).map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-line bg-paper/70 px-2 py-1 text-[9.5px] text-muted"
                >
                  {tag}
                </span>
              ))}
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3 text-[10px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Layers3 className="size-3" />
              {artwork.pageCount} {artwork.pageCount === 1 ? "page" : "pages"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Eye className="size-3" />
              {formatCount(artwork.views)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Heart className="size-3" />
              {formatCount(artwork.likes)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Bookmark className="size-3" />
              {formatCount(artwork.bookmarks)}
            </span>
            {date ? (
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-3" />
                {date}
              </span>
            ) : null}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <a
              href={artwork.pageUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-[10.5px] font-semibold text-paper transition-colors hover:bg-forest"
            >
              Open on Pixiv
              <ArrowUpRight className="size-3.5" />
            </a>
            <span className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">
              #{artwork.id}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

export function PixivFinderTool() {
  const [mode, setMode] = useState<Mode>("id");

  const [idInput, setIdInput] = useState("");
  const [idResults, setIdResults] = useState<PixivArtwork[]>([]);
  const [idErrors, setIdErrors] = useState<IdError[]>([]);
  const [idError, setIdError] = useState<string | null>(null);
  const [idNotice, setIdNotice] = useState<string | null>(null);
  const [idLoading, setIdLoading] = useState(false);

  const [reverseFile, setReverseFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [provider, setProvider] = useState<Provider>("iqdb");
  const [saucenaoReady, setSaucenaoReady] = useState<boolean | null>(null);
  const [reverseLoading, setReverseLoading] = useState(false);
  const [reverseStatus, setReverseStatus] = useState("");
  const [reverseElapsed, setReverseElapsed] = useState(0);
  const [reverseResults, setReverseResults] = useState<ReverseResult[]>([]);
  const [reverseNote, setReverseNote] = useState<string | null>(null);
  const [reverseError, setReverseError] = useState<string | null>(null);
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());

  const previewRef = useRef<string | null>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/reverse-search", { cache: "no-store" })
      .then((response) => response.json())
      .then((data: { providers?: { saucenao?: boolean } }) => {
        if (!cancelled) setSaucenaoReady(Boolean(data.providers?.saucenao));
      })
      .catch(() => {
        if (!cancelled) setSaucenaoReady(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!reverseLoading) return;
    setReverseElapsed(0);
    const timer = window.setInterval(() => {
      setReverseElapsed((value) => value + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [reverseLoading]);

  function toggleReveal(id: string) {
    setRevealedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function searchByIds(ids: string[]) {
    if (!ids.length || idLoading) return;
    setIdLoading(true);
    setIdError(null);
    setIdNotice(null);
    setIdResults([]);
    setIdErrors([]);

    const entries = await Promise.all(
      ids.map(async (id): Promise<PixivArtwork | IdError> => {
        try {
          const response = await fetch(`/api/pixiv?id=${encodeURIComponent(id)}`, {
            cache: "no-store",
          });
          const data = (await response.json()) as {
            artwork?: PixivArtwork;
            error?: string;
          };
          if (!response.ok || !data.artwork) {
            return {
              id,
              message: data.error ?? "Pixiv did not return this artwork.",
            };
          }
          return data.artwork;
        } catch {
          return {
            id,
            message: "Could not reach the Pixiv lookup route. Try again.",
          };
        }
      }),
    );

    if (!mountedRef.current) return;
    setIdResults(
      entries.filter((entry): entry is PixivArtwork => "title" in entry),
    );
    setIdErrors(
      entries.filter((entry): entry is IdError => "message" in entry),
    );
    setIdLoading(false);
  }

  function submitIds(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { ids, truncated } = parseIds(idInput);
    if (!ids.length) {
      setIdError("Paste an artwork ID or a Pixiv artwork URL first.");
      return;
    }
    if (truncated) {
      setIdNotice(`Searched the first ${MAX_IDS} IDs.`);
    }
    void searchByIds(ids);
    setIdNotice(truncated ? `Searched the first ${MAX_IDS} IDs.` : null);
  }

  function loadReverseFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setReverseError("Choose an image file — JPG, PNG, WebP, GIF, or AVIF.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setReverseError("Images must be 10 MB or smaller.");
      return;
    }
    if (!saucenaoReady && provider === "saucenao") setProvider("iqdb");

    const previous = previewRef.current;
    const url = URL.createObjectURL(file);
    previewRef.current = url;
    setPreviewUrl(url);
    setReverseFile(file);
    setReverseResults([]);
    setReverseNote(null);
    setReverseError(null);
    if (previous) window.setTimeout(() => URL.revokeObjectURL(previous), 300);
  }

  function removeReverseFile() {
    const current = previewRef.current;
    previewRef.current = null;
    setPreviewUrl(null);
    setReverseFile(null);
    setReverseResults([]);
    setReverseNote(null);
    setReverseError(null);
    if (current) window.setTimeout(() => URL.revokeObjectURL(current), 300);
  }

  function chooseProvider(next: Provider) {
    if (next === "saucenao" && !saucenaoReady) return;
    setProvider(next);
    setReverseResults([]);
    setReverseNote(null);
    setReverseError(null);
  }

  async function runReverseSearch() {
    if (!reverseFile || reverseLoading) return;
    setReverseError(null);
    setReverseResults([]);
    setReverseNote(null);
    setReverseLoading(true);
    setReverseStatus("Preparing your image…");

    try {
      const prepared = await prepareSearchImage(reverseFile);
      if (!mountedRef.current) return;
      setReverseStatus("Sending one image…");

      const form = new FormData();
      form.append("file", prepared, prepared.name);
      form.append("provider", provider);

      const response = await fetch("/api/reverse-search", {
        method: "POST",
        body: form,
      });
      const data = (await response.json().catch(() => null)) as {
        results?: ReverseResult[];
        note?: string;
        error?: string;
      } | null;

      if (!response.ok) {
        throw new Error(data?.error || "The reverse-image search failed.");
      }
      if (!mountedRef.current) return;

      setReverseResults(Array.isArray(data?.results) ? data.results : []);
      setReverseNote(data?.note ?? null);
    } catch (cause) {
      if (mountedRef.current) {
        setReverseError(
          cause instanceof Error
            ? cause.message
            : "The reverse-image search failed. Try again.",
        );
      }
    } finally {
      if (mountedRef.current) {
        setReverseLoading(false);
        setReverseStatus("");
      }
    }
  }

  function lookupPixiv(id: string) {
    setMode("id");
    setIdInput(id);
    setIdNotice(null);
    setIdError(null);
    window.requestAnimationFrame(() => {
      document
        .getElementById("pixiv-finder")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    void searchByIds([id]);
  }

  const providerLabel = provider === "iqdb" ? "IQDB" : "SauceNAO";
  const idCount = parseIds(idInput).ids.length;

  return (
    <div id="pixiv-finder" className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Pixiv Finder mode"
            className="grid w-full grid-cols-2 rounded-full border border-line bg-surface p-1 sm:inline-flex sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "id"}
              aria-controls="pixiv-id-panel"
              onClick={() => setMode("id")}
              className={cn(
                "inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-[11px] font-medium transition-colors",
                mode === "id"
                  ? "bg-ink text-paper"
                  : "text-muted hover:text-ink",
              )}
            >
              <Search className="size-3.5" />
              By artwork ID
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "reverse"}
              aria-controls="pixiv-reverse-panel"
              onClick={() => setMode("reverse")}
              className={cn(
                "inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-[11px] font-medium transition-colors",
                mode === "reverse"
                  ? "bg-ink text-paper"
                  : "text-muted hover:text-ink",
              )}
            >
              <ScanSearch className="size-3.5" />
              Reverse image
            </button>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 font-mono text-[8.5px] uppercase tracking-[0.1em] text-muted">
            <span className="size-1.5 rounded-full bg-accent" />
            Network on request
          </span>
        </div>

        {mode === "id" ? (
          <section
            id="pixiv-id-panel"
            role="tabpanel"
            aria-label="Pixiv artwork ID lookup"
            className="space-y-5"
          >
            <div className="rounded-[1.6rem] border border-line bg-surface p-5 shadow-paper sm:p-6">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-paper text-accent">
                  <Search className="size-4" />
                </span>
                <div>
                  <p className="eyebrow text-muted">Artwork lookup</p>
                  <h2 className="mt-1.5 text-[18px] font-medium tracking-[-0.035em]">
                    Paste an ID or a Pixiv link.
                  </h2>
                  <p className="mt-1.5 max-w-[500px] text-[12px] leading-relaxed text-muted">
                    We ask Pixiv&apos;s public artwork endpoint for the title, artist,
                    tags, and stats. Up to six at a time.
                  </p>
                </div>
              </div>

              <form onSubmit={submitIds} className="mt-5">
                <label htmlFor="pixiv-ids" className="text-[10.5px] font-medium text-ink-soft">
                  Artwork IDs or URLs
                </label>
                <textarea
                  id="pixiv-ids"
                  rows={2}
                  value={idInput}
                  onChange={(event) => {
                    setIdInput(event.target.value);
                    setIdError(null);
                    setIdNotice(null);
                  }}
                  placeholder="10000000, 117086935 or https://www.pixiv.net/artworks/…"
                  className="mt-1.5 w-full resize-y rounded-xl border border-line bg-paper/50 px-3 py-2.5 font-mono text-[11.5px] leading-relaxed text-ink outline-none transition-colors placeholder:font-sans placeholder:text-muted focus:border-line-strong focus:bg-surface"
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] text-muted">
                    Numeric IDs or artwork URLs · max {MAX_IDS}
                  </p>
                  <span className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">
                    {idCount > 0 ? `${idCount} ${idCount === 1 ? "ID" : "IDs"}` : "No IDs yet"}
                  </span>
                </div>

                {idError ? (
                  <p
                    role="alert"
                    className="mt-3 flex items-start gap-2 rounded-lg border border-accent/20 bg-accent-soft/55 px-3 py-2.5 text-[11.5px] leading-relaxed text-accent-dark"
                  >
                    <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                    {idError}
                  </p>
                ) : null}
                {idNotice ? (
                  <p className="mt-3 flex items-start gap-2 rounded-lg border border-line bg-paper/60 px-3 py-2.5 text-[11px] leading-relaxed text-muted">
                    <Info className="mt-0.5 size-3.5 shrink-0 text-accent" />
                    {idNotice}
                  </p>
                ) : null}

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={idLoading || !idInput.trim()}
                    className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-accent-dark disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {idLoading ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Search className="size-3.5" />
                    )}
                    {idLoading ? "Looking up…" : "Look up artwork"}
                  </button>
                  {idInput ? (
                    <button
                      type="button"
                      onClick={() => {
                        setIdInput("");
                        setIdResults([]);
                        setIdErrors([]);
                        setIdError(null);
                        setIdNotice(null);
                      }}
                      className="rounded-full border border-line bg-surface px-3 py-2.5 text-[10.5px] font-medium text-muted transition-colors hover:text-ink"
                    >
                      Clear
                    </button>
                  ) : null}
                  <span className="ml-auto inline-flex items-center gap-1.5 text-[10px] text-muted">
                    <LockKeyhole className="size-3" />
                    ID only — no image
                  </span>
                </div>
              </form>
            </div>

            {idResults.length ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="eyebrow text-muted">Artwork</p>
                    <h2 className="mt-1 text-[16px] font-medium tracking-[-0.025em]">
                      {`${idResults.length} ${idResults.length === 1 ? "result" : "results"}`}
                    </h2>
                  </div>
                  <span className="rounded-full border border-line bg-surface px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.08em] text-muted">
                    pixiv.net
                  </span>
                </div>
                {idResults.map((artwork) => (
                  <PixivArtworkCard
                    key={artwork.id}
                    artwork={artwork}
                    revealed={revealedIds.has(artwork.id)}
                    onToggleReveal={() => toggleReveal(artwork.id)}
                  />
                ))}
              </div>
            ) : null}

            {idErrors.length ? (
              <div className="space-y-2">
                {idErrors.map((item) => (
                  <div
                    key={item.id}
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-accent/20 bg-accent-soft/40 px-3.5 py-3 text-[11.5px] leading-relaxed text-accent-dark"
                  >
                    <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                    <p>
                      <span className="font-mono text-[10px]">#{item.id}</span>{" "}
                      {item.message}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}

            {!idResults.length && !idErrors.length && !idLoading ? (
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  { icon: Search, title: "Paste an ID", body: "Numeric or a full artwork URL." },
                  { icon: Sparkles, title: "Pixiv answers", body: "Title, artist, tags, and stats." },
                  { icon: ArrowUpRight, title: "Open the source", body: "Jump straight to the artwork." },
                ].map((step) => (
                  <div key={step.title} className="rounded-xl border border-line bg-surface/55 p-4">
                    <step.icon className="size-3.5 text-accent" />
                    <p className="mt-2.5 text-[12px] font-medium">{step.title}</p>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-muted">{step.body}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        ) : (
          <section
            id="pixiv-reverse-panel"
            role="tabpanel"
            aria-label="Reverse image search"
            className="space-y-5"
          >
            {!reverseFile ? (
              <FileDrop
                accept={ACCEPT_IMAGE}
                title="Drop an image here"
                activeTitle="Drop the image"
                prompt={
                  <>
                    or choose a <span className="font-medium text-accent">JPG, PNG, WebP, or GIF</span>{" "}
                    from your device. Up to 10 MB.
                  </>
                }
                note="One image at a time · sent only when you search"
                icon={<ImageIcon className="size-5" strokeWidth={1.7} />}
                onFiles={(files) => {
                  const file = files[0];
                  if (file) loadReverseFile(file);
                }}
              />
            ) : (
              <div className="overflow-hidden rounded-[1.5rem] border border-line bg-surface shadow-paper">
                <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
                  <div className="min-w-0">
                    <p className="eyebrow text-muted">Source image</p>
                    <p className="mt-1 truncate text-[12px] font-medium">{reverseFile.name}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => replaceInputRef.current?.click()}
                      disabled={reverseLoading}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[10.5px] font-medium text-muted transition-colors hover:bg-paper hover:text-ink disabled:opacity-50"
                    >
                      <Upload className="size-3.5" />
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={removeReverseFile}
                      disabled={reverseLoading}
                      aria-label="Remove image"
                      className="grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-accent-soft hover:text-accent-dark disabled:opacity-40"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                  <input
                    ref={replaceInputRef}
                    type="file"
                    accept={ACCEPT_IMAGE}
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) loadReverseFile(file);
                    }}
                  />
                </div>

                <div className="grid place-items-center bg-ink/95 p-3">
                  {previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={previewUrl}
                      alt="Image selected for reverse search"
                      className="max-h-[380px] w-auto max-w-full rounded-lg object-contain"
                    />
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-paper/40 px-4 py-3 text-[10px] text-muted">
                  <span>{reverseFile.type || "image"} · {formatBytes(reverseFile.size)}</span>
                  <span className="font-mono text-[8px] uppercase tracking-[0.08em]">
                    Not sent yet
                  </span>
                </div>
              </div>
            )}

            <div className="rounded-[1.4rem] border border-line bg-surface p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] font-medium text-ink">Search provider</p>
                <span className="font-mono text-[8px] uppercase tracking-[0.08em] text-muted">
                  {saucenaoReady === null ? "Checking…" : "Ready"}
                </span>
              </div>
              <div
                role="radiogroup"
                aria-label="Reverse image search provider"
                className="mt-2.5 grid gap-2 sm:grid-cols-2"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={provider === "iqdb"}
                  onClick={() => chooseProvider("iqdb")}
                  className={cn(
                    "rounded-xl border p-3 text-left transition-colors",
                    provider === "iqdb"
                      ? "border-ink bg-ink text-paper"
                      : "border-line bg-paper/50 text-ink hover:border-line-strong",
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-[11.5px] font-semibold">IQDB</span>
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.06em]",
                        provider === "iqdb"
                          ? "bg-lime text-forest"
                          : "bg-lime/60 text-forest",
                      )}
                    >
                      Keyless
                    </span>
                  </span>
                  <span
                    className={cn(
                      "mt-1.5 block text-[10px] leading-relaxed",
                      provider === "iqdb" ? "text-paper/55" : "text-muted",
                    )}
                  >
                    Anime-image boards. Can queue for up to a minute.
                  </span>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={provider === "saucenao"}
                  onClick={() => chooseProvider("saucenao")}
                  disabled={!saucenaoReady}
                  className={cn(
                    "rounded-xl border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-55",
                    provider === "saucenao"
                      ? "border-ink bg-ink text-paper"
                      : "border-line bg-paper/50 text-ink hover:border-line-strong",
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-[11.5px] font-semibold">SauceNAO</span>
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.06em]",
                        saucenaoReady
                          ? "bg-lime text-forest"
                          : "bg-paper-deep text-muted",
                      )}
                    >
                      {saucenaoReady ? "Key found" : "Needs key"}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "mt-1.5 block text-[10px] leading-relaxed",
                      provider === "saucenao" ? "text-paper/55" : "text-muted",
                    )}
                  >
                    {saucenaoReady
                      ? "Broader index with source links."
                      : "Set SAUCENAO_API_KEY on the server to enable."}
                  </span>
                </button>
              </div>

              {reverseFile ? (
                <button
                  type="button"
                  onClick={() => void runReverseSearch()}
                  disabled={reverseLoading}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-4 py-3 text-[12px] font-semibold text-white transition-colors hover:bg-accent-dark disabled:cursor-wait disabled:opacity-70"
                >
                  {reverseLoading ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <ScanSearch className="size-4" />
                  )}
                  {reverseLoading ? `Searching ${providerLabel}…` : `Search with ${providerLabel}`}
                </button>
              ) : null}
            </div>

            {reverseLoading ? (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl border border-line bg-surface px-4 py-3.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-[11.5px] font-medium text-ink">
                    <Loader2 className="size-3.5 animate-spin text-accent" />
                    {reverseStatus || `Contacting ${providerLabel}…`}
                  </span>
                  <span className="font-mono text-[9px] text-muted">
                    {String(Math.floor(reverseElapsed / 60)).padStart(2, "0")}:
                    {String(reverseElapsed % 60).padStart(2, "0")}
                  </span>
                </div>
                <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
                  IQDB can queue requests. Up to a minute is normal; keep this tab open.
                </p>
              </div>
            ) : null}

            {reverseError ? (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-accent/20 bg-accent-soft/55 px-4 py-3.5 text-[11.5px] leading-relaxed text-accent-dark"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-accent" />
                <p className="flex-1">{reverseError}</p>
                <button
                  type="button"
                  onClick={() => setReverseError(null)}
                  aria-label="Dismiss error"
                  className="grid size-6 shrink-0 place-items-center rounded-full transition-colors hover:bg-accent/10"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ) : null}

            {reverseResults.length ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="eyebrow text-muted">Matches</p>
                    <h2 className="mt-1 text-[16px] font-medium tracking-[-0.025em]">
                      {`${reverseResults.length} ${reverseResults.length === 1 ? "result" : "results"}`}
                    </h2>
                  </div>
                  <span className="rounded-full border border-line bg-surface px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.08em] text-muted">
                    {providerLabel}
                  </span>
                </div>

                {reverseNote ? (
                  <p className="flex items-start gap-2 text-[10.5px] leading-relaxed text-muted">
                    <Info className="mt-0.5 size-3.5 shrink-0 text-accent" />
                    {reverseNote}
                  </p>
                ) : null}

                <div className="space-y-2.5">
                  {reverseResults.map((result) => (
                    <article
                      key={result.id}
                      className="rounded-[1.25rem] border border-line bg-surface p-4 shadow-paper"
                    >
                      <div className="flex items-start gap-3">
                        <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-paper">
                          {result.thumbnail ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={result.thumbnail}
                              alt=""
                              className="size-6 object-contain"
                              loading="lazy"
                            />
                          ) : (
                            <Images className="size-4 text-muted" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-accent">
                              {result.service}
                            </span>
                            {result.nsfw ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.06em] text-accent-dark">
                                <ShieldAlert className="size-2.5" />
                                Adult
                              </span>
                            ) : null}
                            {result.rating ? (
                              <span className="font-mono text-[8px] uppercase tracking-[0.06em] text-muted">
                                {result.rating}
                              </span>
                            ) : null}
                          </div>
                          <h3 className="mt-1 break-words text-[14px] font-medium leading-snug tracking-[-0.02em]">
                            {result.title}
                          </h3>
                          <p className="mt-0.5 truncate font-mono text-[8.5px] text-muted">
                            {hostLabel(result.url)}
                            {result.dimensions ? ` · ${result.dimensions}` : ""}
                          </p>
                        </div>
                        <span className="shrink-0 text-right">
                          <span className="block font-mono text-[15px] font-semibold leading-none text-ink">
                            {result.similarity}%
                          </span>
                          <span className="mt-1 block font-mono text-[7.5px] uppercase tracking-[0.08em] text-muted">
                            match
                          </span>
                        </span>
                      </div>

                      <SimilarityBar value={result.similarity} />

                      {result.tags.length ? (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {result.tags.slice(0, 8).map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full border border-line bg-paper/70 px-2 py-0.5 text-[9px] text-muted"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      ) : null}

                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                        <a
                          href={result.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-[9.5px] font-medium text-ink-soft transition-colors hover:border-line-strong"
                        >
                          Open source
                          <ArrowUpRight className="size-3" />
                        </a>
                        {result.pixivId ? (
                          <button
                            type="button"
                            onClick={() => lookupPixiv(result.pixivId!)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-lime px-3 py-1.5 text-[9.5px] font-semibold text-forest transition-colors hover:bg-lime-deep"
                          >
                            <Search className="size-3" />
                            Look up Pixiv #{result.pixivId}
                          </button>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ) : null}

            {!reverseResults.length && !reverseLoading && !reverseError && reverseFile ? (
              <div className="rounded-xl border border-dashed border-line bg-surface/45 px-4 py-5 text-center text-[11px] leading-relaxed text-muted">
                Pick a provider, then search. IQDB compares anime-image boards; SauceNAO
                needs a server API key.
              </div>
            ) : null}
          </section>
        )}

        <div className="flex items-start gap-3 rounded-xl border border-line bg-paper/40 p-4 text-[11px] leading-relaxed text-muted">
          <Info className="mt-0.5 size-3.5 shrink-0 text-accent" />
          <p>
            <span className="font-medium text-ink-soft">Network by design.</span> ID lookups
            send only the artwork ID to pixiv.net. Reverse searches send one prepared image to
            the provider you choose, only after you press search. Bench does not store either.
            Third-party services have their own retention rules.
          </p>
        </div>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-[92px]">
        <div className="overflow-hidden rounded-[1.6rem] border border-line bg-surface shadow-paper">
          <div className="flex items-center justify-between border-b border-line bg-paper/55 px-5 py-4">
            <div>
              <p className="eyebrow text-muted">Output</p>
              <h2 className="mt-1.5 text-[16px] font-medium tracking-[-0.025em]">
                How it works
              </h2>
            </div>
            <span className="grid size-9 place-items-center rounded-xl border border-line bg-surface text-accent">
              <ScanSearch className="size-4" />
            </span>
          </div>

          <div className="space-y-4 p-5">
            {mode === "id" ? (
              <>
                {[
                  {
                    number: "01",
                    title: "Paste the number",
                    body: "An artwork ID or a full pixiv.net/artworks URL works.",
                  },
                  {
                    number: "02",
                    title: "Pixiv answers",
                    body: "We read the public artwork endpoint. No login, no image.",
                  },
                  {
                    number: "03",
                    title: "Follow the source",
                    body: "Title, artist, tags, and stats link straight to Pixiv.",
                  },
                ].map((step) => (
                  <div key={step.number} className="flex gap-3">
                    <span className="font-mono text-[8.5px] text-accent">{step.number}</span>
                    <div>
                      <p className="text-[11.5px] font-medium">{step.title}</p>
                      <p className="mt-1 text-[10.5px] leading-relaxed text-muted">{step.body}</p>
                    </div>
                  </div>
                ))}
                <div className="rounded-xl border border-[#cdd8ef] bg-[#edf2fb] p-3.5">
                  <div className="flex items-center gap-2">
                    <Check className="size-3.5 text-forest" />
                    <p className="text-[10.5px] font-semibold text-forest">No account needed</p>
                  </div>
                  <p className="mt-1 text-[10px] leading-relaxed text-forest/75">
                    Private, deleted, or region-locked works may not resolve. Pixiv rate limits
                    can apply.
                  </p>
                </div>
              </>
            ) : (
              <>
                {[
                  {
                    number: "01",
                    title: "Prepare locally",
                    body: "Your image is resized to 1600px and flattened to JPEG in this tab.",
                  },
                  {
                    number: "02",
                    title: "Send one request",
                    body: "Nothing leaves until you press search. The chosen provider gets one image.",
                  },
                  {
                    number: "03",
                    title: "Compare the trail",
                    body: "Follow a match to its source, or jump back to a Pixiv ID.",
                  },
                ].map((step) => (
                  <div key={step.number} className="flex gap-3">
                    <span className="font-mono text-[8.5px] text-accent">{step.number}</span>
                    <div>
                      <p className="text-[11.5px] font-medium">{step.title}</p>
                      <p className="mt-1 text-[10.5px] leading-relaxed text-muted">{step.body}</p>
                    </div>
                  </div>
                ))}
                <div className="space-y-2 rounded-xl border border-line bg-paper/55 p-3.5">
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="flex items-center gap-1.5 text-ink-soft">
                      <span className="size-1.5 rounded-full bg-[#5f78ad]" />
                      IQDB
                    </span>
                    <span className="font-mono text-[8px] uppercase tracking-[0.08em] text-muted">
                      Keyless
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="flex items-center gap-1.5 text-ink-soft">
                      <span
                        className={cn(
                          "size-1.5 rounded-full",
                          saucenaoReady ? "bg-[#5f78ad]" : "bg-line-strong",
                        )}
                      />
                      SauceNAO
                    </span>
                    <span className="font-mono text-[8px] uppercase tracking-[0.08em] text-muted">
                      {saucenaoReady ? "Key found" : "No server key"}
                    </span>
                  </div>
                </div>
                <p className="flex items-start gap-2 text-[10px] leading-relaxed text-muted">
                  <Clock3 className="mt-0.5 size-3 shrink-0 text-accent" />
                  IQDB often queues. A search can take 30–75 seconds; that is normal.
                </p>
              </>
            )}
          </div>
        </div>

        <div className="rounded-[1.4rem] border border-line bg-surface p-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-3.5 text-forest" />
            <p className="text-[11px] font-semibold">Privacy, plainly</p>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-muted">
            Bench has no database and keeps no search history. The request goes through this
            app&apos;s server route to Pixiv, IQDB, or SauceNAO. Those services may log requests
            under their own policies.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="rounded-full border border-line bg-paper/60 px-2 py-1 font-mono text-[7.5px] uppercase tracking-[0.06em] text-muted">
              No account
            </span>
            <span className="rounded-full border border-line bg-paper/60 px-2 py-1 font-mono text-[7.5px] uppercase tracking-[0.06em] text-muted">
              No storage
            </span>
            <span className="rounded-full border border-line bg-paper/60 px-2 py-1 font-mono text-[7.5px] uppercase tracking-[0.06em] text-muted">
              Network on request
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
}
