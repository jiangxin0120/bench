export type ReverseResult = {
  id: string;
  title: string;
  url: string;
  thumbnail: string | null;
  similarity: number;
  service: string;
  tags: string[];
  pixivId: string | null;
  dimensions: string | null;
  rating: string | null;
  nsfw: boolean;
};

const ENTITY_MAP: Record<string, string> = {
  amp: "&",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
  nbsp: " ",
};

export function decodeEntities(value: string) {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) =>
      String.fromCodePoint(Number.parseInt(code, 16)),
    )
    .replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCodePoint(Number.parseInt(code, 10)),
    )
    .replace(/&([a-z]+);/gi, (match, name: string) => ENTITY_MAP[name.toLowerCase()] ?? match);
}

export function stripHtml(value: string) {
  return decodeEntities(value.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

export function absoluteUrl(value: string): string | null {
  const decoded = decodeEntities(value).trim();
  if (!decoded) return null;

  const candidate = decoded.startsWith("//")
    ? `https:${decoded}`
    : decoded.startsWith("/")
      ? `https://iqdb.org${decoded}`
      : decoded;

  try {
    const url = new URL(candidate);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function extractPixivId(value: string): string | null {
  const match = value.match(
    /(?:pixiv\.net\/(?:en\/)?(?:artworks|i)\/|illust_id=)(\d+)/i,
  );
  return match?.[1] ?? null;
}

function attribute(block: string, name: string) {
  const match = block.match(new RegExp(`${name}="([^"]*)"`, "i"));
  return match ? decodeEntities(match[1]) : "";
}

function tagsFromText(value: string) {
  const tagsPart = value.split(/Tags:\s*/i)[1] ?? "";
  if (!tagsPart) return [];

  // Most boards separate tags with spaces, while a few (Zerochan, some
  // Anime-Pictures entries) use commas. Splitting on both avoids glueing a
  // whole tag list into one string.
  const raw = tagsPart.includes(",")
    ? tagsPart.split(",")
    : tagsPart.split(/\s+/);

  const tags = raw
    .map((tag) => tag.replace(/^[\s,]+|[\s,]+$/g, ""))
    .filter(
      (tag) =>
        Boolean(tag) &&
        !/^(?:rating|score|tags):?$/i.test(tag) &&
        !/^[seq]$/i.test(tag),
    );

  return Array.from(new Set(tags)).slice(0, 10);
}

function humanizeTag(tag: string) {
  return tag.replace(/_/g, " ").replace(/\s+/g, " ").trim();
}

function looksNsfw(value: string) {
  return /\[(?:ero|explicit|questionable)\]|Rating:\s*(?:q|e)\b/i.test(value);
}

/**
 * IQDB returns a mostly-static HTML result page. The result tables are
 * regular enough that a small parser is safer than pulling in a DOM library
 * for one route.
 */
export function parseIqdbResults(html: string): ReverseResult[] {
  const pagesStart = html.indexOf("id='pages'") >= 0
    ? html.indexOf("<div id='pages'")
    : html.indexOf('id="pages"');
  const start = pagesStart >= 0 ? pagesStart : 0;
  const formIndex = html.indexOf('<form action="/"', start);
  const section = html.slice(start, formIndex > start ? formIndex : undefined);
  const tables = section.match(/<table[^>]*>[\s\S]*?<\/table>/gi) ?? [];
  const seen = new Set<string>();
  const results: ReverseResult[] = [];

  for (const table of tables) {
    const similarityMatch = table.match(/(\d+(?:\.\d+)?)%\s*similarity/i);
    if (!similarityMatch) continue;

    const linkMatch = table.match(/<a[^>]+href="([^"]+)"[^>]*>\s*<img/i);
    const href = absoluteUrl(linkMatch?.[1] ?? "");
    if (!href || seen.has(href)) continue;

    const imageMatch = table.match(/<img[^>]+src="([^"]+)"/i);
    const serviceMatch = table.match(
      /class="service-icon"[^>]*>\s*([^<]+)/i,
    );
    const service = decodeEntities(serviceMatch?.[1] ?? "").trim() ||
      new URL(href).hostname.replace(/^www\./, "");

    const rawMeta = `${attribute(table, "title")} ${attribute(table, "alt")}`.trim();
    const tags = tagsFromText(rawMeta);
    const title = tags.length
      ? tags.slice(0, 3).map(humanizeTag).join(" · ")
      : `Match on ${service}`;

    const dimensionMatch = table.match(
      /<td>\s*(\d+)\s*(?:×|&#215;|&times;|x)\s*(\d+)\s*(?:\[([^\]]+)\])?\s*<\/td>/i,
    );
    const ratingMatch = table.match(/Rating:\s*([a-z])\b/i);
    const rawRating = dimensionMatch?.[3] ?? ratingMatch?.[1] ?? null;
    const rating = rawRating ? decodeEntities(rawRating).trim() : null;

    seen.add(href);
    results.push({
      id: `iqdb-${results.length}-${service.toLowerCase().replace(/\W+/g, "-")}`,
      title,
      url: href,
      thumbnail: absoluteUrl(imageMatch?.[1] ?? ""),
      similarity: Math.min(100, Math.round(Number(similarityMatch[1]))),
      service,
      tags,
      pixivId: extractPixivId(href),
      dimensions: dimensionMatch
        ? `${dimensionMatch[1]} × ${dimensionMatch[2]}`
        : null,
      rating,
      nsfw: looksNsfw(table),
    });

    if (results.length >= 12) break;
  }

  return results;
}

function stringValue(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return String(value);
  return "";
}

function tagList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => stringValue(item))
      .flatMap((item) => item.split(/,\s*/))
      .filter(Boolean)
      .slice(0, 10);
  }
  const text = stringValue(value);
  return text
    ? text.split(/,\s*/).map((item) => item.trim()).filter(Boolean).slice(0, 10)
    : [];
}

type SauceHeader = {
  similarity?: string;
  thumbnail?: string;
  index_name?: string;
};

type SauceItem = {
  header?: SauceHeader;
  data?: Record<string, unknown>;
};

export function normalizeSauceNaoResults(payload: unknown): ReverseResult[] {
  const root = payload as { results?: SauceItem[] } | null;
  if (!root?.results?.length) return [];

  return root.results
    .map((item, index): ReverseResult | null => {
      const data = item.data ?? {};
      const header = item.header ?? {};
      const similarity = Number.parseFloat(header.similarity ?? "0");
      const pixivId = stringValue(data.pixiv_id) || null;
      const extUrls = Array.isArray(data.ext_urls)
        ? data.ext_urls.map((url) => stringValue(url)).filter(Boolean)
        : [];
      const sourceUrl = extUrls[0] ||
        (pixivId ? `https://www.pixiv.net/artworks/${pixivId}` : "");
      const url = absoluteUrl(sourceUrl);
      if (!url || !Number.isFinite(similarity)) return null;

      const tags = [
        ...tagList(data.characters),
        ...tagList(data.material),
        ...tagList(data.part),
      ].slice(0, 10);
      const rawTitle =
        stringValue(data.title) ||
        stringValue(data.jp_name) ||
        stringValue(data.eng_name) ||
        stringValue(data.source) ||
        "SauceNAO match";
      const service = stringValue(header.index_name) || "SauceNAO";
      const thumbnail = absoluteUrl(header.thumbnail ?? "");
      const rating = stringValue(data.rating) || null;

      return {
        id: `saucenao-${index}-${pixivId ?? service.toLowerCase().replace(/\W+/g, "-")}`,
        title: rawTitle,
        url,
        thumbnail,
        similarity: Math.min(100, Math.round(similarity)),
        service,
        tags,
        pixivId,
        dimensions: null,
        rating,
        nsfw: looksNsfw(`${rating ?? ""} ${tags.join(" ")}`),
      };
    })
    .filter((result): result is ReverseResult => Boolean(result))
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 12);
}
