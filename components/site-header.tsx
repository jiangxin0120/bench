"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { LanguageToggle } from "@/lib/i18n/language-provider";

const links = [
  { href: "/tools/image-to-pdf", label: "Image to PDF" },
  { href: "/tools/docx-to-pdf", label: "Word to PDF" },
  { href: "/tools/pdf-to-docx", label: "PDF to Word" },
  { href: "/tools/pdf-to-images", label: "PDF to Images" },
  { href: "/tools/pdf-merge", label: "PDF Merge" },
  { href: "/tools/batch-resize", label: "Batch Resize" },
  { href: "/tools/text-cleanup", label: "Text Cleanup" },
  { href: "/tools/video-to-gif", label: "Video Converter" },
  { href: "/tools/pixiv-finder", label: "Pixiv Finder" },
];

const mobileLinks = [{ href: "/dashboard", label: "Dashboard" }, ...links];

function Wordmark() {
  return (
    <Link href="/" className="group flex items-center gap-2.5" aria-label="Bench home">
      <span className="grid size-9 grid-cols-2 gap-[3px] rounded-[11px] bg-ink p-[7px] transition-transform duration-300 group-hover:-rotate-3">
        <span className="rounded-[2px] bg-paper" />
        <span className="rounded-[2px] bg-accent" />
        <span className="rounded-[2px] bg-paper/65" />
        <span className="rounded-[2px] bg-paper/35" />
      </span>
      <span className="text-[21px] font-semibold tracking-[-0.055em] text-ink">
        bench<span className="text-accent">.</span>
      </span>
    </Link>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <header className="sticky top-0 z-50 border-b border-line/80 bg-paper/85 backdrop-blur-xl">
      <div className="shell flex h-[68px] items-center justify-between gap-6">
        <div className="flex items-center gap-8">
          <Wordmark />
          <nav className="hidden items-center gap-0 min-[1400px]:flex" aria-label="Main navigation">
            {links.map((link) => {
              const active = pathname === link.href || pathname.startsWith(`${link.href}/`);

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "whitespace-nowrap rounded-full px-1.5 py-2 text-[12.5px] font-medium transition-colors",
                    active ? "bg-paper-deep text-ink" : "text-muted hover:bg-paper-deep/70 hover:text-ink",
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden shrink-0 items-center gap-2.5 min-[1400px]:flex">
          <LanguageToggle />
          <span className="hidden items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.13em] text-muted min-[1580px]:flex">
            <span className="size-1.5 rounded-full bg-[#5f78ad]" />
            Local by default
          </span>
          <Link
            href="/dashboard"
            className="group flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-ink px-3.5 py-2.5 text-[12.5px] font-medium text-paper transition-colors hover:bg-forest"
          >
            Open dashboard
            <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        </div>

        <button
          type="button"
          className="grid size-10 place-items-center rounded-full border border-line bg-surface text-ink min-[1400px]:hidden"
          onClick={() => setOpen((value) => !value)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X className="size-4.5" /> : <Menu className="size-4.5" />}
        </button>
      </div>

      {open ? (
        <div className="border-t border-line bg-paper min-[1400px]:hidden">
          <nav className="shell flex max-h-[calc(100dvh-68px)] flex-col overflow-y-auto py-4" aria-label="Mobile navigation">
            {mobileLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="flex items-center justify-between border-b border-line/70 py-3.5 text-[15px] font-medium last:border-0"
              >
                {link.label}
                <ArrowUpRight className="size-4 text-muted" />
              </Link>
            ))}
            <LanguageToggle variant="full" />
            <Link
              href="/dashboard"
              className="mt-4 rounded-full bg-ink px-4 py-3 text-center text-sm font-medium text-paper"
            >
              Open dashboard
            </Link>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
