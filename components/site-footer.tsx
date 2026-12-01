import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-paper">
      <div className="shell py-14">
        <div className="grid gap-10 md:grid-cols-[1.4fr_0.6fr_0.6fr]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 grid-cols-2 gap-[3px] rounded-[10px] bg-ink p-[6px]">
                <span className="rounded-[2px] bg-paper" />
                <span className="rounded-[2px] bg-accent" />
                <span className="rounded-[2px] bg-paper/65" />
                <span className="rounded-[2px] bg-paper/35" />
              </span>
              <span className="text-[20px] font-semibold tracking-[-0.055em]">
                bench<span className="text-accent">.</span>
              </span>
            </div>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
              Small, focused tools for the files that get in the way. Local by default, and quiet
              about it.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              <span className="size-1.5 rounded-full bg-[#5f78ad]" />
              Local by default.
            </div>
          </div>

          <div>
            <p className="eyebrow text-muted">Navigate</p>
            <div className="mt-4 flex flex-col gap-2.5 text-sm">
              <Link href="/" className="w-fit text-ink-soft transition-colors hover:text-accent">
                Home
              </Link>
              <Link href="/dashboard" className="w-fit text-ink-soft transition-colors hover:text-accent">
                Dashboard
              </Link>
              <Link href="/tools" className="w-fit text-ink-soft transition-colors hover:text-accent">
                Workbench
              </Link>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2.5 text-sm">
              <Link
                href="/tools/image-to-pdf"
                className="w-fit text-ink-soft transition-colors hover:text-accent"
              >
                Image to PDF
              </Link>
              <Link
                href="/tools/docx-to-pdf"
                className="w-fit text-ink-soft transition-colors hover:text-accent"
              >
                Word to PDF
              </Link>
              <Link
                href="/tools/pdf-to-docx"
                className="w-fit text-ink-soft transition-colors hover:text-accent"
              >
                PDF to Word
              </Link>
              <Link
                href="/tools/pdf-to-images"
                className="w-fit text-ink-soft transition-colors hover:text-accent"
              >
                PDF to Images
              </Link>
              <Link
                href="/tools/pdf-merge"
                className="w-fit text-ink-soft transition-colors hover:text-accent"
              >
                PDF Merge
              </Link>
              <Link
                href="/tools/batch-resize"
                className="w-fit text-ink-soft transition-colors hover:text-accent"
              >
                Batch Resize
              </Link>
              <Link
                href="/tools/text-cleanup"
                className="w-fit text-ink-soft transition-colors hover:text-accent"
              >
                Text Cleanup
              </Link>
              <Link
                href="/tools/video-to-gif"
                className="w-fit text-ink-soft transition-colors hover:text-accent"
              >
                Video Converter
              </Link>
              <Link
                href="/tools/pixiv-finder"
                className="w-fit text-ink-soft transition-colors hover:text-accent"
              >
                Pixiv Finder
              </Link>
            </div>
          </div>

          <div>
            <p className="eyebrow text-muted">The fine print</p>
            <div className="mt-4 flex flex-col gap-2.5 text-sm">
              <Link href="/#why" className="w-fit text-ink-soft transition-colors hover:text-accent">
                Our approach
              </Link>
              <span className="text-muted">Free to use</span>
              <span className="text-muted">No account needed</span>
              <span className="text-muted">Network only on request</span>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col justify-between gap-4 border-t border-line pt-6 text-xs text-muted sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Bench. Made for the small stuff.</p>
          <Link
            href="/dashboard"
            className="group inline-flex w-fit items-center gap-1.5 font-medium text-ink-soft transition-colors hover:text-accent"
          >
            Open dashboard
            <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </footer>
  );
}
