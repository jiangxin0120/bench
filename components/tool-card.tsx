import Link from "next/link";
import {
  ArrowUpRight,
  Clock3,
  FileText,
  Images,
  Layers3,
  Sparkles,
} from "lucide-react";
import type { Tool } from "@/lib/tools";
import { toolIconMap } from "@/lib/tool-icons";
import { cn } from "@/lib/utils";

const iconMap = toolIconMap;

function SourceThumb({
  className,
  icon: Icon,
  label,
}: {
  className: string;
  icon: typeof Images;
  label: string;
}) {
  return (
    <div className={cn("relative overflow-hidden rounded-lg", className)}>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_20%,rgba(255,255,255,0.55),transparent_42%)]" />
      <Icon className="absolute bottom-1.5 right-1.5 size-4 text-white/80" strokeWidth={1.4} />
      <span className="absolute left-1.5 top-1.5 rounded bg-black/25 px-1 py-0.5 font-mono text-[8px] text-white/90 backdrop-blur-sm">
        {label}
      </span>
    </div>
  );
}

function FeaturedVisual() {
  return (
    <div className="relative flex min-h-[280px] items-center justify-center overflow-hidden px-6 py-10 sm:min-h-[340px] lg:min-h-full lg:px-10">
      <div className="absolute left-1/2 top-1/2 size-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/20 blur-3xl" />
      <div className="absolute -right-10 -top-8 size-40 rounded-full border border-paper/10" />
      <div className="absolute -bottom-16 -left-10 size-56 rounded-full border border-paper/10" />

      <div className="relative w-full max-w-[310px]">
        <div className="absolute -inset-4 rotate-[4deg] rounded-[1.4rem] border border-paper/10 bg-paper/[0.04]" />
        <div className="relative -rotate-[2.5deg] rounded-[1.25rem] bg-surface p-4 text-ink shadow-float transition-transform duration-500 group-hover:rotate-0">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded-md bg-accent-soft text-accent">
                <FileText className="size-3.5" />
              </span>
              <div>
                <p className="text-[11px] font-semibold leading-tight">roadtrip.pdf</p>
                <p className="font-mono text-[8px] uppercase tracking-wider text-muted">
                  3 pages · A4
                </p>
              </div>
            </div>
            <span className="rounded-full bg-ink px-2 py-1 font-mono text-[8px] uppercase tracking-wider text-paper">
              PDF
            </span>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <SourceThumb label="01" icon={Sparkles} className="aspect-[4/3] bg-gradient-to-br from-[#9db1dc] via-[#7289bf] to-[#455d92]" />
            <SourceThumb label="02" icon={Layers3} className="aspect-[4/3] bg-gradient-to-br from-[#c4d0e9] via-[#92a2ca] to-[#566b9b]" />
            <SourceThumb label="03" icon={Images} className="aspect-[4/3] bg-gradient-to-br from-[#d6dff1] via-[#a4b5d8] to-[#6179a8]" />
          </div>

          <div className="mt-3 flex items-center gap-2 rounded-lg border border-line bg-paper/60 p-2">
            <span className="flex-1 truncate font-mono text-[9px] text-muted">roadtrip.pdf</span>
            <span className="rounded-md bg-accent px-2.5 py-1 text-[9px] font-semibold text-white">
              Create
            </span>
          </div>
        </div>

        <div className="absolute -bottom-5 -right-4 rotate-2 rounded-full border border-paper/15 bg-ink-soft/95 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-lime shadow-lg backdrop-blur">
          Order locked
        </div>
        <div className="absolute -left-5 -top-4 -rotate-3 rounded-full border border-line bg-paper px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-ink shadow-md">
          Local only
        </div>
      </div>
    </div>
  );
}

export function ToolCard({ tool, featured = false }: { tool: Tool; featured?: boolean }) {
  const Icon = iconMap[tool.icon];

  if (featured && tool.status === "live" && tool.href) {
    return (
      <Link
        href={tool.href}
        className="group relative block overflow-hidden rounded-[2rem] border border-ink bg-ink text-paper shadow-paper transition-transform duration-300 hover:-translate-y-1"
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.16)_1px,transparent_1px)] [background-size:18px_18px] opacity-45" />
        <div className="relative grid lg:grid-cols-[1.08fr_0.92fr]">
          <div className="flex flex-col p-7 sm:p-10 lg:p-12">
            <div className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-paper/50">
                <span className="size-1.5 rounded-full bg-lime" />
                01 / Live
              </span>
              <span className="rounded-full border border-paper/15 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-paper/60">
                New
              </span>
            </div>

            <div className="mt-8 flex size-12 items-center justify-center rounded-2xl border border-paper/10 bg-paper/[0.06] text-lime">
              <Icon className="size-5" />
            </div>

            <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.15em] text-paper/45">
              {tool.category}
            </p>
            <h3 className="mt-2 text-4xl font-medium tracking-[-0.05em] sm:text-5xl">{tool.name}</h3>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-paper/65">{tool.description}</p>

            <div className="mt-6 flex flex-wrap gap-2">
              {tool.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-paper/10 bg-paper/[0.04] px-3 py-1.5 text-[11px] text-paper/60"
                >
                  {tag}
                </span>
              ))}
            </div>

            <div className="mt-auto flex flex-wrap items-center gap-3 pt-8">
              <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-lime px-5 py-3 text-[13px] font-semibold text-ink transition-colors group-hover:bg-paper">
                Open the tool
                <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-paper/40">
                {tool.note}
              </span>
            </div>
          </div>

          <FeaturedVisual />
        </div>
      </Link>
    );
  }

  return (
    <article
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-[1.65rem] border border-line bg-surface p-6",
        tool.status === "live" ? "transition-all hover:-translate-y-1 hover:shadow-paper" : "opacity-[0.94]",
      )}
      aria-label={`${tool.name} — ${tool.status === "planned" ? "planned" : "available"}`}
    >
      <div className="flex items-start justify-between gap-4">
        <span className="grid size-11 place-items-center rounded-xl border border-line bg-paper text-ink-soft transition-colors group-hover:border-line-strong">
          <Icon className="size-4.5" strokeWidth={1.7} />
        </span>
        <span
          className={cn(
            "flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.13em]",
            tool.status === "live" ? "bg-lime text-forest" : "bg-paper-deep text-muted",
          )}
        >
          {tool.status === "planned" ? <Clock3 className="size-3" /> : null}
          {tool.status === "live" ? "Live" : "Soon"}
        </span>
      </div>

      <p className="mt-6 font-mono text-[9.5px] uppercase tracking-[0.15em] text-muted">
        {tool.category}
      </p>
      <h3 className="mt-2 text-[22px] font-medium tracking-[-0.035em]">{tool.name}</h3>
      <p className="mt-2.5 text-[13.5px] leading-relaxed text-muted">{tool.description}</p>

      <div className="mt-auto flex items-end justify-between gap-4 pt-6">
        <div className="flex flex-wrap gap-1.5">
          {tool.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-line bg-paper/60 px-2.5 py-1 text-[10px] text-muted"
            >
              {tag}
            </span>
          ))}
        </div>
        {tool.href ? (
          <Link
            href={tool.href}
            className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-paper transition-transform group-hover:rotate-45"
            aria-label={`Open ${tool.name}`}
          >
            <ArrowUpRight className="size-4" />
          </Link>
        ) : (
          <span className="grid size-9 shrink-0 place-items-center rounded-full border border-dashed border-line-strong text-muted/60">
            <Clock3 className="size-3.5" />
          </span>
        )}
      </div>
    </article>
  );
}
