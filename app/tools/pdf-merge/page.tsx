import type { Metadata } from "next";
import {
  ArrowLeftRight,
  Files,
  Merge,
  RotateCw,
  ShieldCheck,
} from "lucide-react";
import { PdfMergeTool } from "@/components/pdf-merge/pdf-merge-tool";
import { ToolFaq } from "@/components/tools/tool-faq";
import { ToolHero } from "@/components/tools/tool-hero";

export const metadata: Metadata = {
  title: "PDF Merge",
  description:
    "Combine PDFs and rearrange pages in your browser. Drag pages into order, rotate them, and download one merged PDF — no uploads.",
};

export default function PdfMergePage() {
  return (
    <>
      <ToolHero
        toolNumber="Tool 05"
        category="PDF + Pages"
        title="PDF Merge"
        description="Combine PDFs, then drag their pages into exactly the right order. Rotate, remove, and export one clean document — locally."
        badges={[
          { icon: <ShieldCheck className="size-3.5 text-forest" />, label: "Local-first" },
          { icon: <ArrowLeftRight className="size-3.5 text-accent" />, label: "Reorder pages" },
          { icon: <ShieldCheck className="size-3.5 text-forest" />, label: "Free, always" },
        ]}
        facts={[
          { icon: <Files className="size-3.5" />, label: "Input", value: "Up to 20 PDFs" },
          { icon: <ArrowLeftRight className="size-3.5" />, label: "Page limit", value: "Up to 200" },
          { icon: <RotateCw className="size-3.5" />, label: "Page tools", value: "Move · rotate" },
          { icon: <Merge className="size-3.5" />, label: "Output", value: "One PDF" },
        ]}
        icon={<Merge className="size-3.5" />}
        factTitle="Pages, in line"
        factCaption="Merge · reorder · rotate"
      />

      <section className="shell py-8 sm:py-10 lg:py-12">
        <PdfMergeTool />
      </section>

      <ToolFaq
        title={
          <>
            Your pages,
            <br />
            your order.
          </>
        }
        intro="Pages are copied from the source PDFs, so the content stays sharp. Here is how the merge behaves."
        items={[
          {
            title: "Are my PDFs uploaded?",
            body: "No. Each PDF is opened and read by your browser. Page previews and the merged document are created in memory on your device. Nothing is sent to a server, and the files disappear when you close or refresh the tab.",
          },
          {
            title: "How do I rearrange pages?",
            body: "Drag any page card to a new spot, use the left and right arrows to nudge it one position, or drop it in the final slot. The number on each card always shows its position in the finished PDF. Rotate a page 90° at a time with the rotate button.",
          },
          {
            title: "Will links, forms, or bookmarks survive?",
            body: "No. Only the page content is copied. Outlines, bookmarks, form fields, annotations, and internal links are not carried into the merged file. The page size, text, and images are preserved at their original quality.",
          },
          {
            title: "Can I merge password-protected PDFs?",
            body: "Not directly. Unlock the PDF in your PDF reader first, save an unlocked copy, and then add that copy here. Encrypted files cannot be read for previews or merged.",
          },
          {
            title: "What are the limits?",
            body: "Up to 20 PDFs, 200 pages, and 100 MB in total. Pages are never re-compressed, so a merge can take a moment for large files. Scanned pages are kept as they are; this tool does not run OCR.",
          },
        ]}
      />
    </>
  );
}
