"use client";

import { useRef, useState, type DragEvent, type KeyboardEvent, type ReactNode } from "react";
import { Loader2, UploadCloud } from "lucide-react";
import { cn } from "@/lib/utils";

type FileDropProps = {
  accept: string;
  multiple?: boolean;
  disabled?: boolean;
  busy?: boolean;
  title: string;
  activeTitle?: string;
  prompt: ReactNode;
  note: string;
  icon?: ReactNode;
  onFiles: (files: File[]) => void;
};

export function FileDrop({
  accept,
  multiple = false,
  disabled = false,
  busy = false,
  title,
  activeTitle = "Drop it right here",
  prompt,
  note,
  icon,
  onFiles,
}: FileDropProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const blocked = disabled || busy;

  function openPicker() {
    if (!blocked) inputRef.current?.click();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openPicker();
    }
  }

  function handleDragEnter(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    dragDepth.current += 1;
    if (!blocked) setDragging(true);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  }

  function handleDragLeave() {
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    if (blocked) return;
    const files = Array.from(event.dataTransfer.files);
    if (files.length > 0) onFiles(multiple ? files : files.slice(0, 1));
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          if (files.length > 0) onFiles(multiple ? files : files.slice(0, 1));
          event.target.value = "";
        }}
      />

      <div
        role="button"
        tabIndex={blocked ? -1 : 0}
        aria-disabled={blocked}
        aria-label={title}
        onClick={openPicker}
        onKeyDown={handleKeyDown}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "relative overflow-hidden rounded-[1.6rem] border-2 border-dashed p-7 text-center transition-colors sm:p-9",
          dragging
            ? "border-accent bg-accent-soft/50"
            : "border-line-strong bg-surface/55 hover:border-line-strong hover:bg-surface",
          blocked ? "cursor-wait" : "cursor-pointer",
        )}
      >
        <div
          className={cn(
            "pointer-events-none absolute inset-0 dot-paper opacity-30 transition-opacity",
            dragging ? "opacity-50" : "",
          )}
        />
        <div className="relative">
          <span
            className={cn(
              "mx-auto grid size-14 place-items-center rounded-2xl border transition-colors",
              dragging
                ? "border-accent/30 bg-accent text-white"
                : "border-line bg-surface text-accent",
            )}
          >
            {busy ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              (icon ?? <UploadCloud className="size-5" strokeWidth={1.7} />)
            )}
          </span>

          <p className="mt-4 text-[16px] font-medium tracking-[-0.02em]">
            {busy ? "Reading your file…" : dragging ? activeTitle : title}
          </p>
          <p className="mx-auto mt-1.5 max-w-sm text-[12.5px] leading-relaxed text-muted">
            {prompt}
          </p>
          <p className="mt-4 font-mono text-[9px] uppercase tracking-[0.14em] text-muted/80">
            {note}
          </p>
        </div>
      </div>
    </>
  );
}
