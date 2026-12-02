"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Clapperboard,
  Film,
  Gauge,
  Info,
  Loader2,
  Play,
  Repeat2,
  Scissors,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { GIFEncoder, applyPalette, quantize } from "gifenc";
import { DownloadCard } from "@/components/tools/download-card";
import { FileDrop } from "@/components/tools/file-drop";
import { fileStem, sanitizeFilename, triggerDownload } from "@/lib/download";
import { cn, formatBytes } from "@/lib/utils";

type VideoInfo = {
  file: File;
  name: string;
  size: number;
  url: string;
  duration: number;
  width: number;
  height: number;
};

type OutputFormat = "gif" | "mp4";

type MediaResult = {
  kind: OutputFormat;
  name: string;
  size: number;
  url: string;
  width: number;
  height: number;
  frames?: number;
  duration?: number;
  poster?: string;
};

const MAX_FILE_SIZE = 200 * 1024 * 1024;
const MAX_GIF_DURATION = 20;
const MAX_FRAMES = 240;
const WIDTHS = [240, 360, 480] as const;
const FPS_OPTIONS = [8, 12, 15] as const;
const COLOR_OPTIONS = [128, 192, 256] as const;
const ACCEPT = "video/mp4,video/webm,video/quicktime,video/x-m4v,.mp4,.webm,.mov,.m4v";
const MP4_AUDIO_MIME = "video/mp4;codecs=avc1.42E01E,mp4a.40.2";
const MP4_VIDEO_MIME = "video/mp4;codecs=avc1.42E01E";

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function roundTenth(value: number) {
  return Math.round(value * 10) / 10;
}

function formatDuration(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "0:00";
  const minutes = Math.floor(value / 60);
  const seconds = Math.floor(value % 60);
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function formatTime(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "0:00";
  const totalTenths = Math.round(value * 10);
  const minutes = Math.floor(totalTenths / 600);
  const seconds = Math.floor((totalTenths % 600) / 10);
  const tenths = totalTenths % 10;
  return `${minutes}:${String(seconds).padStart(2, "0")}${tenths ? `.${tenths}` : ""}`;
}

function isVideo(file: File) {
  return (
    file.type.startsWith("video/") ||
    /\.(mp4|webm|mov|m4v)$/i.test(file.name)
  );
}

function describeVideoError(cause: unknown) {
  const message = cause instanceof Error ? cause.message : "";
  if (/decode|format|unsupported|not supported/i.test(message)) {
    return "Your browser could not decode this video. Try an MP4 encoded with H.264, or a WebM file.";
  }
  if (/metadata|duration|load/i.test(message)) {
    return "This video's metadata could not be read. Try another file.";
  }
  return "This video could not be read. Try another MP4, WebM, or MOV file.";
}

function describeMp4Error(cause: unknown) {
  const message = cause instanceof Error ? cause.message : "";
  if (/MediaRecorder|record|capture|supported/i.test(message)) {
    return "MP4 export is not supported in this browser. Try Chrome or Edge, or export a GIF instead.";
  }
  if (/play|gesture|allowed|permission/i.test(message)) {
    return "The browser blocked playback. Press Convert to MP4 again and keep this tab visible.";
  }
  return "MP4 export failed. Try a shorter clip or another WebM, MP4, or MOV file.";
}

function getMp4MimeType(stream: MediaStream) {
  const hasAudio = stream.getAudioTracks().length > 0;
  const candidates = hasAudio
    ? [MP4_AUDIO_MIME, "video/mp4"]
    : [MP4_VIDEO_MIME, "video/mp4"];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? null;
}

function waitForEvent(
  target: HTMLVideoElement,
  event: "loadedmetadata" | "loadeddata" | "seeked",
  timeout = 8000,
) {
  return new Promise<void>((resolve, reject) => {
    let timer = 0;
    const cleanup = () => {
      window.clearTimeout(timer);
      target.removeEventListener(event, onEvent);
      target.removeEventListener("error", onError);
    };
    const onEvent = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("Video decode failed."));
    };
    timer = window.setTimeout(() => {
      cleanup();
      reject(new Error("Video load timed out."));
    }, timeout);
    target.addEventListener(event, onEvent);
    target.addEventListener("error", onError);
  });
}

async function readVideo(file: File): Promise<Omit<VideoInfo, "file" | "name" | "size">> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "metadata";
  video.muted = true;
  video.playsInline = true;

  try {
    const metadata = waitForEvent(video, "loadedmetadata");
    video.src = url;
    video.load();
    await metadata;

    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!duration || !width || !height) {
      throw new Error("Video metadata is incomplete.");
    }

    return { url, duration, width, height };
  } catch (cause) {
    URL.revokeObjectURL(url);
    throw cause;
  } finally {
    video.removeAttribute("src");
    video.load();
  }
}

export function VideoConverterTool() {
  const [video, setVideo] = useState<VideoInfo | null>(null);
  const [isReading, setIsReading] = useState(false);
  const [isEncoding, setIsEncoding] = useState(false);
  const [filename, setFilename] = useState("bench-clip");
  const [format, setFormat] = useState<OutputFormat>("gif");
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(4);
  const [width, setWidth] = useState<(typeof WIDTHS)[number]>(360);
  const [fps, setFps] = useState<(typeof FPS_OPTIONS)[number]>(12);
  const [colors, setColors] = useState<(typeof COLOR_OPTIONS)[number]>(192);
  const [loop, setLoop] = useState(true);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [generated, setGenerated] = useState<MediaResult | null>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLVideoElement>(null);
  const videoUrlRef = useRef<string | null>(null);
  const resultUrlRef = useRef<string | null>(null);
  const mountedRef = useRef(true);

  const busy = isReading || isEncoding;
  const isMp4 = format === "mp4";

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    };
  }, []);

  const clipLength = Math.max(0, roundTenth(end - start));
  const estimatedFrames = Math.max(0, Math.ceil(clipLength * fps - 0.0001));
  const overFrameLimit = estimatedFrames > MAX_FRAMES;
  const overGifDuration = clipLength > MAX_GIF_DURATION;
  const gifLimitExceeded = overGifDuration || overFrameLimit;
  const outputHeight = video ? Math.max(2, Math.round((video.height / video.width) * width)) : 0;
  const sourceFormat = /\.webm$/i.test(video?.name ?? "") ? "WebM" : "Video";
  const formatLabel = `${sourceFormat} → ${format.toUpperCase()}`;
  const canEncode =
    Boolean(video) &&
    !busy &&
    clipLength > 0 &&
    (isMp4 || !gifLimitExceeded);
  const playerFacts = [
    { label: "Trim", value: "Seconds" },
    { label: "Format", value: format.toUpperCase() },
    { label: "Local", value: "Always" },
  ];

  function clearGenerated() {
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = null;
    }
    setGenerated(null);
  }

  async function loadVideo(file: File) {
    if (busy) return;

    if (!isVideo(file)) {
      setError("Choose a video file — MP4, WebM, or MOV.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError("That video is over 200 MB. Trim it first, then try again.");
      return;
    }

    setIsReading(true);
    setError(null);
    setProgress(0);
    setProgressLabel("Reading video…");
    clearGenerated();
    setGenerated(null);

    try {
      const metadata = await readVideo(file);
      if (!mountedRef.current) {
        URL.revokeObjectURL(metadata.url);
        return;
      }

      const previous = videoUrlRef.current;
      videoUrlRef.current = metadata.url;
      if (previous) window.setTimeout(() => URL.revokeObjectURL(previous), 500);

      const nextVideo: VideoInfo = {
        file,
        name: file.name,
        size: file.size,
        ...metadata,
      };
      setVideo(nextVideo);
      setStart(0);
      setEnd(roundTenth(Math.min(4, metadata.duration)));
      setFilename(fileStem(file.name) || "bench-clip");
    } catch (cause) {
      if (mountedRef.current) setError(describeVideoError(cause));
    } finally {
      if (mountedRef.current) {
        setIsReading(false);
        setProgressLabel("");
      }
    }
  }

  function removeVideo() {
    if (busy) return;
    const current = videoUrlRef.current;
    videoUrlRef.current = null;
    setVideo(null);
    setStart(0);
    setEnd(4);
    setError(null);
    clearGenerated();
    if (current) window.setTimeout(() => URL.revokeObjectURL(current), 300);
  }

  function usePlayhead(target: "start" | "end") {
    if (!video || !previewRef.current) return;
    const time = roundTenth(clamp(previewRef.current.currentTime, 0, video.duration));
    if (target === "start") {
      setStart(Math.min(time, Math.max(0, end - 0.1)));
    } else {
      setEnd(Math.max(time, Math.min(video.duration, start + 0.1)));
    }
  }

  function updateStart(value: number) {
    if (!video) return;
    setStart(clamp(roundTenth(value), 0, Math.max(0, end - 0.1)));
  }

  function updateEnd(value: number) {
    if (!video) return;
    setEnd(clamp(roundTenth(value), Math.min(video.duration, start + 0.1), video.duration));
  }

  async function encodeMp4() {
    if (!video || !canEncode || isEncoding) return;

    setError(null);
    setIsEncoding(true);
    setProgress(0);
    setProgressLabel("Preparing MP4…");
    clearGenerated();

    if (typeof MediaRecorder === "undefined") {
      setError(
        "MP4 export is not supported in this browser. Try Chrome or Edge, or export a GIF instead.",
      );
      setIsEncoding(false);
      return;
    }

    const source = document.createElement("video");
    source.preload = "auto";
    source.muted = true;
    source.volume = 0;
    source.playsInline = true;
    source.src = video.url;
    source.style.cssText =
      "position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0;pointer-events:none";
    document.body.appendChild(source);

    let stream: MediaStream | null = null;
    let recorder: MediaRecorder | null = null;
    let interval = 0;

    try {
      const metadata = waitForEvent(source, "loadedmetadata");
      source.load();
      await metadata;
      if (!source.videoWidth || !source.videoHeight) {
        throw new Error("Video decode failed.");
      }
      if (source.readyState < 2) {
        await waitForEvent(source, "loadeddata");
      }

      const firstFrame = Math.max(0.001, start);
      if (Math.abs(source.currentTime - firstFrame) > 0.001) {
        const seeked = waitForEvent(source, "seeked");
        source.currentTime = firstFrame;
        await seeked;
      }
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

      let poster: string | undefined;
      try {
        const posterCanvas = document.createElement("canvas");
        posterCanvas.width = source.videoWidth;
        posterCanvas.height = source.videoHeight;
        const posterContext = posterCanvas.getContext("2d");
        if (posterContext) {
          posterContext.drawImage(source, 0, 0);
          poster = posterCanvas.toDataURL("image/jpeg", 0.8);
        }
      } catch {
        // A poster is a nice fallback; recording can continue without it.
      }

      const capture = (
        source as HTMLVideoElement & { captureStream?: () => MediaStream }
      ).captureStream;
      if (typeof capture !== "function") {
        throw new Error("This browser cannot capture video for MP4 export.");
      }

      stream = capture.call(source);
      const mimeType = getMp4MimeType(stream);
      if (!mimeType) {
        throw new Error("This browser cannot record MP4.");
      }

      const chunks: BlobPart[] = [];
      recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 6_000_000,
        audioBitsPerSecond: 128_000,
      });
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };

      const recordingDone = new Promise<void>((resolve, reject) => {
        if (!recorder) {
          reject(new Error("The MP4 recorder could not start."));
          return;
        }
        recorder.onstop = () => resolve();
        recorder.onerror = () => reject(new Error("The MP4 recorder failed."));
      });

      recorder.start(250);
      await source.play();

      await new Promise<void>((resolve) => {
        const startedAt = performance.now();
        interval = window.setInterval(() => {
          if (!mountedRef.current) {
            window.clearInterval(interval);
            if (recorder && recorder.state !== "inactive") recorder.stop();
            resolve();
            return;
          }

          const percentage = Math.min(
            99,
            Math.max(0, Math.round(((source.currentTime - start) / Math.max(0.1, clipLength)) * 100)),
          );
          setProgress(percentage);

          if (source.ended || source.currentTime >= end - 0.03) {
            window.clearInterval(interval);
            if (recorder && recorder.state !== "inactive") recorder.stop();
            resolve();
            return;
          }

          if (performance.now() - startedAt > clipLength * 1000 + 12_000) {
            window.clearInterval(interval);
            if (recorder && recorder.state !== "inactive") recorder.stop();
            resolve();
          }
        }, 50);
      });

      setProgressLabel("Finishing MP4…");
      await recordingDone;
      const blob = new Blob(chunks, { type: "video/mp4" });
      if (!blob.size) {
        throw new Error("The MP4 recorder returned no data.");
      }

      const url = URL.createObjectURL(blob);
      const name = sanitizeFilename(filename, "mp4", "bench-clip");
      if (!mountedRef.current) {
        URL.revokeObjectURL(url);
        return;
      }

      const previous = resultUrlRef.current;
      resultUrlRef.current = url;
      if (previous) window.setTimeout(() => URL.revokeObjectURL(previous), 500);

      setGenerated({
        kind: "mp4",
        name,
        size: blob.size,
        url,
        width: video.width,
        height: video.height,
        duration: clipLength,
        poster,
      });
      setProgress(100);
      setProgressLabel("MP4 ready.");
      triggerDownload(url, name);
    } catch (cause) {
      if (mountedRef.current) setError(describeMp4Error(cause));
    } finally {
      window.clearInterval(interval);
      if (recorder && recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          // The recorder may already be stopping.
        }
      }
      if (stream) stream.getTracks().forEach((track) => track.stop());
      source.pause();
      source.removeAttribute("src");
      source.load();
      source.remove();
      if (mountedRef.current) setIsEncoding(false);
    }
  }

  async function encodeGif() {
    if (!video || !canEncode || isEncoding) return;

    setError(null);
    setIsEncoding(true);
    setProgress(0);
    setProgressLabel("Preparing frames…");
    clearGenerated();

    const source = document.createElement("video");
    source.preload = "auto";
    source.muted = true;
    source.playsInline = true;
    source.src = video.url;

    try {
      const metadata = waitForEvent(source, "loadedmetadata");
      source.load();
      await metadata;
      if (!source.videoWidth || !source.videoHeight) {
        throw new Error("Video decode failed.");
      }
      if (source.readyState < 2) {
        await waitForEvent(source, "loadeddata");
      }

      const frames = Math.max(1, Math.ceil(clipLength * fps - 0.0001));
      const gifWidth = width;
      const gifHeight = Math.max(2, Math.round((source.videoHeight / source.videoWidth) * gifWidth));
      const canvas = document.createElement("canvas");
      canvas.width = gifWidth;
      canvas.height = gifHeight;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Your browser could not create the GIF canvas.");

      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";

      const encoder = GIFEncoder();
      const frameDelay = Math.max(20, Math.round(1000 / fps));

      for (let index = 0; index < frames; index += 1) {
        if (!mountedRef.current) return;

        const time = clamp(start + index / fps, 0, Math.max(0, source.duration - 0.04));
        const seekTarget =
          index === 0 ? Math.max(time, Math.min(0.001, source.duration)) : time;
        if (index === 0 || Math.abs(source.currentTime - time) > 0.001) {
          const seeked = waitForEvent(source, "seeked");
          source.currentTime = seekTarget;
          await seeked;
          await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
        }

        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, gifWidth, gifHeight);
        context.drawImage(source, 0, 0, gifWidth, gifHeight);

        const frame = context.getImageData(0, 0, gifWidth, gifHeight).data;
        const palette = quantize(frame, colors, { format: "rgb565" });
        const indexed = applyPalette(frame, palette, "rgb565");

        encoder.writeFrame(indexed, gifWidth, gifHeight, {
          palette,
          delay: frameDelay,
          repeat: index === 0 ? (loop ? 0 : -1) : undefined,
        });

        const percentage = Math.round(((index + 1) / frames) * 100);
        setProgress(percentage);
        setProgressLabel(`Rendering frame ${index + 1} of ${frames}…`);
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }

      encoder.finish();
      const bytes = encoder.bytes();
      const buffer = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength,
      ) as ArrayBuffer;
      const blob = new Blob([buffer], { type: "image/gif" });
      const url = URL.createObjectURL(blob);
      const name = sanitizeFilename(filename, "gif", "bench-clip");

      if (!mountedRef.current) {
        URL.revokeObjectURL(url);
        return;
      }

      const previous = resultUrlRef.current;
      resultUrlRef.current = url;
      if (previous) window.setTimeout(() => URL.revokeObjectURL(previous), 500);

      setGenerated({
        kind: "gif",
        name,
        size: blob.size,
        url,
        width: gifWidth,
        height: gifHeight,
        frames,
      });
      setProgress(100);
      setProgressLabel("GIF ready.");
      triggerDownload(url, name);
    } catch (cause) {
      if (mountedRef.current) setError(describeVideoError(cause));
    } finally {
      source.removeAttribute("src");
      source.load();
      if (mountedRef.current) setIsEncoding(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-4">
        {video ? (
          <div className="overflow-hidden rounded-[1.6rem] border border-line bg-surface shadow-paper">
            <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3.5 sm:px-5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-accent-soft/50 text-accent">
                <Film className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-medium">{video.name}</p>
                <p className="mt-0.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">
                  {formatDuration(video.duration)} · {video.width}×{video.height} ·{" "}
                  {formatBytes(video.size)}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  ref={replaceInputRef}
                  type="file"
                  accept={ACCEPT}
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void loadVideo(file);
                  }}
                />
                <button
                  type="button"
                  onClick={() => replaceInputRef.current?.click()}
                  disabled={busy}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[10.5px] font-medium text-muted transition-colors hover:bg-paper hover:text-ink disabled:opacity-50"
                >
                  <Upload className="size-3.5" />
                  Replace
                </button>
                <button
                  type="button"
                  onClick={removeVideo}
                  disabled={busy}
                  aria-label="Remove video"
                  className="grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-accent-soft hover:text-accent-dark disabled:opacity-40"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>

            <div className="bg-ink/95 p-2 sm:p-3">
              <video
                ref={previewRef}
                src={video.url}
                controls
                playsInline
                preload="metadata"
                className="mx-auto max-h-[420px] w-full rounded-lg object-contain"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-paper/40 px-4 py-3 sm:px-5">
              <p className="flex items-center gap-2 font-mono text-[8.5px] uppercase tracking-[0.1em] text-muted">
                <Play className="size-3 text-accent" />
                Scrub the preview to pick a playhead
              </p>
              <span className="rounded-full border border-line bg-surface px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.08em] text-ink-soft">
                {formatDuration(video.duration)} source
              </span>
            </div>
          </div>
        ) : (
          <FileDrop
            accept={ACCEPT}
            multiple={false}
            disabled={isEncoding}
            busy={isReading}
            title="Drop a video here"
            activeTitle="Drop the clip"
            prompt={
              <>
                or choose an <span className="font-medium text-accent">MP4, WebM, or MOV</span> file
                from your device. GIF up to 20s; MP4 up to the full clip.
              </>
            }
            note="One video at a time · up to 200 MB · nothing leaves your browser"
            icon={<Clapperboard className="size-5" strokeWidth={1.7} />}
            onFiles={(files) => {
              const file = files[0];
              if (file) void loadVideo(file);
            }}
          />
        )}

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-accent/20 bg-accent-soft/55 px-4 py-3.5 text-[12.5px] leading-relaxed text-accent-dark"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-accent" />
            <p className="flex-1">{error}</p>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="grid size-6 shrink-0 place-items-center rounded-full transition-colors hover:bg-accent/10"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ) : null}

        {video ? (
          <div className="rounded-[1.4rem] border border-line bg-surface p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="eyebrow text-muted">Trim</p>
                <h2 className="mt-1.5 text-[15px] font-medium tracking-[-0.02em]">Clip window</h2>
              </div>
              <span className="rounded-full border border-line bg-paper/60 px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.08em] text-muted">
                {`${clipLength.toFixed(1)}s · ${isMp4 ? "MP4" : `${estimatedFrames} frames`}`}
              </span>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="gif-start" className="text-[10.5px] font-medium text-ink-soft">
                  Start
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="gif-start"
                    type="number"
                    min={0}
                    max={Math.max(0, end - 0.1)}
                    step={0.1}
                    value={start}
                    onChange={(event) => updateStart(Number(event.target.value))}
                    disabled={busy}
                    className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-paper/50 px-2.5 font-mono text-[11px] text-ink outline-none focus:border-line-strong focus:bg-surface disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => usePlayhead("start")}
                    disabled={busy}
                    className="shrink-0 rounded-lg border border-line bg-surface px-2.5 text-[9px] font-medium text-muted transition-colors hover:text-ink disabled:opacity-40"
                  >
                    Playhead
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="gif-end" className="text-[10.5px] font-medium text-ink-soft">
                  End
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="gif-end"
                    type="number"
                    min={Math.min(video.duration, start + 0.1)}
                    max={video.duration}
                    step={0.1}
                    value={end}
                    onChange={(event) => updateEnd(Number(event.target.value))}
                    disabled={busy}
                    className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-paper/50 px-2.5 font-mono text-[11px] text-ink outline-none focus:border-line-strong focus:bg-surface disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => usePlayhead("end")}
                    disabled={busy}
                    className="shrink-0 rounded-lg border border-line bg-surface px-2.5 text-[9px] font-medium text-muted transition-colors hover:text-ink disabled:opacity-40"
                  >
                    Playhead
                  </button>
                </div>
              </div>
            </div>

            <div className="relative mt-4 h-8 select-none">
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 overflow-hidden rounded-full bg-paper ring-1 ring-line"
              >
                <div
                  className="absolute inset-y-0 bg-lime"
                  style={{
                    left: `${(start / video.duration) * 100}%`,
                    width: `${Math.min(100, (clipLength / video.duration) * 100)}%`,
                  }}
                />
              </div>
              <input
                type="range"
                data-trim-handle="start"
                aria-label="Clip start"
                aria-valuetext={formatTime(start)}
                min={0}
                max={video.duration}
                step={0.1}
                value={start}
                onChange={(event) => updateStart(Number(event.target.value))}
                disabled={busy}
                className="trim-range trim-range-start absolute inset-0 z-20 w-full disabled:cursor-not-allowed disabled:opacity-50"
              />
              <input
                type="range"
                data-trim-handle="end"
                aria-label="Clip end"
                aria-valuetext={formatTime(end)}
                min={0}
                max={video.duration}
                step={0.1}
                value={end}
                onChange={(event) => updateEnd(Number(event.target.value))}
                disabled={busy}
                className="trim-range trim-range-end absolute inset-0 z-10 w-full disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>
            <div className="mt-2 flex justify-between font-mono text-[8px] uppercase tracking-[0.08em] text-muted">
              <span>0:00</span>
              <span className="px-2 text-[9px] normal-case tracking-normal text-muted/80">Drag handles</span>
              <span>{formatDuration(video.duration)}</span>
            </div>

            <p className="mt-3 flex items-start gap-2 text-[10.5px] leading-relaxed text-muted">
              <Scissors className="mt-0.5 size-3.5 shrink-0 text-accent" />
              {isMp4
                ? "MP4 keeps the original resolution and audio. The clip plays in real time while it records."
                : "GIFs have no audio. Keep clips short — long or high-FPS GIFs grow quickly."}
            </p>
          </div>
        ) : null}

        {isEncoding ? (
          <div
            className="rounded-xl border border-line bg-surface px-4 py-3.5"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-center justify-between gap-3 text-[11.5px]">
              <span className="flex items-center gap-2 font-medium text-ink">
                <Loader2 className="size-3.5 animate-spin text-accent" />
                {progressLabel || (isMp4 ? "Recording your MP4…" : "Building your GIF…")}
              </span>
              <span className="font-mono text-[9px] text-muted">{progress}%</span>
            </div>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-paper ring-1 ring-line">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        ) : null}

        {generated ? (
          <div className="rounded-[1.4rem] border border-line bg-surface p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="eyebrow text-muted">Preview</p>
                <h2 className="mt-1.5 text-[15px] font-medium tracking-[-0.02em]">
                  {generated.kind === "gif" ? "Your animated GIF" : "Your MP4 clip"}
                </h2>
              </div>
              <span className="rounded-full border border-[#cdd8ef] bg-[#edf2fb] px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.08em] text-forest">
                {generated.kind === "gif"
                  ? `${generated.frames} frames · ${generated.width}×${generated.height}`
                  : `${generated.duration?.toFixed(1)}s · ${generated.width}×${generated.height}`}
              </span>
            </div>
            <div className="mt-4 grid place-items-center rounded-xl border border-line bg-paper/50 p-3">
              {generated.kind === "gif" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={generated.url}
                  alt="Generated animated GIF preview"
                  className="max-h-[420px] w-auto max-w-full rounded-lg"
                />
              ) : (
                <video
                  src={generated.url}
                  poster={generated.poster}
                  controls
                  playsInline
                  preload="metadata"
                  className="max-h-[420px] w-full rounded-lg bg-ink"
                />
              )}
            </div>
            <p className="mt-3 flex items-center gap-2 text-[10.5px] text-muted">
              <Check className="size-3.5 text-forest" />
              Downloaded as {generated.name} · {formatBytes(generated.size)}
            </p>
          </div>
        ) : null}

        {!video ? (
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { number: "01", title: "Add a clip", body: "MP4, WebM, or MOV. It stays here." },
              { number: "02", title: "Trim and tune", body: "Pick a window and an output format." },
              { number: "03", title: "Export GIF or MP4", body: "One file, downloaded locally." },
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

        <div className="flex items-start gap-3 rounded-xl border border-line bg-paper/40 p-4 text-[11px] leading-relaxed text-muted">
          <Info className="mt-0.5 size-3.5 shrink-0 text-accent" />
          <p>
            Frames are read and encoded by your browser. Nothing is uploaded, and the video is
            discarded when you remove it or close the tab. GIFs are built frame by frame; MP4 is
            recorded in real time with your browser’s media recorder. Very long clips, huge frame
            counts, and unusual codecs can exceed what a browser can decode.
          </p>
        </div>
      </div>

      <aside className="lg:sticky lg:top-[92px]">
        <div className="overflow-hidden rounded-[1.6rem] border border-line bg-surface shadow-paper">
          <div className="flex items-center justify-between border-b border-line bg-paper/55 px-5 py-4">
            <div>
              <p className="eyebrow text-muted">Output</p>
              <h2 className="mt-1.5 text-[16px] font-medium tracking-[-0.025em]">
                {isMp4 ? "MP4 setup" : "GIF setup"}
              </h2>
            </div>
            <span className="grid size-9 place-items-center rounded-xl border border-line bg-surface text-accent">
              <Film className="size-4" />
            </span>
          </div>

          <div className="space-y-5 p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11.5px] font-medium text-ink">Output format</p>
                <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">
                  GIF or MP4
                </span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {(["gif", "mp4"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => {
                      setFormat(option);
                      clearGenerated();
                    }}
                    disabled={busy}
                    aria-pressed={format === option}
                    className={cn(
                      "rounded-lg border px-2 py-2.5 text-left transition-colors",
                      format === option
                        ? "border-ink bg-ink text-paper"
                        : "border-line bg-surface text-ink-soft hover:border-line-strong",
                    )}
                  >
                    <span className="block text-[11.5px] font-semibold uppercase">{option}</span>
                    <span
                      className={cn(
                        "mt-0.5 block text-[8px] leading-tight",
                        format === option ? "text-paper/60" : "text-muted",
                      )}
                    >
                      {option === "gif" ? "Looping image" : "Video + audio"}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="gif-filename" className="text-[11.5px] font-medium text-ink">
                File name
              </label>
              <div className="relative mt-2">
                <input
                  id="gif-filename"
                  type="text"
                  value={filename}
                  onChange={(event) => {
                    setFilename(event.target.value);
                    clearGenerated();
                  }}
                  disabled={busy}
                  maxLength={64}
                  placeholder="bench-clip"
                  className="h-10 w-full rounded-xl border border-line bg-paper/50 px-3 pr-14 text-[12px] text-ink outline-none transition-colors placeholder:text-muted focus:border-line-strong focus:bg-surface disabled:opacity-60"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                  {isMp4 ? ".mp4" : ".gif"}
                </span>
              </div>
            </div>

            {isMp4 ? (
              <div className="rounded-xl border border-line bg-paper/60 p-3.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[12px] font-medium">Original resolution</span>
                  <span className="rounded-full bg-surface px-2 py-1 font-mono text-[8px] uppercase tracking-[0.1em] text-muted ring-1 ring-line">
                    {video ? `${video.width}×${video.height}` : "Source"}
                  </span>
                </div>
                <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
                  Audio is kept when the source has it. MP4 records in real time, so keep this tab
                  visible while it works.
                </p>
              </div>
            ) : (
              <>
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11.5px] font-medium text-ink">Width</p>
                <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">
                  Auto height
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {WIDTHS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => {
                      setWidth(option);
                      clearGenerated();
                    }}
                    disabled={busy}
                    aria-pressed={width === option}
                    className={cn(
                      "rounded-lg border px-1 py-2.5 text-center transition-colors",
                      width === option
                        ? "border-ink bg-ink text-paper"
                        : "border-line bg-surface text-ink-soft hover:border-line-strong",
                    )}
                  >
                    <span className="block text-[11.5px] font-medium">{option}</span>
                    <span
                      className={cn(
                        "mt-0.5 block font-mono text-[7.5px] uppercase tracking-[0.08em]",
                        width === option ? "text-paper/55" : "text-muted",
                      )}
                    >
                      px
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11.5px] font-medium text-ink">Frame rate</p>
                <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">
                  FPS
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {FPS_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => {
                      setFps(option);
                      clearGenerated();
                    }}
                    disabled={busy}
                    aria-pressed={fps === option}
                    className={cn(
                      "h-9 rounded-lg border font-mono text-[10.5px] transition-colors",
                      fps === option
                        ? "border-ink bg-ink text-paper"
                        : "border-line bg-surface text-ink-soft hover:border-line-strong",
                    )}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11.5px] font-medium text-ink">Palette</p>
                <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">
                  Colors
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {COLOR_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => {
                      setColors(option);
                      clearGenerated();
                    }}
                    disabled={busy}
                    aria-pressed={colors === option}
                    className={cn(
                      "h-9 rounded-lg border font-mono text-[10.5px] transition-colors",
                      colors === option
                        ? "border-ink bg-ink text-paper"
                        : "border-line bg-surface text-ink-soft hover:border-line-strong",
                    )}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-paper/50 px-3.5 py-3">
              <span className="flex items-center gap-2 text-[11px] font-medium text-ink-soft">
                <Repeat2 className="size-3.5 text-accent" />
                Loop forever
              </span>
              <input
                type="checkbox"
                checked={loop}
                onChange={(event) => {
                  setLoop(event.target.checked);
                  clearGenerated();
                }}
                disabled={busy}
                className="peer sr-only"
              />
              <span className="relative h-5 w-9 rounded-full bg-line-strong transition-colors peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent/30 peer-disabled:opacity-50">
                <span
                  className={cn(
                    "absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-transform",
                    loop ? "translate-x-[18px]" : "translate-x-0.5",
                  )}
                />
              </span>
            </label>
              </>
            )}

            <div className="rounded-xl border border-line bg-paper/60 p-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-medium">
                  {!video
                    ? "No clip yet"
                    : isMp4
                      ? "Ready to convert"
                      : gifLimitExceeded
                        ? "Clip too long"
                        : "Ready to encode"}
                </span>
                <span className="rounded-full bg-surface px-2 py-1 font-mono text-[8px] uppercase tracking-[0.1em] text-muted ring-1 ring-line">
                  {video ? formatLabel : "GIF or MP4"}
                </span>
              </div>
              <div className="mt-2.5 flex items-baseline justify-between gap-3">
                <p className="text-[10.5px] leading-relaxed text-muted">
                  {!video
                    ? "Add a video to choose a clip."
                    : isMp4
                      ? `${clipLength.toFixed(1)}s at ${video.width}×${video.height}. Audio is kept when present.`
                      : gifLimitExceeded
                        ? overGifDuration
                          ? `GIF clips are limited to ${MAX_GIF_DURATION}s. Shorten the window or switch to MP4.`
                          : `Shorten the clip to ${Math.floor((MAX_FRAMES / fps) * 10) / 10}s or lower the FPS.`
                        : `${clipLength.toFixed(1)}s at ${fps} FPS · ${width}×${outputHeight}px.`}
                </p>
                <span
                  className={cn(
                    "shrink-0 font-mono text-[16px] tracking-[-0.04em]",
                    gifLimitExceeded ? "text-accent" : "text-ink",
                  )}
                >
                  {isMp4
                    ? `${clipLength.toFixed(1)}s`
                    : String(estimatedFrames).padStart(2, "0")}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void (isMp4 ? encodeMp4() : encodeGif())}
              disabled={!canEncode}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-accent-dark disabled:cursor-not-allowed disabled:bg-line disabled:text-muted"
            >
              {isEncoding ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  {isMp4 ? "Recording MP4…" : "Encoding GIF…"}
                </>
              ) : (
                <>
                  <Sparkles className="size-4" />
                  {isMp4 ? "Convert to MP4" : "Create GIF"}
                  {clipLength > 0 ? (
                    <span className="ml-0.5 rounded-full bg-white/20 px-1.5 py-0.5 font-mono text-[8.5px]">
                      {isMp4 ? `${clipLength.toFixed(1)}s` : estimatedFrames}
                    </span>
                  ) : null}
                </>
              )}
            </button>

            {generated ? (
              <DownloadCard
                title={generated.kind === "gif" ? "GIF ready" : "MP4 ready"}
                name={generated.name}
                size={generated.size}
                href={generated.url}
                onDismiss={clearGenerated}
                buttonLabel="Download again"
              />
            ) : (
              <p className="flex items-center justify-center gap-1.5 text-[10px] text-muted">
                <ShieldCheck className="size-3.5 text-forest" />
                Nothing is uploaded. Everything runs right here.
              </p>
            )}
          </div>

          <div className="border-t border-line bg-paper/30 px-5 py-3.5">
            <p className="flex items-start gap-2 text-[10px] leading-relaxed text-muted">
              <Gauge className="mt-0.5 size-3.5 shrink-0 text-accent" />
              {isMp4
                ? "MP4 has no 20-second cap. Recording is real time, so a long clip takes as long as it plays. Keep this tab visible."
                : "GIF is capped at 20 seconds and 240 frames. Longer clips need a lower FPS or a shorter window."}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-line bg-surface/60 p-3">
          {playerFacts.map((fact) => (
            <div key={fact.label} className="text-center">
              <p className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-muted">
                {fact.label}
              </p>
              <p className="mt-1 text-[10px] font-medium text-ink-soft">{fact.value}</p>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
