import { NextResponse } from "next/server";

export const runtime = "nodejs";

const ALLOWED_HOSTS = new Set(["i.pximg.net", "i-cf.pximg.net"]);

const IMAGE_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
  Referer: "https://www.pixiv.net/",
  Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
};

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("url");
  if (!raw) {
    return new NextResponse("Missing image URL.", { status: 400 });
  }

  let source: URL;
  try {
    source = new URL(raw);
  } catch {
    return new NextResponse("Invalid image URL.", { status: 400 });
  }

  if (source.protocol !== "https:" || !ALLOWED_HOSTS.has(source.hostname)) {
    return new NextResponse("That image host is not allowed.", { status: 400 });
  }

  try {
    const response = await fetch(source, {
      headers: IMAGE_HEADERS,
      cache: "force-cache",
    });

    if (!response.ok) {
      return new NextResponse("Pixiv image not available.", {
        status: response.status === 404 ? 404 : 502,
      });
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.startsWith("image/")) {
      return new NextResponse("Pixiv returned a non-image response.", {
        status: 502,
      });
    }

    const buffer = await response.arrayBuffer();
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, s-maxage=86400, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("Could not load the Pixiv image.", { status: 502 });
  }
}
