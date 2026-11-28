import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export type FaqItem = { title: string; body: string };

export function ToolFaq({
  title,
  intro,
  items,
}: {
  title: ReactNode;
  intro: string;
  items: FaqItem[];
}) {
  return (
    <section className="border-t border-line bg-surface/45">
      <div className="shell py-14 sm:py-16">
        <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr]">
          <div>
            <p className="eyebrow text-muted">Good to know</p>
            <h2 className="mt-3 text-[30px] font-medium leading-[1.05] tracking-[-0.045em]">
              {title}
            </h2>
            <p className="mt-4 max-w-[320px] text-[13px] leading-relaxed text-muted">{intro}</p>
            <Link
              href="/tools"
              className="group mt-6 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2.5 text-[11.5px] font-medium text-ink transition-colors hover:border-line-strong"
            >
              <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" />
              Back to the workbench
            </Link>
          </div>

          <div className="divide-y divide-line border-y border-line">
            {items.map((item, index) => (
              <details key={item.title} className="group" open={index === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[13px] font-medium text-ink marker:hidden [&::-webkit-details-marker]:hidden">
                  {item.title}
                  <span className="grid size-6 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted transition-transform group-open:rotate-45">
                    <span className="relative block size-2.5">
                      <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-current" />
                      <span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-current" />
                    </span>
                  </span>
                </summary>
                <p className="max-w-[640px] pb-5 pr-8 text-[12.5px] leading-relaxed text-muted">
                  {item.body}
                </p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
