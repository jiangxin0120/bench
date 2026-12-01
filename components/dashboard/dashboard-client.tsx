"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Command,
  LayoutGrid,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { liveTools, type Tool, type ToolIcon } from "@/lib/tools";
import { toolIconMap } from "@/lib/tool-icons";
import { cn } from "@/lib/utils";

type Filter = "all" | "pdf" | "images" | "text" | "video" | "art";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All apps" },
  { id: "pdf", label: "PDF" },
  { id: "images", label: "Images" },
  { id: "text", label: "Text" },
  { id: "video", label: "Video" },
  { id: "art", label: "Art" },
];

const tintMap: Record<ToolIcon, string> = {
  images: "bg-[#e7ecf8] text-[#4f679b]",
  document: "bg-[#e9eef8] text-[#445a87]",
  word: "bg-[#edf1fa] text-[#566da1]",
  "pdf-images": "bg-[#e3e9f5] text-[#4f679b]",
  files: "bg-[#eef1f7] text-[#46536d]",
  sliders: "bg-[#e6ecf8] text-[#445a87]",
  type: "bg-[#eef0f7] text-[#5b667a]",
  video: "bg-[#e3e9f6] text-[#4f679b]",
  search: "bg-[#e8ebf8] text-[#5d5d9c]",
};

const SEARCH_ALIASES: Record<string, string> = {
  "image-to-pdf": "图片 图像 照片 PDF 合并 排序 转换 导出",
  "docx-to-pdf": "Word 文档 docx PDF 转换 版式",
  "pdf-to-docx": "PDF Word 文档 提取 文字 可编辑",
  "pdf-to-images": "PDF 图片 JPG PNG 导出 分辨率 页面",
  "pdf-merge": "PDF 合并 页面 重排 排序 旋转 删除",
  "batch-resize": "批量 图片 调整 尺寸 裁剪 缩放 ZIP",
  "text-cleanup": "文本 清理 空格 换行 引号 HTML 字数",
  "video-to-gif": "视频 GIF MP4 WebM 动图 剪辑 帧率 循环 转换",
  "pixiv-finder": "Pixiv 插画 作品 ID 以图搜图 反向 搜索 图片",
};

function categoriesFor(tool: Tool): Filter[] {
  switch (tool.icon) {
    case "images":
      return ["images", "pdf"];
    case "pdf-images":
      return ["pdf", "images"];
    case "sliders":
      return ["images"];
    case "type":
      return ["text"];
    case "word":
      return ["pdf", "text"];
    case "video":
      return ["video"];
    case "search":
      return ["art"];
    default:
      return ["pdf"];
  }
}

function countFor(filter: Filter) {
  if (filter === "all") return liveTools.length;
  return liveTools.filter((tool) => categoriesFor(tool).includes(filter)).length;
}

function ToolTile({ tool, index }: { tool: Tool; index: number }) {
  const Icon = toolIconMap[tool.icon];
  const isNew = tool.slug === "pixiv-finder";

  return (
    <Link
      href={tool.href ?? "/tools"}
      className={cn(
        "group relative flex min-h-[270px] flex-col overflow-hidden rounded-[1.45rem] border bg-surface p-5 transition-all duration-300 hover:-translate-y-1 hover:border-line-strong hover:shadow-float",
        isNew ? "border-[#cdd8ef]" : "border-line",
      )}
    >
      {isNew ? (
        <div className="pointer-events-none absolute -right-12 -top-12 size-32 rounded-full bg-lime/30 blur-2xl" />
      ) : null}

      <div className="relative flex items-start justify-between gap-3">
        <span
          className={cn(
            "grid size-11 place-items-center rounded-xl border border-black/[0.04]",
            tintMap[tool.icon],
          )}
        >
          <Icon className="size-[18px]" strokeWidth={1.7} />
        </span>
        <span className="font-mono text-[9px] tracking-[0.1em] text-muted">
          {String(index + 1).padStart(2, "0")}
        </span>
      </div>

      <div className="relative mt-5 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-muted">
            {tool.category}
          </p>
          {isNew ? (
            <span className="rounded-full bg-lime px-2 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.1em] text-forest">
              New
            </span>
          ) : null}
        </div>
        <h3 className="mt-1.5 text-[20px] font-medium tracking-[-0.04em]">{tool.name}</h3>
        <p className="mt-2.5 text-[12px] leading-relaxed text-muted">{tool.description}</p>
      </div>

      <div className="relative mt-5">
        <div className="flex flex-wrap gap-1.5">
          {tool.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-line bg-paper/60 px-2 py-1 font-mono text-[7.5px] uppercase tracking-[0.06em] text-muted"
            >
              {tag}
            </span>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
          <span className="text-[10.5px] font-medium text-ink-soft">Open app</span>
          <span className="grid size-7 place-items-center rounded-full bg-paper text-muted transition-colors group-hover:bg-ink group-hover:text-paper">
            <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export function DashboardClient() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const indexedTools = useMemo(() => liveTools.map((tool, index) => ({ tool, index })), []);
  const normalized = query.trim().toLowerCase();

  const results = useMemo(
    () =>
      indexedTools.filter(({ tool }) => {
        const matchesFilter = filter === "all" || categoriesFor(tool).includes(filter);
        if (!matchesFilter) return false;
        if (!normalized) return true;
        return [
          tool.name,
          tool.category,
          tool.description,
          tool.note ?? "",
          ...tool.tags,
          SEARCH_ALIASES[tool.slug] ?? "",
        ]
          .join(" ")
          .toLowerCase()
          .includes(normalized);
      }),
    [filter, indexedTools, normalized],
  );

  const activeFilterLabel = FILTERS.find((item) => item.id === filter)?.label ?? "All apps";

  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div className="grid-paper pointer-events-none absolute inset-0 opacity-55 [mask-image:linear-gradient(to_bottom,black,transparent_94%)]" />
        <div className="pointer-events-none absolute -right-20 -top-24 size-96 rounded-full bg-lime/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-36 left-1/3 size-80 rounded-full bg-accent/10 blur-3xl" />

        <div className="shell relative py-10 sm:py-14">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[10px] text-muted">
              <Link href="/" className="transition-colors hover:text-ink">
                Bench
              </Link>
              <span className="text-line-strong">/</span>
              <span className="text-ink-soft">Dashboard</span>
            </nav>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/80 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-muted backdrop-blur">
              <span className="size-1.5 rounded-full bg-[#5f78ad]" />
              Everything local, one lookup online
            </span>
          </div>

          <div className="mt-10 grid gap-10 lg:grid-cols-[1.25fr_0.75fr] lg:items-end">
            <div>
              <p className="eyebrow flex items-center gap-2 text-muted">
                <span className="text-accent">The launchpad</span>
                <span className="h-px w-6 bg-line-strong" />
                All apps, one place
              </p>
              <h1 className="mt-4 max-w-[720px] text-[clamp(3rem,7.4vw,5.8rem)] font-medium leading-[0.89] tracking-[-0.065em]">
                Every app.
                <br />
                One bench.
              </h1>
              <p className="mt-5 max-w-[560px] text-[14.5px] leading-relaxed text-muted">
                Nine focused tools for the files that get in the way. Pick a lane, stay in the
                browser, and leave with the file you came for.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-2">
                {["Local by default", "No account", "No queue"].map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[10.5px] font-medium text-ink-soft"
                  >
                    <ShieldCheck className="size-3.5 text-forest" />
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-[1.6rem] border border-line bg-surface/90 p-4 shadow-paper backdrop-blur sm:p-5">
              <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
                <div>
                  <p className="eyebrow text-muted">On the bench</p>
                  <p className="mt-1 text-[13px] font-medium">Local by default</p>
                </div>
                <span className="grid size-10 place-items-center rounded-xl bg-ink text-lime">
                  <LayoutGrid className="size-4" />
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                {[
                  { value: "09", label: "Apps" },
                  { value: "08", label: "Local" },
                  { value: "01", label: "Online" },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-xl border border-line bg-paper/50 px-2 py-3 text-center">
                    <p className="font-mono text-[17px] tracking-[-0.05em] text-ink">{stat.value}</p>
                    <p className="mt-1 font-mono text-[7.5px] uppercase tracking-[0.1em] text-muted">
                      {stat.label}
                    </p>
                  </div>
                ))}
              </div>

              <Link
                href="/tools/pixiv-finder"
                className="group mt-3 flex items-center gap-3 rounded-xl border border-[#cdd8ef] bg-[#edf2fb] p-3 transition-colors hover:bg-[#e1e9f8]"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-forest text-lime">
                  <Sparkles className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-mono text-[7.5px] uppercase tracking-[0.12em] text-forest/60">
                    Latest addition
                  </span>
                  <span className="mt-0.5 block truncate text-[12px] font-semibold text-forest">
                    Pixiv Finder
                  </span>
                </span>
                <ArrowUpRight className="size-4 shrink-0 text-forest transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>

              <div className="mt-3 flex items-center justify-between gap-2">
                <Link
                  href="/tools"
                  className="text-[10.5px] font-medium text-muted transition-colors hover:text-accent"
                >
                  Browse the workbench
                </Link>
                <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">
                  09 / 09 ready
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="shell py-10 sm:py-14">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="eyebrow text-muted">The shelf</p>
            <h2 className="mt-2 text-[30px] font-medium tracking-[-0.05em] sm:text-[36px]">
              Find the right tool.
            </h2>
            <p className="mt-2 max-w-[460px] text-[12.5px] leading-relaxed text-muted">
              Search by task, or narrow the shelf. Most apps open in this tab and keep your files
              on your device; Pixiv Finder goes online only when you run a lookup.
            </p>
          </div>

          <div className="relative w-full xl:max-w-[330px]">
            <label htmlFor="dashboard-search" className="sr-only">
              Search tools
            </label>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              id="dashboard-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search nine tools…"
              className="h-11 w-full rounded-full border border-line bg-surface pl-10 pr-10 text-[12.5px] text-ink outline-none transition-colors placeholder:text-muted focus:border-line-strong focus:bg-surface [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-muted transition-colors hover:bg-paper hover:text-ink"
              >
                <X className="size-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by category">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                aria-pressed={filter === item.id}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-medium transition-colors",
                  filter === item.id
                    ? "border-ink bg-ink text-paper"
                    : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink",
                )}
              >
                {item.label}
                <span
                  className={cn(
                    "font-mono text-[8px]",
                    filter === item.id ? "text-paper/55" : "text-muted/70",
                  )}
                >
                  {String(countFor(item.id)).padStart(2, "0")}
                </span>
              </button>
            ))}
          </div>

          <p
            className="flex items-center gap-2 font-mono text-[8.5px] uppercase tracking-[0.1em] text-muted"
            aria-live="polite"
          >
            <span className="size-1.5 rounded-full bg-accent" />
            {String(results.length).padStart(2, "0")} of 09 · {activeFilterLabel}
          </p>
        </div>

        {results.length > 0 ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {results.map(({ tool, index }) => (
              <ToolTile key={tool.slug} tool={tool} index={index} />
            ))}
          </div>
        ) : (
          <div className="mt-5 rounded-[1.6rem] border border-dashed border-line-strong bg-surface/50 px-6 py-16 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl border border-line bg-surface text-muted">
              <Command className="size-5" />
            </span>
            <h3 className="mt-4 text-[18px] font-medium tracking-[-0.03em]">Nothing on this shelf.</h3>
            <p className="mx-auto mt-2 max-w-sm text-[12px] leading-relaxed text-muted">
              No tool matches “{query}” in {activeFilterLabel.toLowerCase()}. Try a shorter search or
              clear the filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-[11px] font-medium text-paper transition-colors hover:bg-forest"
            >
              Show all nine
              <ArrowRight className="size-3.5" />
            </button>
          </div>
        )}

        <div className="mt-12 flex flex-col justify-between gap-4 rounded-[1.5rem] border border-line bg-surface p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
              <ArrowUpRight className="size-4" />
            </span>
            <div>
              <p className="text-[13px] font-medium">Prefer the classic shelf?</p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
                The workbench has the same nine apps in one long, calm row.
              </p>
            </div>
          </div>
          <Link
            href="/tools"
            className="inline-flex w-fit items-center gap-2 rounded-full border border-line bg-paper px-4 py-2.5 text-[11.5px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-surface"
          >
            Open the workbench
            <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
      </section>
    </>
  );
}
