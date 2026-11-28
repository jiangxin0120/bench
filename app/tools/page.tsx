import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, CircleDot, ShieldCheck } from "lucide-react";
import { ToolCard } from "@/components/tool-card";
import { liveTools } from "@/lib/tools";

export const metadata: Metadata = {
  title: "The Workbench",
  description:
    "The full Bench tool collection — focused utilities for images, PDFs, text, video, and art lookups.",
};

export default function ToolsPage() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div className="grid-paper pointer-events-none absolute inset-0 opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="shell relative py-12 sm:py-16 lg:py-20">
          <Link
            href="/"
            className="group inline-flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.15em] text-muted transition-colors hover:text-ink"
          >
            <ArrowLeft className="size-3 transition-transform group-hover:-translate-x-0.5" />
            Back to the bench
          </Link>

          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_0.55fr] lg:items-end">
            <div>
              <p className="eyebrow flex items-center gap-2 text-muted">
                <span className="text-accent">The collection</span>
                <span className="h-px w-6 bg-line-strong" />
                09 live
              </p>
              <h1 className="mt-4 text-[clamp(3rem,7vw,5.4rem)] font-medium leading-[0.94] tracking-[-0.06em]">
                The workbench<span className="text-accent">.</span>
              </h1>
              <p className="mt-5 max-w-[520px] text-[15px] leading-relaxed text-muted">
                A short shelf of single-purpose tools. Most run entirely in your browser; Pixiv
                Finder goes online only when you ask it a question.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 lg:justify-end">
              <span className="flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-soft">
                <CircleDot className="size-3 text-[#5f78ad]" />
                9 available
              </span>
              <span className="flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted">
                <ShieldCheck className="size-3" />
                8 local · 1 online
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="shell py-16 sm:py-20">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-muted">Live now</p>
            <h2 className="mt-2.5 text-2xl font-medium tracking-[-0.04em]">Available tools</h2>
          </div>
          <span className="hidden font-mono text-[9.5px] uppercase tracking-[0.13em] text-muted sm:block">
            No account · Local by default
          </span>
        </div>

        <div className="grid gap-5">
          <ToolCard tool={liveTools[0]} featured />
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {liveTools.slice(1).map((tool) => (
            <ToolCard key={tool.slug} tool={tool} />
          ))}
        </div>

        <div className="mt-16 flex flex-col items-start justify-between gap-6 rounded-[1.8rem] border border-line bg-surface p-7 sm:flex-row sm:items-center sm:p-8">
          <div>
            <p className="text-[15px] font-medium tracking-[-0.02em]">Want the bird&apos;s-eye view?</p>
            <p className="mt-1 text-[13px] text-muted">
              Search all nine apps, filter by task, and launch the right one from a single screen.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="group inline-flex shrink-0 items-center gap-2 rounded-full bg-ink px-5 py-3 text-[13px] font-semibold text-paper transition-transform hover:-translate-y-0.5"
          >
            Open dashboard
            <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        </div>
      </section>
    </>
  );
}
