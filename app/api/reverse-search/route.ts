import { NextResponse } from "next/server";
import {
  normalizeSauceNaoResults,
  parseIqdbResults,
} from "@/lib/reverse-search";

export const runtime = "nodejs";
export const maxDuration = 90;

const MAX_UPLOAD = 10 * 1024 * 1024;
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

function jsonError(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function GET() {
  return NextResponse.json({
    providers: {
      iqdb: true,
      saucenao: Boolean(process.env.SAUCENAO_API_KEY?.trim()),
    },
  });
}

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError("Could not read the uploaded image.", 400);
  }

  const file = form.get("file");
  const providerRaw = form.get("provider");
  const provider = providerRaw === "saucenao" ? "saucenao" : "iqdb";

  if (!(file instanceof File)) {
    return jsonError("Choose an image to search with.", 400);
  }
  if (file.size === 0) {
    return jsonError("That image is empty.", 400);
  }
  if (file.size > MAX_UPLOAD) {
    return jsonError("Images must be 10 MB or smaller.", 413);
  }
  if (file.type && !file.type.startsWith("image/")) {
    return jsonError("Upload an image file.", 415);
  }

  if (provider === "saucenao") {
    const key = process.env.SAUCENAO_API_KEY?.trim();
    if (!key) {
      return jsonError(
        "SauceNAO needs a SAUCENAO_API_KEY. Add one to the server environment, or use IQDB instead.",
        503,
      );
    }

    try {
      const body = new FormData();
      body.append("file", file, file.name || "reverse-search.jpg");
      body.append("api_key", key);
      body.append("output_type", "2");
      body.append("numres", "10");
      body.append("db", "999");
      body.append("minsim", "50");

      const response = await fetch("https://saucenao.com/search.php", {
        method: "POST",
        body,
        headers: { Accept: "application/json", "User-Agent": UA },
        cache: "no-store",
        signal: AbortSignal.timeout(75_000),
      });
      const text = await response.text();
      let payload: { header?: { status?: number; message?: string } } | null =
        null;
      try {
        payload = JSON.parse(text) as {
          header?: { status?: number; message?: string };
        };
      } catch {
        payload = null;
      }

      const status = payload?.header?.status;
      if (!response.ok || status === undefined || status < 0) {
        const message =
          payload?.header?.message ||
          "SauceNAO did not accept the search. Check the API key and try again.";
        return jsonError(message, response.status === 429 ? 429 : 502);
      }

      const results = normalizeSauceNaoResults(payload);
      return NextResponse.json({
        provider,
        results,
        note: results.length
          ? "SauceNAO compares against its own index; similarity scores are not guarantees."
          : "SauceNAO returned no matches above the 50% threshold.",
      });
    } catch (error) {
      const timedOut =
        error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError");
      return jsonError(
        timedOut
          ? "SauceNAO took too long to answer. Try again in a moment."
          : "Could not reach SauceNAO. Try again in a moment.",
        timedOut ? 504 : 502,
      );
    }
  }

  try {
    const body = new FormData();
    body.append("file", file, file.name || "reverse-search.jpg");
    body.append("services[]", "1");
    body.append("services[]", "2");
    body.append("services[]", "3");

    const response = await fetch("https://iqdb.org/", {
      method: "POST",
      body,
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
        Referer: "https://iqdb.org/",
        "User-Agent": UA,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(75_000),
    });

    if (!response.ok) {
      return jsonError(
        `IQDB returned ${response.status}. It may be busy — try again in a minute.`,
        response.status === 429 ? 429 : 502,
      );
    }

    const html = await response.text();
    const results = parseIqdbResults(html);

    return NextResponse.json({
      provider,
      results,
      note: results.length
        ? "IQDB matches its anime-image boards and can queue requests. A slow answer is normal."
        : "IQDB returned no matches. Try the full image or a less-cropped version.",
    });
  } catch (error) {
    const timedOut =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    return jsonError(
      timedOut
        ? "IQDB took longer than 75 seconds. It is probably queueing — try again."
        : "Could not reach IQDB. Try again in a moment.",
      timedOut ? 504 : 502,
    );
  }
}
