import { NextResponse } from "next/server";

export const runtime = "nodejs";

const PIXIV_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
  Referer: "https://www.pixiv.net/",
  Accept: "application/json, text/plain, */*",
  "Accept-Language": "en-US,en;q=0.9,ja;q=0.7",
};

type PixivTag = {
  tag?: string;
  translation?: { en?: string };
};

type PixivBody = {
  illustId?: string;
  illustTitle?: string;
  userId?: string;
  userName?: string;
  userAccount?: string;
  width?: number;
  height?: number;
  pageCount?: number;
  xRestrict?: number;
  illustType?: number;
  createDate?: string;
  bookmarkCount?: number;
  likeCount?: number;
  viewCount?: number;
  urls?: {
    mini?: string;
    thumb?: string;
    small?: string;
    regular?: string;
    original?: string;
  };
  tags?: { tags?: PixivTag[] };
};

type PixivResponse = {
  error?: boolean;
  message?: string;
  body?: PixivBody;
};

const ILLUST_TYPES = ["Illustration", "Manga", "Ugoira"] as const;

function proxied(url?: string) {
  return url ? `/api/pixiv/image?url=${encodeURIComponent(url)}` : null;
}

function safeCount(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id")?.trim() ?? "";

  if (!/^\d{1,12}$/.test(id)) {
    return NextResponse.json(
      { error: "Enter a numeric Pixiv artwork ID." },
      { status: 400 },
    );
  }

  try {
    const response = await fetch(
      `https://www.pixiv.net/ajax/illust/${id}?lang=en`,
      {
        headers: PIXIV_HEADERS,
        cache: "no-store",
      },
    );

    if (!response.ok) {
      return NextResponse.json(
        {
          error:
            "Pixiv did not return this artwork. It may be private, deleted, region-restricted, or require a Pixiv login.",
        },
        { status: 404 },
      );
    }

    const payload = (await response.json()) as PixivResponse;
    const body = payload.body;
    if (payload.error || !body?.illustId) {
      return NextResponse.json(
        {
          error:
            "Pixiv did not return this artwork. It may be private, deleted, or require a Pixiv login.",
        },
        { status: 404 },
      );
    }

    const tags = (body.tags?.tags ?? [])
      .map((item) => item.translation?.en?.trim() || item.tag?.trim())
      .filter((tag): tag is string => Boolean(tag))
      .slice(0, 20);

    const image = body.urls?.regular ?? body.urls?.small ?? body.urls?.thumb;
    const thumb = body.urls?.thumb ?? body.urls?.small;
    const pageCount = Math.max(1, safeCount(body.pageCount));
    const illustType = safeCount(body.illustType);
    const typeLabel = ILLUST_TYPES[illustType] ?? "Artwork";

    return NextResponse.json(
      {
        artwork: {
          id: body.illustId,
          title: body.illustTitle?.trim() || `Artwork ${body.illustId}`,
          author: {
            id: body.userId ?? "",
            name: body.userName?.trim() || "Unknown artist",
            account: body.userAccount?.trim() || "",
          },
          tags,
          createDate: body.createDate ?? "",
          pageCount,
          width: safeCount(body.width),
          height: safeCount(body.height),
          typeLabel,
          isUgoira: illustType === 2,
          xRestrict: safeCount(body.xRestrict),
          views: safeCount(body.viewCount),
          bookmarks: safeCount(body.bookmarkCount),
          likes: safeCount(body.likeCount),
          image: proxied(image),
          thumb: proxied(thumb),
          pageUrl: `https://www.pixiv.net/artworks/${body.illustId}`,
        },
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      },
    );
  } catch {
    return NextResponse.json(
      { error: "Could not reach Pixiv. Check your connection and try again." },
      { status: 502 },
    );
  }
}
