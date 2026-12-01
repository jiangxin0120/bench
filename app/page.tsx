import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  FileCheck2,
  Fingerprint,
  Gauge,
  Lock,
  MousePointer2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { HeroPreview } from "@/components/hero-preview";
import { ToolCard } from "@/components/tool-card";
import { liveTools } from "@/lib/tools";

export default function HomePage() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="grid-paper pointer-events-none absolute inset-x-0 top-0 h-[680px] opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent_90%)]" />
        <div className="pointer-events-none absolute -right-40 top-10 size-[520px] rounded-full bg-lime/20 blur-3xl" />
        <div className="pointer-events-none absolute -left-48 top-64 size-[420px] rounded-full bg-accent/[0.07] blur-3xl" />

        <div className="shell relative pb-16 pt-10 sm:pt-14 lg:pb-24 lg:pt-20">
          <div className="grid items-center gap-14 lg:grid-cols-[1.04fr_0.96fr] lg:gap-8 xl:gap-14">
            <div className="animate-fade-up max-w-[660px]">
              <Link
                href="/tools/pixiv-finder"
                className="group inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 py-1.5 pl-1.5 pr-3.5 text-[11.5px] font-medium text-ink-soft shadow-sm backdrop-blur transition-colors hover:border-line-strong"
              >
                <span className="rounded-full bg-ink px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.11em] text-paper">
                  New
                </span>
                Pixiv Finder is here.
                <ArrowRight className="size-3.5 text-muted transition-transform group-hover:translate-x-0.5" />
              </Link>

              <h1 className="hero-title mt-7 text-[clamp(3rem,6.1vw,5.45rem)] font-medium leading-[0.94] tracking-[-0.062em] text-ink">
                A tidy bench for{" "}
                <span className="relative whitespace-nowrap bg-[linear-gradient(transparent_59%,var(--color-lime)_59%,var(--color-lime)_93%,transparent_93%)] px-[0.03em]">
                  messy
                </span>{" "}
                little tasks.
              </h1>

              <p className="mt-6 max-w-[500px] text-[16px] leading-[1.7] text-muted sm:text-[17px]">
                A growing collection of sharp, single-purpose tools for the files in your way.
                Images into PDFs, Word both ways, pages rearranged, video into GIF or MP4, art
                found by ID or image — local by default, no sign-up.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/dashboard"
                  className="group inline-flex items-center justify-center gap-2 rounded-full bg-ink px-6 py-3.5 text-[13.5px] font-semibold text-paper shadow-paper transition-all hover:-translate-y-0.5 hover:bg-forest"
                >
                  Open the dashboard
                  <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </Link>
                <Link
                  href="/tools"
                  className="group inline-flex items-center justify-center gap-2 rounded-full border border-line-strong bg-transparent px-6 py-3.5 text-[13.5px] font-semibold text-ink transition-colors hover:bg-surface"
                >
                  Browse all nine tools
                  <ArrowRight className="size-4 text-muted transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2.5 text-[11.5px] text-muted">
                <span className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-forest" />
                  Free to use
                </span>
                <span className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-forest" />
                  No account
                </span>
                <span className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-forest" />
                  Local by default
                </span>
              </div>
            </div>

            <HeroPreview />
          </div>
        </div>
      </section>

      <div className="border-y border-line bg-surface/55">
        <div className="shell flex flex-wrap items-center justify-between gap-x-8 gap-y-4 py-4">
          <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted">
            Built for the in-between
          </span>
          <div className="flex flex-wrap items-center gap-x-7 gap-y-3 text-[11.5px] font-medium text-ink-soft">
            <span className="flex items-center gap-2">
              <Lock className="size-3.5 text-accent" />
              Local by default
            </span>
            <span className="flex items-center gap-2">
              <Gauge className="size-3.5 text-accent" />
              No queue, no waiting
            </span>
            <span className="flex items-center gap-2">
              <Fingerprint className="size-3.5 text-accent" />
              No tracking
            </span>
            <span className="flex items-center gap-2">
              <MousePointer2 className="size-3.5 text-accent" />
              Keyboard-friendly
            </span>
          </div>
        </div>
      </div>

      <section id="tools" className="shell scroll-mt-24 py-20 sm:py-24 lg:py-28">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="eyebrow flex items-center gap-2 text-muted">
              <span className="text-accent">01</span>
              <span className="h-px w-6 bg-line-strong" />
              The workbench
            </p>
            <h2 className="mt-4 text-[clamp(2.25rem,4.5vw,3.6rem)] font-medium leading-[1.02] tracking-[-0.055em]">
              Pick a tool.
              <br />
              <span className="text-muted">Get it done.</span>
            </h2>
          </div>
          <p className="max-w-[330px] text-sm leading-relaxed text-muted md:pb-1">
            One job per tool, built to disappear once the job is done. Nine tools, still small on
            purpose.
          </p>
        </div>

        <div className="mt-10">
          <ToolCard tool={liveTools[0]} featured />
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {liveTools.slice(1).map((tool) => (
            <ToolCard key={tool.slug} tool={tool} />
          ))}
        </div>

        <div className="mt-6 flex flex-col items-start justify-between gap-3 border-t border-line pt-5 text-[11.5px] text-muted sm:flex-row sm:items-center">
          <span className="flex items-center gap-2">
            <Sparkles className="size-3.5 text-accent" />
            Eight tools run entirely in your browser. Pixiv Finder reaches the network only when you
            press search.
          </span>
          <span className="font-mono text-[9.5px] uppercase tracking-[0.14em]">
            09 live · eight local
          </span>
        </div>
      </section>

      <section id="why" className="scroll-mt-20 bg-ink text-paper">
        <div className="shell py-20 sm:py-24 lg:py-28">
          <div className="grid gap-14 lg:grid-cols-[0.82fr_1.18fr] lg:gap-20">
            <div>
              <p className="eyebrow flex items-center gap-2 text-paper/45">
                <span className="text-lime">02</span>
                <span className="h-px w-6 bg-paper/20" />
                The point
              </p>
              <h2 className="mt-5 max-w-[440px] text-[clamp(2.35rem,4.5vw,3.7rem)] font-medium leading-[1.03] tracking-[-0.055em]">
                Less software.
                <br />
                More <span className="text-lime">done.</span>
              </h2>
              <p className="mt-6 max-w-[360px] text-[14.5px] leading-relaxed text-paper/55">
                File tools have a habit of becoming platforms. Bench is the opposite: a short shelf
                of tools that do exactly what their name says.
              </p>

              <div className="mt-10 hidden rounded-2xl border border-paper/10 bg-paper/[0.035] p-5 lg:block">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-full bg-lime text-ink">
                    <ShieldCheck className="size-4" />
                  </span>
                  <div>
                    <p className="text-[12px] font-medium text-paper">Your files stay yours.</p>
                    <p className="mt-0.5 text-[11px] text-paper/45">
                      Local processing is the default. Network only when you ask.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col">
              {[
                {
                  number: "01",
                  icon: Lock,
                  title: "Local by default",
                  body: "Your images, videos, Word documents, and PDFs are read, converted, and written inside your browser. Pixiv Finder is the deliberate exception: it sends a lookup only when you press search, and stores nothing.",
                },
                {
                  number: "02",
                  icon: FileCheck2,
                  title: "One job per tool",
                  body: "No sidebars full of settings you will never touch. Each tool opens, does its one thing well, and gets out of the way.",
                },
                {
                  number: "03",
                  icon: Gauge,
                  title: "Fast enough to forget",
                  body: "Instant previews, sensible defaults, and keyboard-friendly controls. The best utility is the one that takes less time than the workaround.",
                },
              ].map((item) => (
                <div
                  key={item.number}
                  className="group grid gap-4 border-t border-paper/10 py-7 first:border-t-0 first:pt-0 sm:grid-cols-[44px_1fr] sm:gap-6"
                >
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-paper/30">
                    {item.number}
                  </span>
                  <div>
                    <div className="flex items-center gap-3">
                      <item.icon className="size-4 text-lime" strokeWidth={1.6} />
                      <h3 className="text-[19px] font-medium tracking-[-0.025em]">{item.title}</h3>
                    </div>
                    <p className="mt-2.5 max-w-[520px] text-[13.5px] leading-relaxed text-paper/50">
                      {item.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative mt-16 overflow-hidden rounded-[1.8rem] bg-lime p-7 text-ink sm:mt-20 sm:p-10">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(31,44,70,0.16)_1px,transparent_1px)] [background-size:18px_18px] opacity-35" />
            <div className="relative flex flex-col justify-between gap-7 md:flex-row md:items-end">
              <div>
                <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-forest/60">
                  Ready when you are
                </p>
                <h3 className="mt-3 text-[clamp(1.9rem,3.5vw,2.8rem)] font-medium leading-[1.02] tracking-[-0.05em]">
                  Nine tools. One bench.
                </h3>
                <p className="mt-2.5 max-w-[450px] text-[13.5px] leading-relaxed text-forest/70">
                  Turn images and Word documents into PDFs, rearrange pages, resize a whole folder,
                  clean up a paste, turn a clip into a GIF or MP4, or trace an image back to Pixiv.
                  Local by
                  default, network only when you ask.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Link
                  href="/dashboard"
                  className="group inline-flex items-center justify-center gap-2 rounded-full bg-ink px-6 py-3.5 text-[13.5px] font-semibold text-paper transition-transform hover:-translate-y-0.5"
                >
                  Open dashboard
                  <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </Link>
                <Link
                  href="/tools"
                  className="inline-flex items-center justify-center rounded-full border border-forest/20 px-5 py-3.5 text-[13px] font-semibold text-forest transition-colors hover:bg-forest/5"
                >
                  Browse tools
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
