import type { Metadata } from "next";

export type ToolStatus = "live" | "planned";

export type ToolIcon =
  | "images"
  | "document"
  | "word"
  | "pdf-images"
  | "files"
  | "sliders"
  | "type"
  | "video"
  | "search";

export type Tool = {
  slug: string;
  name: string;
  category: string;
  description: string;
  href?: string;
  status: ToolStatus;
  icon: ToolIcon;
  tags: string[];
  note?: string;
};

export const liveTools: Tool[] = [
  {
    slug: "image-to-pdf",
    name: "Image to PDF",
    category: "Images + PDF",
    description:
      "Drop in a pile of images, arrange them exactly how you want, and export one clean, ordered PDF.",
    href: "/tools/image-to-pdf",
    status: "live",
    icon: "images",
    tags: ["Drag to reorder", "A4 + Letter", "Private"],
    note: "Runs entirely in your browser",
  },
  {
    slug: "docx-to-pdf",
    name: "Word to PDF",
    category: "Documents + PDF",
    description:
      "Turn a .docx into a share-ready PDF while keeping the page layout intact.",
    href: "/tools/docx-to-pdf",
    status: "live",
    icon: "document",
    tags: ["Layout kept", "Up to 50 pages", "Private"],
    note: "Word in, PDF out",
  },
  {
    slug: "pdf-to-docx",
    name: "PDF to Word",
    category: "PDF + Word",
    description:
      "Lift selectable text out of a PDF into an editable .docx file, ready to rewrite.",
    href: "/tools/pdf-to-docx",
    status: "live",
    icon: "word",
    tags: ["Text extraction", "Editable .docx", "Private"],
    note: "Text-only conversion",
  },
  {
    slug: "pdf-to-images",
    name: "PDF to Images",
    category: "PDF + Images",
    description:
      "Export PDF pages as crisp PNG or JPG images, then grab the whole set in one ZIP.",
    href: "/tools/pdf-to-images",
    status: "live",
    icon: "pdf-images",
    tags: ["PNG + JPG", "72–300 DPI", "ZIP export"],
    note: "One image per page",
  },
  {
    slug: "pdf-merge",
    name: "PDF Merge",
    category: "PDF + Pages",
    description:
      "Combine PDFs and drag their pages into order. Rotate, remove, and export one clean PDF.",
    href: "/tools/pdf-merge",
    status: "live",
    icon: "files",
    tags: ["Reorder pages", "Rotate + remove", "Private"],
    note: "Page quality preserved",
  },
  {
    slug: "batch-resize",
    name: "Batch Resize",
    category: "Images",
    description:
      "Fit or crop a whole folder of images to one target size, then take every file home in a ZIP.",
    href: "/tools/batch-resize",
    status: "live",
    icon: "sliders",
    tags: ["Fit + crop", "100 per batch", "ZIP export"],
    note: "One frame, every image",
  },
  {
    slug: "text-cleanup",
    name: "Text Cleanup",
    category: "Text",
    description:
      "Strip pasted formatting, fix spacing, and count words before the text goes anywhere else.",
    href: "/tools/text-cleanup",
    status: "live",
    icon: "type",
    tags: ["Tidy spacing", "Word count", "Private"],
    note: "Plain text out",
  },
  {
    slug: "video-to-gif",
    name: "Video Converter",
    category: "Video + Conversion",
    description:
      "Turn a WebM, MP4, or MOV clip into a clean GIF or MP4. Trim, resize, and export without an upload.",
    href: "/tools/video-to-gif",
    status: "live",
    icon: "video",
    tags: ["GIF + MP4", "WebM ready", "MP4 full clip"],
    note: "One clip, two outputs",
  },
  {
    slug: "pixiv-finder",
    name: "Pixiv Finder",
    category: "Art + Search",
    description:
      "Look up a Pixiv artwork by ID, or trace an image back to its source with IQDB and SauceNAO.",
    href: "/tools/pixiv-finder",
    status: "live",
    icon: "search",
    tags: ["By ID", "Reverse image", "IQDB + SauceNAO"],
    note: "Network only when searched",
  },
];

export const plannedTools: Tool[] = [];

export const allTools = [...liveTools, ...plannedTools];

export const siteMetadata: Metadata = {
  title: "Bench",
  description: "Small, local-first tools for everyday files.",
};
