import type { Metadata } from "next";
import { Check, ClipboardCheck, FileText, ShieldCheck, Type } from "lucide-react";
import { TextCleanupTool } from "@/components/text-cleanup/text-cleanup-tool";
import { ToolFaq } from "@/components/tools/tool-faq";
import { ToolHero } from "@/components/tools/tool-hero";

export const metadata: Metadata = {
  title: "Text Cleanup",
  description:
    "Collapse stray spaces, unwrap lines, straighten smart quotes, and strip HTML from pasted text. A fast, local-first text cleanup tool with no uploads or account.",
};

export default function TextCleanupPage() {
  return (
    <>
      <ToolHero
        toolNumber="Tool 07"
        category="Text"
        title="Text Cleanup"
        description="Paste messy text and strip it back to what matters. Fix spacing, unwrap lines, straighten quotes, and drop HTML — all in this tab."
        badges={[
          { icon: <ShieldCheck className="size-3.5 text-forest" />, label: "Local-first" },
          { icon: <Type className="size-3.5 text-accent" />, label: "Plain text" },
          { icon: <Check className="size-3.5 text-forest" />, label: "Free, always" },
        ]}
        facts={[
          { icon: <FileText className="size-3.5" />, label: "Input", value: "Pasted text" },
          { icon: <ClipboardCheck className="size-3.5" />, label: "Rules", value: "7 toggles" },
          { icon: <Type className="size-3.5" />, label: "Output", value: "Plain .txt" },
          { icon: <ShieldCheck className="size-3.5" />, label: "Uploads", value: "None" },
        ]}
        icon={<Type className="size-3.5" />}
        factTitle="Clean words"
        factCaption="Paste, clean, copy"
      />

      <section className="shell py-8 sm:py-10 lg:py-12">
        <TextCleanupTool />
      </section>

      <ToolFaq
        title={
          <>
            Less noise,
            <br />
            same words.
          </>
        }
        intro="This is a find-and-fix pass over what you pasted, not a rewrite. Here is exactly what each rule does — and what it leaves alone."
        items={[
          {
            title: "Does cleaning change my actual words?",
            body: "No. The rules only touch whitespace, line breaks, quotes, dashes, and tag markup. Nothing is rewritten, summarized, translated, or spell-corrected. Turn every rule off and the only differences are normalized line endings and removed invisible characters.",
          },
          {
            title: "How does “Join wrapped lines” treat paragraphs?",
            body: "It splits the text on blank lines and treats each block as a paragraph. Single line breaks inside a paragraph become spaces, then the paragraph breaks are rejoined. Bullets, numbered lists, headings, and table rows are detected and kept on their own lines so the structure survives.",
          },
          {
            title: "What happens when I strip HTML?",
            body: "Comments, script and style blocks, and tags are removed. Block-level closing tags such as </p> become paragraph breaks, and common entities like &nbsp;, &amp;, and &mdash; are decoded. Inline styling and attributes are discarded — only the readable text remains.",
          },
          {
            title: "Is my text uploaded or saved anywhere?",
            body: "No. Every transformation runs in this browser tab, and the text is discarded when you refresh or close the page. Copy uses the browser clipboard; if your browser asks for permission and you decline, the text stays in the editor. Download writes a local .txt file.",
          },
          {
            title: "Do my rule choices stick around?",
            body: "Not yet. Rules return to their defaults when you reload the page, so each session starts from the same predictable setup. You can reset them at any time with Reset rules, and use Load sample to see all seven rules working on intentionally messy text.",
          },
        ]}
      />
    </>
  );
}
