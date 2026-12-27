
import { NextRequest, NextResponse } from "next/server";

const INSTAGRAM_HOSTS = new Set([
  "instagram.com",
  "www.instagram.com",
  "m.instagram.com",
]);

const SHORTCODE_REGEX = /^[A-Za-z0-9_-]{5,32}$/;

function extractInstagramReelUrl(values: string[]): string | null {
  for (const value of values) {
    const matches = value.match(/https?:\/\/[^\s<>"']+/gi) ?? [];

    for (const match of matches) {
      const candidate = match.replace(/[),.;!?]+$/, "");

      try {
        const parsed = new URL(candidate);

        if (!INSTAGRAM_HOSTS.has(parsed.hostname.toLowerCase())) {
          continue;
        }

        const segments = parsed.pathname.split("/").filter(Boolean);

        let shortcode: string | undefined;

        if (
          segments.length >= 2 &&
          ["reel", "reels", "p"].includes(segments[0])
        ) {
          shortcode = segments[1];
        } else if (
          segments.length >= 3 &&
          ["reel", "reels", "p"].includes(segments[1])
        ) {
          shortcode = segments[2];
        }

        if (shortcode && SHORTCODE_REGEX.test(shortcode)) {
          return candidate;
        }
      } catch {
        continue;
      }
    }
  }

  return null;
}

export async function POST(request: NextRequest) {
  let sharedUrl: string | null = null;

  try {
    const formData = await request.formData();

    const values = ["url", "text", "title"].map((key) => {
      const value = formData.get(key);
      return typeof value === "string" ? value.slice(0, 5000) : "";
    });

    sharedUrl = extractInstagramReelUrl(values);
  } catch {
    // Invalid form submission
  }

  const destination = new URL("/share/confirm", request.url);

  if (sharedUrl) {
    destination.searchParams.set("url", sharedUrl);
  } else {
    destination.searchParams.set("error", "invalid_url");
  }

  return NextResponse.redirect(destination, 303);
}
