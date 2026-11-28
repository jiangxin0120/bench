import type { Metadata } from "next";
import { Check, Film, Clock, Repeat2, ShieldCheck, Sparkles } from "lucide-react";
import { VideoToGifTool } from "@/components/video-to-gif/video-to-gif-tool";
import { ToolFaq } from "@/components/tools/tool-faq";
import { ToolHero } from "@/components/tools/tool-hero";

export const metadata: Metadata = {
  title: "Video to GIF",
  description:
    "Turn a short video clip into a looping GIF in your browser. Trim, resize, set the frame rate, and download — no uploads.",
};

export default function VideoToGifPage() {
  return (
    <>
      <ToolHero
        toolNumber="Tool 08"
        category="Video + GIF"
        title="Video to GIF"
        description="Turn a short clip into a clean, looping GIF. Trim the moment, pick a size and frame rate, and export it without uploading a thing."
        badges={[
          { icon: <ShieldCheck className="size-3.5 text-forest" />, label: "Local-first" },
          { icon: <Repeat2 className="size-3.5 text-accent" />, label: "Trim + loop" },
          { icon: <Check className="size-3.5 text-forest" />, label: "Free, always" },
        ]}
        facts={[
          { icon: <Clock className="size-3.5" />, label: "Clip limit", value: "Up to 20s" },
          { icon: <Film className="size-3.5" />, label: "Input", value: "MP4 · WebM · MOV" },
          { icon: <Sparkles className="size-3.5" />, label: "Output", value: "Looping GIF" },
          { icon: <ShieldCheck className="size-3.5" />, label: "Uploads", value: "None" },
        ]}
        icon={<Film className="size-3.5" />}
        factTitle="One short loop"
        factCaption="No audio, no upload"
      />

      <section className="shell py-8 sm:py-10 lg:py-12">
        <VideoToGifTool />
      </section>

      <ToolFaq
        title={
          <>
            Small clips,
            <br />
            clean loops.
          </>
        }
        intro="A GIF is a sequence of still frames. Here is how this tool builds one inside your browser."
        items={[
          {
            title: "Does my video get uploaded?",
            body: "No. The video is decoded by your browser, frame by frame, and the GIF is assembled in memory. Nothing is sent to a server, and the file is discarded when you remove it or close the tab.",
          },
          {
            title: "Why is my GIF so large?",
            body: "GIF has no inter-frame compression like video. Every frame is a full image, and long clips or high frame rates multiply the size quickly. Shorten the clip, lower the frame rate, or reduce the width to keep files shareable.",
          },
          {
            title: "Which frame rate should I use?",
            body: "8 FPS has a deliberate, choppy feel and makes small files. 12 FPS is a good default for short reactions and UI clips. 15 FPS looks smoother, but you can fit fewer frames under the 240-frame limit.",
          },
          {
            title: "What happens to the audio?",
            body: "GIF has no audio track, so it is removed. This tool is for silent loops: reaction clips, short demos, loading states, and moments that read without sound.",
          },
          {
            title: "What are the limits?",
            body: "One video up to 200 MB, a clip of 20 seconds, and a maximum of 240 frames. Browsers decode different codecs, so H.264 MP4 and WebM are the safest inputs. Unusual or damaged files show a clear error instead of a broken GIF.",
          },
        ]}
      />
    </>
  );
}
