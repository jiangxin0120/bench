export function sanitizeFilename(value: string, extension: string, fallback = "bench-export") {
  const withoutExtension = value.trim().replace(new RegExp(`\\.${extension}$`, "i"), "");
  const cleaned = withoutExtension
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, " ")
    .replace(/[. ]+$/, "")
    .slice(0, 80)
    .trim();

  return `${cleaned || fallback}.${extension}`;
}

export function fileStem(name: string) {
  return name.replace(/\.[^.]+$/, "");
}

export function triggerDownload(href: string, filename: string) {
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}
