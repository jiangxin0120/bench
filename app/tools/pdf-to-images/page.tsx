import type { Metadata } from "next";
import {
  Archive,
  Check,
  FileImage,
  Images,
  ShieldCheck,
} from "lucide-react";
import { PdfToImagesTool } from "@/components/pdf-to-images/pdf-to-images-tool";
import { ToolFaq } from "@/components/tools/tool-faq";
import { ToolHero } from "@/components/tools/tool-hero";

export const metadata: Metadata = {
  title: "PDF to Images",
  description:
    "Export PDF pages as high-quality PNG or JPG images in your browser. Pick a page range and download one ZIP — no uploads.",
};

export default function PdfToImagesPage() {
  return (
    <>
      <ToolHero
        toolNumber="Tool 04"
        category="PDF + Images"
        title="PDF to Images"
        description="Turn every page into a crisp PNG or JPG. Choose a range, pick a resolution, and download the whole set as one ZIP — locally."
        badges={[
          { icon: <ShieldCheck className="size-3.5 text-forest" />, label: "Local-first" },
          { icon: <Images className="size-3.5 text-accent" />, label: "PNG + JPG" },
          { icon: <Check className="size-3.5 text-forest" />, label: "Free, always" },
        ]}
        facts={[
          { icon: <FileImage className="size-3.5" />, label: "Formats", value: "PNG · JPG" },
          { icon: <Images className="size-3.5" />, label: "Resolution", value: "72 – 300 DPI" },
          { icon: <Archive className="size-3.5" />, label: "Output", value: "ZIP + pages" },
          { icon: <FileImage className="size-3.5" />, label: "Page limit", value: "Up to 100" },
        ]}
        icon={<FileImage className="size-3.5" />}
        factTitle="Pages, unpacked"
        factCaption="One image per page"
      />

      <section className="shell py-8 sm:py-10 lg:py-12">
        <PdfToImagesTool />
      </section>

      <ToolFaq
        title={
          <>
            Sharp pages,
            <br />
            simple files.
          </>
        }
        intro="Pages are rendered at the resolution you choose, then packed into a ZIP. Here is what to expect."
        items={[
          {
            title: "Does my PDF get uploaded?",
            body: "No. The PDF is opened and rendered by your browser, and every image is created in memory. Nothing is sent to a server, and the files are discarded when you close or refresh the tab.",
          },
          {
            title: "Should I choose PNG or JPG?",
            body: "PNG is lossless and keeps crisp text, line art, and transparency. It produces larger files. JPG is smaller and better for photo-heavy pages, but fine text may show slight compression. For screenshots and documents, PNG is usually the safer choice.",
          },
          {
            title: "Which resolution should I use?",
            body: "150 DPI is a good balance for screens and everyday sharing. 72 DPI is small and fast. 300 DPI is print quality and can create large images, especially for big pages. Very large pages are capped to a safe canvas size.",
          },
          {
            title: "Can I export only some pages?",
            body: "Yes. Leave the range empty for the whole document, or enter something like 1-3,5 to export exactly those pages. Pages are always written in document order, and each keeps its original page number in the file name.",
          },
          {
            title: "What are the limits?",
            body: "Up to 100 pages and 100 MB per PDF. Everything is packed into one ZIP and the first nine pages are previewed. The tool rasterizes pages, so text in the images is not selectable and scanned pages are not OCR'd.",
          },
        ]}
      />
    </>
  );
}
