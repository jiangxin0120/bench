import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  FileImage,
  Layers3,
  ListOrdered,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { ImageToPdfTool } from "@/components/image-to-pdf/image-to-pdf-tool";

export const metadata: Metadata = {
  title: "Image to PDF",
  description:
    "Combine images into one ordered PDF in your browser. Reorder pages, choose A4, Letter, or fit-to-image, and export privately — no uploads.",
};

export default function ImageToPdfPage() {
  return (
    <>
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
            <span className="text-ink-soft">Image to PDF</span>
          </nav>

          <div className="mt-8 grid gap-9 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <p className="eyebrow flex items-center gap-2 text-muted">
                <span className="text-accent">Tool 01</span>
                <span className="h-px w-6 bg-line-strong" />
                Images + PDF
              </p>
              <h1 className="mt-3 text-[clamp(2.7rem,6.5vw,4.8rem)] font-medium leading-[0.92] tracking-[-0.06em]">
                Image to PDF<span className="text-accent">.</span>
              </h1>
              <p className="mt-4 max-w-[560px] text-[14.5px] leading-relaxed text-muted">
                Drop your images, drag them into the exact order you want, and export one clean PDF.
                No uploads, no account, no detour.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[10.5px] font-medium text-ink-soft">
                  <ShieldCheck className="size-3.5 text-forest" />
                  Local-first
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[10.5px] font-medium text-ink-soft">
                  <ListOrdered className="size-3.5 text-accent" />
                  Order preserved
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[10.5px] font-medium text-ink-soft">
                  <Check className="size-3.5 text-forest" />
                  Free, always
                </span>
              </div>
            </div>

            <div className="hidden w-[260px] rounded-2xl border border-line bg-surface/85 p-4 shadow-paper backdrop-blur lg:block">
              <div className="flex items-center gap-2 border-b border-line pb-3">
                <span className="grid size-7 place-items-center rounded-lg bg-accent-soft text-accent">
                  <FileImage className="size-3.5" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold leading-tight">One tidy document</p>
                  <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">
                    Your order, exactly
                  </p>
                </div>
              </div>
              <div className="mt-3 space-y-2.5 text-[10.5px] text-muted">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2">
                    <Layers3 className="size-3.5" />
                    Page sizes
                  </span>
                  <span className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-ink-soft">
                    A4 · Letter · Fit
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2">
                    <FileImage className="size-3.5" />
                    Formats
                  </span>
                  <span className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-ink-soft">
                    JPG · PNG · WebP
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2">
                    <Sparkles className="size-3.5" />
                    Images per export
                  </span>
                  <span className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-ink-soft">
                    Up to 100
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="shell py-8 sm:py-10 lg:py-12">
        <ImageToPdfTool />
      </section>

      <section className="border-t border-line bg-surface/45">
        <div className="shell py-14 sm:py-16">
          <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr]">
            <div>
              <p className="eyebrow text-muted">Good to know</p>
              <h2 className="mt-3 text-[30px] font-medium leading-[1.05] tracking-[-0.045em]">
                A small tool with
                <br />
                few caveats.
              </h2>
              <p className="mt-4 max-w-[320px] text-[13px] leading-relaxed text-muted">
                Everything needed to make the PDF happens inside this tab. Here are the practical
                details.
              </p>
              <Link
                href="/tools"
                className="group mt-6 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2.5 text-[11.5px] font-medium text-ink transition-colors hover:border-line-strong"
              >
                <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" />
                Back to the workbench
              </Link>
            </div>

            <div className="divide-y divide-line border-y border-line">
              {[
                {
                  title: "Do my images get uploaded?",
                  body: "No. Images are read from your device into browser memory, converted to PDF pages locally, and discarded when you close or refresh the tab. There is no server-side step.",
                },
                {
                  title: "Can I put the pages in any order?",
                  body: "Yes. The order shown in the document list is the order in the PDF. Drag rows to reorder, or use the arrow buttons for precise, keyboard-friendly moves.",
                },
                {
                  title: "What happens to transparent images?",
                  body: "Transparent PNG, WebP, and GIF areas are flattened onto a white background so the PDF looks the same everywhere. Animated images use their first frame.",
                },
                {
                  title: "Which page size should I choose?",
                  body: "A4 is a safe default for printing almost anywhere. Letter is standard in the US. Fit to image makes each PDF page match the shape of its photo with minimal empty space.",
                },
                {
                  title: "Is there a limit?",
                  body: "The tool accepts up to 100 images per export, each resized to a maximum long edge of 3200px for a balance of quality and file size.",
                },
              ].map((item, index) => (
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
    </>
  );
}
