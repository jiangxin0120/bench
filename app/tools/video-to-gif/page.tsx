import type { Metadata } from "next";
import { Check, Film, Clock, Repeat2, ShieldCheck, Sparkles } from "lucide-react";
import { VideoConverterTool } from "@/components/video-to-gif/video-to-gif-tool";
import { ToolFaq } from "@/components/tools/tool-faq";
import { ToolHero } from "@/components/tools/tool-hero";

export const metadata: Metadata = {
  title: "Video Converter",
  description:
    "Convert WebM, MP4, or MOV clips into a looping GIF or an MP4 video in your browser. Trim, resize, and download — no uploads.",
};

export default function VideoConverterPage() {
  return (
    <>
      <ToolHero
        toolNumber="Tool 08"
        category="Video + Conversion"
        title="Video Converter"
        description="Turn a WebM, MP4, or MOV clip into a clean GIF or MP4. GIF clips stay under 20 seconds; MP4 can use the full video. Trim, choose the output, and export without uploading a thing."
        badges={[
          { icon: <ShieldCheck className="size-3.5 text-forest" />, label: "Local-first" },
          { icon: <Repeat2 className="size-3.5 text-accent" />, label: "GIF + MP4" },
          { icon: <Check className="size-3.5 text-forest" />, label: "Free, always" },
        ]}
        facts={[
          { icon: <Clock className="size-3.5" />, label: "Limits", value: "GIF 20s · MP4 full" },
          { icon: <Film className="size-3.5" />, label: "Input", value: "MP4 · WebM · MOV" },
          { icon: <Sparkles className="size-3.5" />, label: "Output", value: "GIF · MP4" },
          { icon: <ShieldCheck className="size-3.5" />, label: "Uploads", value: "None" },
        ]}
        icon={<Film className="size-3.5" />}
        factTitle="One clip, two outputs"
        factCaption="WebM in, GIF or MP4 out"
      />

      <section className="shell py-8 sm:py-10 lg:py-12">
        <VideoConverterTool />
      </section>

      <ToolFaq
        title={
          <>
            Small clips,
            <br />
            clean exports.
          </>
        }
        intro="This tool converts video in your browser. Here is what it can do and where the edges are."
        items={[
          {
            title: "Does my video get uploaded?",
            body: "No. The video is decoded by your browser, and the GIF or MP4 is assembled in memory. Nothing is sent to a server, and the file is discarded when you remove it or close the tab.",
          },
          {
            title: "Can I convert WebM to MP4?",
            body: "Yes, in Chrome and Edge. The browser plays the WebM and records it to an MP4 with H.264 video and AAC audio. MP4 has no 20-second cap: it records the whole trim window in real time, so a five-minute clip takes about five minutes. Firefox and Safari may not support MP4 recording.",
          },
          {
            title: "Can I convert the same clip to GIF?",
            body: "Yes. Choose GIF, then pick a width, frame rate, and palette size. GIF clips are capped at 20 seconds and 240 frames, and have no audio or inter-frame compression, so keep them short.",
          },
          {
            title: "What happens to the audio?",
            body: "GIF has no audio track, so it is removed. MP4 keeps the audio when the source has it. The converter can stay silent while recording and still capture the original audio track.",
          },
          {
            title: "Why is my GIF so large?",
            body: "Every GIF frame is a full image. Long clips, high frame rates, and wider outputs multiply the size quickly. Shorten the clip, lower the FPS, or reduce the width to keep files shareable.",
          },
          {
            title: "What are the limits?",
            body: "One video up to 200 MB. GIF output is limited to 20 seconds and 240 frames; MP4 can use the entire video and records in real time. Browsers decode different codecs, so H.264 MP4 and WebM are the safest inputs. Unusual or damaged files show a clear error instead of a broken export.",
          },
        ]}
      />
    </>
  );
}
