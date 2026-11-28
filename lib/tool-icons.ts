import {
  Clapperboard,
  FileImage,
  FileText,
  FileType2,
  Files,
  Images,
  ScanSearch,
  SlidersHorizontal,
  Type,
} from "lucide-react";
import type { ToolIcon } from "@/lib/tools";

export const toolIconMap: Record<ToolIcon, typeof Images> = {
  images: Images,
  document: FileText,
  word: FileType2,
  "pdf-images": FileImage,
  files: Files,
  sliders: SlidersHorizontal,
  type: Type,
  video: Clapperboard,
  search: ScanSearch,
};
