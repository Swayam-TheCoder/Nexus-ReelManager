import { BadRequestError } from "./errors";

export interface NormalizedInstagramReel {
  shortcode: string;
  normalizedUrl: string;
  embedUrl: string;
}

const VALID_INSTAGRAM_HOSTS = new Set([
  "instagram.com",
  "www.instagram.com",
  "m.instagram.com",
]);

const SHORTCODE_REGEX = /^[A-Za-z0-9_-]{5,32}$/;

/**
 * Validates an Instagram Reel/Post URL, strips tracking query parameters,
 * extracts the shortcode, and normalizes it to a canonical Reel URL.
 */
export function parseInstagramReelUrl(rawUrl: string): NormalizedInstagramReel {
  const trimmed = rawUrl.trim();
  let parsed: URL;

  try {
    parsed = new URL(trimmed);
  } catch {
    throw new BadRequestError("Please enter a valid Instagram Reel URL.", "INVALID_INSTAGRAM_URL");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new BadRequestError("Instagram URL must use http or https.", "INVALID_INSTAGRAM_URL");
  }

  const host = parsed.hostname.toLowerCase();
  if (!VALID_INSTAGRAM_HOSTS.has(host)) {
    throw new BadRequestError(
      "URL must be from instagram.com (e.g. https://www.instagram.com/reel/...).",
      "INVALID_INSTAGRAM_URL"
    );
  }

  const segments = parsed.pathname.split("/").filter(Boolean);
  let shortcode: string | undefined;

  // Formats:
  // /reel/<shortcode>
  // /reels/<shortcode>
  // /p/<shortcode>
  // /<username>/reel/<shortcode>
  if (segments.length >= 2 && (segments[0] === "reel" || segments[0] === "reels" || segments[0] === "p")) {
    shortcode = segments[1];
  } else if (segments.length >= 3 && (segments[1] === "reel" || segments[1] === "reels" || segments[1] === "p")) {
    shortcode = segments[2];
  }

  if (!shortcode || !SHORTCODE_REGEX.test(shortcode)) {
    throw new BadRequestError(
      "Could not extract a valid Instagram Reel shortcode from this URL.",
      "INVALID_INSTAGRAM_SHORTCODE"
    );
  }

  const normalizedUrl = `https://www.instagram.com/reel/${shortcode}/`;
  const embedUrl = `https://www.instagram.com/reel/${shortcode}/embed/`;

  return {
    shortcode,
    normalizedUrl,
    embedUrl,
  };
}
