import type { Metadata } from "next";
import {
  Globe2,
  KeyRound,
  ScanSearch,
  ShieldCheck,
} from "lucide-react";
import { PixivFinderTool } from "@/components/pixiv-finder/pixiv-finder-tool";
import { ToolFaq } from "@/components/tools/tool-faq";
import { ToolHero } from "@/components/tools/tool-hero";

export const metadata: Metadata = {
  title: "Pixiv Finder",
  description:
    "Look up Pixiv artwork by ID, or reverse-search an image with IQDB and optional SauceNAO. Network tools with a clear privacy boundary.",
};

export default function PixivFinderPage() {
  return (
    <>
      <ToolHero
        toolNumber="Tool 09"
        category="Art + Search"
        title="Pixiv Finder"
        description="Find an artwork by its Pixiv ID, or trace an image back to its source with IQDB. One focused lookup bench — network only when you press search."
        badges={[
          { icon: <SearchIcon />, label: "Pixiv lookup" },
          { icon: <ScanSearch className="size-3.5 text-accent" />, label: "Reverse image" },
          { icon: <Globe2 className="size-3.5 text-muted" />, label: "Network on request" },
        ]}
        facts={[
          { icon: <SearchIcon />, label: "Input", value: "ID or image" },
          { icon: <Globe2 className="size-3.5" />, label: "Lookup", value: "Pixiv · IQDB" },
          { icon: <KeyRound className="size-3.5" />, label: "SauceNAO", value: "Optional key" },
          { icon: <ShieldCheck className="size-3.5" />, label: "Storage", value: "None" },
        ]}
        icon={<ScanSearch className="size-3.5" />}
        factTitle="Two ways in"
        factCaption="ID or image"
      />

      <section className="shell py-8 sm:py-10 lg:py-12">
        <PixivFinderTool />
      </section>

      <ToolFaq
        title={
          <>
            Two trails,
            <br />
            one source.
          </>
        }
        intro="This is the one Bench tool that talks to other services. Here is exactly what leaves the browser and what comes back."
        items={[
          {
            title: "Does this upload my image?",
            body: "Only for a reverse search, and only after you press the search button. The image is resized to 1600px and converted to JPEG in your browser, then sent through this app's server route to IQDB or SauceNAO. Bench keeps no copy and has no search history. The chosen provider may log requests under its own policy. Artwork-ID lookups send only the numeric ID to Pixiv.",
          },
          {
            title: "Why can't I open a private or deleted artwork?",
            body: "Pixiv's public artwork endpoint only returns works that are publicly visible. Private, deleted, region-locked, or login-only works come back as an error. This tool does not use a Pixiv account, so it cannot bypass those restrictions.",
          },
          {
            title: "Why is IQDB slow?",
            body: "IQDB runs a small public reverse-search service and queues requests when it is busy. A normal search can take 30–75 seconds. The timer keeps running while you wait; if it passes 75 seconds, the request stops with a clear error. There is no key to configure.",
          },
          {
            title: "How do I enable SauceNAO?",
            body: "SauceNAO's anonymous API usage is refused, so this app only offers it when the server has a SAUCENAO_API_KEY environment variable. Add a key and restart the app; the provider card shows “Key found” when it is available. Without a key, IQDB works immediately and SauceNAO stays disabled.",
          },
          {
            title: "Why are some previews blurred?",
            body: "Pixiv works marked R-18 start blurred, and IQDB can return adult boards or results with an adult rating. Lookup metadata is still visible; reveal a Pixiv preview only when you choose to. The blur is a convenience, not a content filter — third-party results can still link to adult material.",
          },
        ]}
      />
    </>
  );
}

function SearchIcon() {
  return <ScanSearch className="size-3.5 text-forest" />;
}
