"use client";

import { CheckCircle2, Download, X } from "lucide-react";
import { formatBytes } from "@/lib/utils";

export function DownloadCard({
  title = "File ready",
  name,
  size,
  href,
  onDismiss,
  buttonLabel = "Download again",
}: {
  title?: string;
  name: string;
  size?: number;
  href: string;
  onDismiss?: () => void;
  buttonLabel?: string;
}) {
  return (
    <div className="rounded-xl border border-[#cdd8ef] bg-[#edf2fb] p-3.5">
      <div className="flex items-start gap-2.5">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-forest" />
        <div className="min-w-0 flex-1">
          <p className="text-[11.5px] font-semibold text-forest">{title}</p>
          <p className="mt-0.5 truncate font-mono text-[9px] text-forest/65">
            {name}
            {typeof size === "number" ? ` · ${formatBytes(size)}` : ""}
          </p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <a
          href={href}
          download={name}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-forest px-3 py-2 text-[10.5px] font-semibold text-white transition-colors hover:bg-ink"
        >
          <Download className="size-3.5" />
          {buttonLabel}
        </a>
        {onDismiss ? (
          <button
            type="button"
            onClick={onDismiss}
            className="grid size-8 place-items-center rounded-lg border border-forest/15 text-forest/60 transition-colors hover:bg-forest/5 hover:text-forest"
            aria-label="Dismiss download"
          >
            <X className="size-3.5" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
