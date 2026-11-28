import type { Metadata } from "next";
import {
  Check,
  FileText,
  FileType2,
  ScanText,
  ShieldCheck,
} from "lucide-react";
import { PdfToDocxTool } from "@/components/pdf-to-docx/pdf-to-docx-tool";
import { ToolFaq } from "@/components/tools/tool-faq";
import { ToolHero } from "@/components/tools/tool-hero";

export const metadata: Metadata = {
  title: "PDF to Word",
  description:
    "Extract the text from a PDF into an editable .docx file in your browser. No uploads, no account, no OCR guesswork.",
};

export default function PdfToDocxPage() {
  return (
    <>
      <ToolHero
        toolNumber="Tool 03"
        category="PDF + Word"
        title="PDF to Word"
        description="Lift the words out of a PDF into an editable .docx. Headings, paragraphs, and page breaks are rebuilt locally — no uploads, no account."
        badges={[
          { icon: <ShieldCheck className="size-3.5 text-forest" />, label: "Local-first" },
          { icon: <ScanText className="size-3.5 text-accent" />, label: "Text extraction" },
          { icon: <Check className="size-3.5 text-forest" />, label: "Free, always" },
        ]}
        facts={[
          { icon: <FileText className="size-3.5" />, label: "Input", value: "Text-based PDF" },
          { icon: <FileText className="size-3.5" />, label: "Page limit", value: "Up to 200" },
          { icon: <FileType2 className="size-3.5" />, label: "Output", value: "Editable .docx" },
          { icon: <ScanText className="size-3.5" />, label: "OCR", value: "Not included" },
        ]}
        icon={<FileType2 className="size-3.5" />}
        factTitle="Editable words"
        factCaption="PDF in, Word out"
      />

      <section className="shell py-8 sm:py-10 lg:py-12">
        <PdfToDocxTool />
      </section>

      <ToolFaq
        title={
          <>
            The words come
            <br />
            without the page.
          </>
        }
        intro="This is a text conversion, not a screenshot of the PDF. Knowing the difference makes the result much less surprising."
        items={[
          {
            title: "Are images and the exact layout kept?",
            body: "No. Only selectable text is extracted. Images, charts, stamps, and precise positioning are not copied into the Word file. Paragraphs are rebuilt in reading order so the text is easy to edit.",
          },
          {
            title: "Can it read a scanned PDF?",
            body: "No. Scanned pages are pictures of words, not text. This tool does not do OCR, so it will say there is no selectable text. Run the scan through an OCR tool first, then convert the searchable PDF here.",
          },
          {
            title: "What about columns and tables?",
            body: "Simple documents come through cleanly. Multi-column layouts and tables are flattened into paragraphs, and the reading order may need a little cleanup in Word. The original PDF is never modified.",
          },
          {
            title: "How many pages can I convert?",
            body: "Up to 200 pages and 100 MB per PDF. The whole conversion runs in this tab, so very long documents can take a few moments. Progress is shown page by page.",
          },
          {
            title: "Does my PDF get uploaded?",
            body: "No. The PDF is parsed by your browser, converted into a .docx in memory, and discarded when you close or refresh the tab. There is no server-side step.",
          },
        ]}
      />
    </>
  );
}
