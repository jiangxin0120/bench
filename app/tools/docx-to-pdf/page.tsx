import type { Metadata } from "next";
import {
  Check,
  FileText,
  LayoutTemplate,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { DocxToPdfTool } from "@/components/docx-to-pdf/docx-to-pdf-tool";
import { ToolFaq } from "@/components/tools/tool-faq";
import { ToolHero } from "@/components/tools/tool-hero";

export const metadata: Metadata = {
  title: "Word to PDF",
  description:
    "Convert a .docx file to PDF in your browser while keeping the page layout. No uploads, no account, no detour.",
};

export default function DocxToPdfPage() {
  return (
    <>
      <ToolHero
        toolNumber="Tool 02"
        category="Documents + PDF"
        title="Word to PDF"
        description="Turn a .docx into a share-ready PDF without losing the page layout. Everything is rendered locally in your browser — no uploads, no account."
        badges={[
          { icon: <ShieldCheck className="size-3.5 text-forest" />, label: "Local-first" },
          { icon: <LayoutTemplate className="size-3.5 text-accent" />, label: "Layout kept" },
          { icon: <Check className="size-3.5 text-forest" />, label: "Free, always" },
        ]}
        facts={[
          { icon: <FileText className="size-3.5" />, label: "Input", value: ".docx only" },
          { icon: <FileText className="size-3.5" />, label: "Page limit", value: "Up to 50" },
          { icon: <LayoutTemplate className="size-3.5" />, label: "Page sizes", value: "From source" },
          { icon: <Sparkles className="size-3.5" />, label: "Quality", value: "1.5× – 3×" },
        ]}
        icon={<FileText className="size-3.5" />}
        factTitle="Share-ready pages"
        factCaption="Word in, PDF out"
      />

      <section className="shell py-8 sm:py-10 lg:py-12">
        <DocxToPdfTool />
      </section>

      <ToolFaq
        title={
          <>
            A faithful copy,
            <br />
            with a few limits.
          </>
        }
        intro="Your document is rendered page by page inside this tab. Here is what that means in practice."
        items={[
          {
            title: "Does my document get uploaded?",
            body: "No. The .docx is read from your device into browser memory, rendered into PDF pages locally, and discarded when you close or refresh the tab. There is no server-side step.",
          },
          {
            title: "Will the PDF look exactly like Word?",
            body: "Usually very close. The tool renders the document with browser fonts and layout rules, then captures each page as a high-resolution image. Unusual fonts or advanced Word features may shift slightly. If a font isn't installed, the browser substitutes the closest match.",
          },
          {
            title: "Is the PDF text selectable?",
            body: "No. Pages are flattened into images so the layout stays fixed without needing the original fonts. You get a faithful-looking PDF, but you can't select or search the words inside it.",
          },
          {
            title: "Can I convert old .doc files?",
            body: "Not directly. This tool reads the modern .docx format only. Open the .doc in Word, Pages, or Google Docs and save it as .docx first.",
          },
          {
            title: "What are the limits?",
            body: "One .docx per export, up to 50 pages and 50 MB. Longer documents can be split in Word and converted in parts. Low and high quality options let you trade file size for sharpness.",
          },
        ]}
      />
    </>
  );
}
