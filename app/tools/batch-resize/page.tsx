import type { Metadata } from "next";
import { Archive, Check, FileImage, Images, Layers3, ShieldCheck } from "lucide-react";
import { BatchResizeTool } from "@/components/batch-resize/batch-resize-tool";
import { ToolFaq } from "@/components/tools/tool-faq";
import { ToolHero } from "@/components/tools/tool-hero";

export const metadata: Metadata = {
  title: "Batch Resize",
  description:
    "Resize, crop, and convert a whole folder of images in your browser. Pick one target size, download every file in a single ZIP — no uploads.",
};

export default function BatchResizePage() {
  return (
    <>
      <ToolHero
        toolNumber="Tool 06"
        category="Images"
        title="Batch Resize"
        description="Give a whole folder the same frame. Fit images inside a target or crop to fill it, convert on the way out, and take every file home in one ZIP — locally."
        badges={[
          { icon: <ShieldCheck className="size-3.5 text-forest" />, label: "Local-first" },
          { icon: <Layers3 className="size-3.5 text-accent" />, label: "Fit + crop" },
          { icon: <Check className="size-3.5 text-forest" />, label: "Free, always" },
        ]}
        facts={[
          { icon: <FileImage className="size-3.5" />, label: "Formats", value: "JPG · PNG · WebP" },
          { icon: <Layers3 className="size-3.5" />, label: "Modes", value: "Fit · Crop" },
          { icon: <Images className="size-3.5" />, label: "Batch limit", value: "Up to 100" },
          { icon: <Archive className="size-3.5" />, label: "Output", value: "ZIP + files" },
        ]}
        icon={<FileImage className="size-3.5" />}
        factTitle="One pass, one ZIP"
        factCaption="Resized in your browser"
      />

      <section className="shell py-8 sm:py-10 lg:py-12">
        <BatchResizeTool />
      </section>

      <ToolFaq
        title={
          <>
            Whole batches,
            <br />
            fewer surprises.
          </>
        }
        intro="Every image is decoded and redrawn inside this tab. Here is how the frame, format, and limits actually behave."
        items={[
          {
            title: "Do my images get uploaded?",
            body: "No. Each file is read into browser memory, drawn onto a canvas at the size you chose, and encoded again. The ZIP is assembled locally. Nothing is sent to a server, and the files disappear when you close or refresh the tab.",
          },
          {
            title: "What does Fit inside do?",
            body: "It scales the whole image down or up so it fits within your target width and height while keeping its aspect ratio. Wide images may end up shorter than the target and tall images narrower; neither side is cropped. With Don't enlarge on, images smaller than the target stay at their original size.",
          },
          {
            title: "What does Crop to fill do?",
            body: "It scales the image until both sides cover the target, then center-crops the overflow. Every output is exactly the width and height you set, but the left and right or top and bottom edges may be trimmed. Because cropping depends on filling the frame, Don't enlarge is ignored in this mode.",
          },
          {
            title: "Which output format should I pick?",
            body: "Match source keeps JPG and WebP as they are and saves PNG, GIF, BMP, and AVIF as PNG, which is the safest lossless choice for those types. Pick JPG for the smallest files and PNG for lossless edges and transparency. WebP is usually smaller than PNG with good quality. Animated GIFs become a single still frame.",
          },
          {
            title: "What are the limits?",
            body: "Up to 100 images per batch, 25 MB each, with a target between 16 and 8,000 pixels per side. Targets above 40 megapixels are scaled back automatically to keep canvases stable. JPG quality is adjustable from 50 to 95 and applies only to JPG and WebP output. Very large source images are capped at the same canvas limits.",
          },
        ]}
      />
    </>
  );
}
