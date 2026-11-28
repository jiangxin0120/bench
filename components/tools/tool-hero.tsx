import type { ReactNode } from "react";
import Link from "next/link";

type Badge = { icon: ReactNode; label: string };
type Fact = { icon: ReactNode; label: string; value: string };

export function ToolHero({
  toolNumber,
  category,
  title,
  description,
  badges,
  facts,
  icon,
  factTitle,
  factCaption,
}: {
  toolNumber: string;
  category: string;
  title: string;
  description: string;
  badges: Badge[];
  facts: Fact[];
  icon: ReactNode;
  factTitle: string;
  factCaption: string;
}) {
  return (
    <section className="relative overflow-hidden border-b border-line">
      <div className="grid-paper pointer-events-none absolute inset-0 opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent_92%)]" />
      <div className="pointer-events-none absolute -right-24 top-0 size-72 rounded-full bg-lime/25 blur-3xl" />

      <div className="shell relative py-9 sm:py-12">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[10px] text-muted">
          <Link href="/" className="transition-colors hover:text-ink">
            Bench
          </Link>
          <span className="text-line-strong">/</span>
          <Link href="/tools" className="transition-colors hover:text-ink">
            Workbench
          </Link>
          <span className="text-line-strong">/</span>
          <span className="text-ink-soft">{title}</span>
        </nav>

        <div className="mt-8 grid gap-9 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="eyebrow flex items-center gap-2 text-muted">
              <span className="text-accent">{toolNumber}</span>
              <span className="h-px w-6 bg-line-strong" />
              {category}
            </p>
            <h1 className="mt-3 text-[clamp(2.7rem,6.5vw,4.8rem)] font-medium leading-[0.92] tracking-[-0.06em]">
              {title}
              <span className="text-accent">.</span>
            </h1>
            <p className="mt-4 max-w-[570px] text-[14.5px] leading-relaxed text-muted">
              {description}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              {badges.map((badge) => (
                <span
                  key={badge.label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[10.5px] font-medium text-ink-soft"
                >
                  {badge.icon}
                  {badge.label}
                </span>
              ))}
            </div>
          </div>

          <div className="hidden w-[260px] rounded-2xl border border-line bg-surface/85 p-4 shadow-paper backdrop-blur lg:block">
            <div className="flex items-center gap-2 border-b border-line pb-3">
              <span className="grid size-7 place-items-center rounded-lg bg-accent-soft text-accent">
                {icon}
              </span>
              <div>
                <p className="text-[11px] font-semibold leading-tight">{factTitle}</p>
                <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">
                  {factCaption}
                </p>
              </div>
            </div>
            <div className="mt-3 space-y-2.5 text-[10.5px] text-muted">
              {facts.map((fact) => (
                <div key={fact.label} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2">
                    {fact.icon}
                    {fact.label}
                  </span>
                  <span className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-ink-soft">
                    {fact.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
