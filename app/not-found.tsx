import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <section className="shell flex min-h-[55vh] flex-col items-center justify-center py-20 text-center">
      <span className="grid size-14 place-items-center rounded-2xl border border-line bg-surface text-accent">
        <Compass className="size-5" />
      </span>
      <p className="eyebrow mt-6 text-muted">404 · Off the bench</p>
      <h1 className="mt-3 text-[clamp(2.4rem,5vw,4rem)] font-medium leading-[0.98] tracking-[-0.055em]">
        This page isn&apos;t
        <br />
        in the toolbox.
      </h1>
      <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
        The link may be old, or the tool may still be on the workbench. Either way, there is a tidy
        way back.
      </p>
      <Link
        href="/tools"
        className="group mt-7 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-[12.5px] font-semibold text-paper transition-colors hover:bg-forest"
      >
        <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
        Back to the workbench
      </Link>
    </section>
  );
}
