import { env, features } from "../../config/env";

export type MetadataSourceMethod =
  | "official_oembed"
  | "official_embed"
  | "public_opengraph"
  | "unavailable";

export interface LegitimateInstagramMetadata {
  authorName: string | null;
  thumbnailUrl: string | null;
  caption: string | null;
  sourceMethod: MetadataSourceMethod;
  accessible: boolean;
  limitationNote: string | null;
}

const EMBED_USER_AGENT = "Mozilla/5.0 (compatible; NEXUS-KnowledgeLibrary/1.0)";

export function decodeHtmlEntities(input: string): string {
  const named: Record<string, string> = {
    "&amp;": "&",
    "&lt;": "<",
    "&gt;": ">",
    "&quot;": '"',
    "&#39;": "'",
    "&#039;": "'",
    "&#x27;": "'",
    "&apos;": "'",
    "&nbsp;": " ",
  };

  return input
    .replace(/&(amp|lt|gt|quot|apos|nbsp|#39|#039|#x27);/gi, (m) => {
      return named[m.toLowerCase()] ?? m;
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : "";
    });
}

function cleanEmbedCaptionHtml(rawInnerHtml: string): string | null {
  // Remove leading CaptionUsername anchor if present
  let cleaned = rawInnerHtml.replace(
    /^[\s\S]*?<a\b[^>]*class="[^"]*CaptionUsername[^"]*"[^>]*>[\s\S]*?<\/a>/i,
    ""
  );
  // Stop before CaptionComments block if present
  const commentsIdx = cleaned.search(/<div\b[^>]*class="[^"]*CaptionComments[^"]*"/i);
  if (commentsIdx !== -1) {
    cleaned = cleaned.slice(0, commentsIdx);
  }
  // Convert <br> tags into newlines, strip remaining HTML tags, and decode entities
  cleaned = cleaned
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/[ \t]+/g, " ");

  cleaned = decodeHtmlEntities(cleaned)
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Parses author, caption, and thumbnail from Instagram's official public embed HTML.
 * Never extracts unauthorized video/audio stream URLs.
 */
export function parseOfficialEmbedHtml(html: string): {
  authorName: string | null;
  caption: string | null;
  thumbnailUrl: string | null;
} {
  let authorName: string | null = null;
  const userMatch =
    html.match(/class="[^"]*UsernameText[^"]*"[^>]*>([^<]+)</i) ||
    html.match(/class="[^"]*CaptionUsername[^"]*"[^>]*>([^<]+)</i);
  if (userMatch?.[1]) {
    authorName = decodeHtmlEntities(userMatch[1]).trim() || null;
  }

  let caption: string | null = null;
  const captionMatch = html.match(/<div\b[^>]*class="[^"]*Caption[^"]*"[^>]*>([\s\S]*)/i);
  if (captionMatch?.[1]) {
    // Limit search window to avoid parsing entire trailing page script
    const snippet = captionMatch[1].slice(0, 12000);
    caption = cleanEmbedCaptionHtml(snippet);
  }

  let thumbnailUrl: string | null = null;
  const imgTagMatch = html.match(/<img\b[^>]*class="[^"]*EmbeddedMediaImage[^"]*"[^>]*>/i);
  if (imgTagMatch?.[0]) {
    const srcMatch = imgTagMatch[0].match(/\bsrc="([^"]+)"/i);
    if (srcMatch?.[1]) {
      const decodedSrc = decodeHtmlEntities(srcMatch[1]).trim();
      if (decodedSrc.startsWith("https://")) {
        thumbnailUrl = decodedSrc;
      }
    }
  }

  return { authorName, caption, thumbnailUrl };
}

/**
 * Extracts public OpenGraph meta tags (og:description, og:image) when publicly present
 * without bypassing login walls or private accounts.
 */
export function parsePublicOpenGraphHtml(html: string): {
  caption: string | null;
  thumbnailUrl: string | null;
} {
  const getMetaContent = (prop: string): string | null => {
    const regex = new RegExp(
      `<meta\\b[^>]*property=(["'])${prop}\\1[^>]*content=(["'])([\\s\\S]*?)\\2[^>]*>`,
      "i"
    );
    const altRegex = new RegExp(
      `<meta\\b[^>]*content=(["'])([\\s\\S]*?)\\1[^>]*property=(["'])${prop}\\3[^>]*>`,
      "i"
    );
    const match = html.match(regex);
    if (match?.[3]) {
      return decodeHtmlEntities(match[3]).trim();
    }
    const altMatch = html.match(altRegex);
    return altMatch?.[2] ? decodeHtmlEntities(altMatch[2]).trim() : null;
  };

  const ogDesc = getMetaContent("og:description");
  let caption: string | null = null;
  if (ogDesc) {
    // Typical format: `6,549 likes, 13 comments - user on Date: "Actual caption..."`
    const quotedMatch = ogDesc.match(/:\s*"([\s\S]+)"\s*\.?\s*$/);
    caption = (quotedMatch?.[1] ?? ogDesc).trim() || null;
  }

  const ogImage = getMetaContent("og:image");
  const thumbnailUrl = ogImage && ogImage.startsWith("https://") ? ogImage : null;

  return { caption, thumbnailUrl };
}

async function fetchOfficialMetaOEmbed(
  normalizedUrl: string
): Promise<LegitimateInstagramMetadata | null> {
  if (!features.instagramOEmbed) return null;

  try {
    const endpoint = new URL("https://graph.facebook.com/v19.0/instagram_oembed");
    endpoint.searchParams.set("url", normalizedUrl);
    endpoint.searchParams.set("access_token", env.INSTAGRAM_OEMBED_ACCESS_TOKEN);
    endpoint.searchParams.set("omitscript", "true");

    const response = await fetch(endpoint.toString(), {
      method: "GET",
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) return null;

    const payload = (await response.json()) as {
      author_name?: string;
      thumbnail_url?: string;
      title?: string;
    };

    const caption =
      typeof payload.title === "string" && payload.title.trim() ? payload.title.trim() : null;
    const authorName =
      typeof payload.author_name === "string" && payload.author_name.trim()
        ? payload.author_name.trim()
        : null;
    const thumbnailUrl =
      typeof payload.thumbnail_url === "string" && payload.thumbnail_url.startsWith("https://")
        ? payload.thumbnail_url
        : null;

    if (!caption && !authorName) return null;

    return {
      authorName,
      thumbnailUrl,
      caption,
      sourceMethod: "official_oembed",
      accessible: Boolean(caption),
      limitationNote: caption
        ? "Caption retrieved automatically via Meta official Instagram oEmbed API. Spoken audio/transcripts are not provided by oEmbed."
        : "Instagram oEmbed returned creator info without a caption.",
    };
  } catch {
    return null;
  }
}

async function fetchOfficialEmbedMetadata(
  shortcode: string
): Promise<LegitimateInstagramMetadata | null> {
  const candidates = [
    `https://www.instagram.com/reel/${shortcode}/embed/captioned/`,
    `https://www.instagram.com/p/${shortcode}/embed/captioned/`,
  ];

  for (const embedUrl of candidates) {
    try {
      const response = await fetch(embedUrl, {
        method: "GET",
        redirect: "manual",
        headers: {
          "User-Agent": EMBED_USER_AGENT,
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "en-US,en;q=0.9",
        },
        signal: AbortSignal.timeout(6000),
      });

      if (response.status !== 200) {
        continue;
      }

      const html = await response.text();
      const parsed = parseOfficialEmbedHtml(html);

      if (!parsed.caption && !parsed.authorName && !parsed.thumbnailUrl) {
        continue;
      }

      return {
        authorName: parsed.authorName,
        thumbnailUrl: parsed.thumbnailUrl,
        caption: parsed.caption,
        sourceMethod: "official_embed",
        accessible: Boolean(parsed.caption),
        limitationNote: parsed.caption
          ? "Caption, creator, and thumbnail retrieved automatically via Instagram's official public embed. Instagram does not expose audio streams or spoken transcripts via supported embed/oEmbed methods."
          : "Creator metadata was retrieved via official embed, but no caption text was present on this Reel.",
      };
    } catch {
      continue;
    }
  }

  return null;
}

async function fetchPublicOpenGraphMetadata(
  normalizedUrl: string
): Promise<LegitimateInstagramMetadata | null> {
  try {
    let targetUrl = normalizedUrl;
    let response = await fetch(targetUrl, {
      method: "GET",
      redirect: "manual",
      headers: {
        "User-Agent": EMBED_USER_AGENT,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: AbortSignal.timeout(6000),
    });

    // Follow a single canonical instagram.com Reel redirect, never login/challenge redirects
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location") || "";
      if (
        location.startsWith("https://www.instagram.com/") &&
        !location.includes("/accounts/login") &&
        !location.includes("/challenge") &&
        (location.includes("/reel/") || location.includes("/p/"))
      ) {
        targetUrl = location;
        response = await fetch(targetUrl, {
          method: "GET",
          redirect: "manual",
          headers: {
            "User-Agent": EMBED_USER_AGENT,
            Accept: "text/html,application/xhtml+xml",
            "Accept-Language": "en-US,en;q=0.9",
          },
          signal: AbortSignal.timeout(6000),
        });
      }
    }

    if (response.status !== 200) {
      return null;
    }

    const html = await response.text();
    const parsed = parsePublicOpenGraphHtml(html);
    if (!parsed.caption && !parsed.thumbnailUrl) {
      return null;
    }

    return {
      authorName: null,
      thumbnailUrl: parsed.thumbnailUrl,
      caption: parsed.caption,
      sourceMethod: "public_opengraph",
      accessible: Boolean(parsed.caption),
      limitationNote: parsed.caption
        ? "Public caption preview retrieved via OpenGraph metadata. Audio and spoken transcripts are not exposed."
        : null,
    };
  } catch {
    return null;
  }
}

export type InstagramMetadataFetcher = (
  normalizedUrl: string,
  shortcode?: string
) => Promise<LegitimateInstagramMetadata>;

/**
 * Retrieves all legitimately accessible metadata for an Instagram Reel using:
 * 1. Official Meta Graph Instagram oEmbed API (if INSTAGRAM_OEMBED_ACCESS_TOKEN is set)
 * 2. Official Instagram public embed endpoint (/embed/captioned/)
 * 3. Public OpenGraph meta tags fallback (without cookies, login, or scraping bypasses)
 *
 * Never downloads video/audio binaries, never uses session cookies, and never calls private APIs.
 */
async function defaultFetchLegitimateInstagramMetadata(
  normalizedUrl: string,
  shortcode?: string
): Promise<LegitimateInstagramMetadata> {
  const oembed = await fetchOfficialMetaOEmbed(normalizedUrl);
  if (oembed?.accessible) {
    return oembed;
  }

  const extractedShortcode =
    shortcode ?? normalizedUrl.match(/\/reel\/([A-Za-z0-9_-]+)/)?.[1] ?? "";

  if (extractedShortcode) {
    const embedMeta = await fetchOfficialEmbedMetadata(extractedShortcode);
    if (embedMeta?.accessible) {
      return {
        authorName: embedMeta.authorName ?? oembed?.authorName ?? null,
        thumbnailUrl: embedMeta.thumbnailUrl ?? oembed?.thumbnailUrl ?? null,
        caption: embedMeta.caption,
        sourceMethod: "official_embed",
        accessible: true,
        limitationNote: embedMeta.limitationNote,
      };
    }

    const ogMeta = await fetchPublicOpenGraphMetadata(normalizedUrl);
    if (ogMeta?.accessible) {
      return {
        authorName: embedMeta?.authorName ?? oembed?.authorName ?? null,
        thumbnailUrl: ogMeta.thumbnailUrl ?? embedMeta?.thumbnailUrl ?? oembed?.thumbnailUrl ?? null,
        caption: ogMeta.caption,
        sourceMethod: "public_opengraph",
        accessible: true,
        limitationNote: ogMeta.limitationNote,
      };
    }

    if (embedMeta || oembed) {
      const partial = embedMeta ?? oembed!;
      return {
        ...partial,
        accessible: false,
        limitationNote:
          partial.limitationNote ??
          "Instagram did not expose a caption or transcript via supported embed/oEmbed mechanisms.",
      };
    }
  }

  return {
    authorName: null,
    thumbnailUrl: null,
    caption: null,
    sourceMethod: "unavailable",
    accessible: false,
    limitationNote:
      "Instagram did not expose Reel caption, audio, or transcript through supported official embed/oEmbed methods (the Reel may be private, login-gated, or have embedding disabled). Provide optional manual context below.",
  };
}

let activeMetadataFetcher: InstagramMetadataFetcher = defaultFetchLegitimateInstagramMetadata;

export function setInstagramMetadataFetcher(fetcher: InstagramMetadataFetcher): void {
  activeMetadataFetcher = fetcher;
}

export function resetInstagramMetadataFetcher(): void {
  activeMetadataFetcher = defaultFetchLegitimateInstagramMetadata;
}

export type EmbedPlayabilityStatus = "playable" | "copyright_blocked" | "unavailable";

export interface OfficialEmbedPlayability {
  playableInline: boolean;
  status: EmbedPlayabilityStatus;
  embedUrl: string;
  reason: string | null;
}

export function parseOfficialEmbedPlayability(
  html: string,
  shortcode: string
): OfficialEmbedPlayability {
  const embedUrl = `https://www.instagram.com/reel/${shortcode}/embed/`;
  const copyrightMatch = html.match(/\\?"copyright_blocked\\?"\s*:\s*(true|false)/i);
  const isVideoMatch = html.match(/\\?"is_video\\?"\s*:\s*(true|false)/i);
  const hasWatchOnInstagramCard = html.includes("WatchOnInstagram");
  const hasBrokenMarkup =
    html.includes("EmbedBrokenMedia") ||
    html.includes("PolarisErrorRoot") ||
    html.includes("EmbedIsBroken");

  if (copyrightMatch?.[1]?.toLowerCase() === "true" || hasWatchOnInstagramCard) {
    return {
      playableInline: false,
      status: "copyright_blocked",
      embedUrl,
      reason:
        "Instagram disabled inline embedded playback for this Reel (typically due to licensed audio or creator embed restrictions). Use Open on Instagram to watch it directly.",
    };
  }

  if (hasBrokenMarkup) {
    return {
      playableInline: false,
      status: "unavailable",
      embedUrl,
      reason:
        "Instagram could not provide an inline embed for this Reel (it may be private, deleted, or login-restricted). Use Open on Instagram to check it directly.",
    };
  }

  if (
    copyrightMatch?.[1]?.toLowerCase() === "false" ||
    isVideoMatch?.[1]?.toLowerCase() === "true" ||
    html.includes("EmbeddedMedia")
  ) {
    return {
      playableInline: true,
      status: "playable",
      embedUrl,
      reason: null,
    };
  }

  return {
    playableInline: false,
    status: "unavailable",
    embedUrl,
    reason:
      "Instagram did not expose an inline video player for this Reel. Use Open on Instagram to watch it directly.",
  };
}

export type EmbedPlayabilityChecker = (shortcode: string) => Promise<OfficialEmbedPlayability>;

async function defaultCheckOfficialEmbedPlayability(
  shortcode: string
): Promise<OfficialEmbedPlayability> {
  const embedUrl = `https://www.instagram.com/reel/${shortcode}/embed/`;

  try {
    const response = await fetch(embedUrl, {
      method: "GET",
      redirect: "manual",
      headers: {
        "User-Agent": EMBED_USER_AGENT,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: AbortSignal.timeout(6000),
    });

    if (response.status !== 200) {
      return {
        playableInline: false,
        status: "unavailable",
        embedUrl,
        reason:
          "Instagram restricted or could not load the official embed for this Reel. Use Open on Instagram to watch it directly.",
      };
    }

    const html = await response.text();
    return parseOfficialEmbedPlayability(html, shortcode);
  } catch {
    return {
      playableInline: false,
      status: "unavailable",
      embedUrl,
      reason:
        "Could not verify inline embed availability with Instagram right now. You can retry or use Open on Instagram.",
    };
  }
}

let activeEmbedPlayabilityChecker: EmbedPlayabilityChecker =
  defaultCheckOfficialEmbedPlayability;

export function setInstagramEmbedPlayabilityChecker(checker: EmbedPlayabilityChecker): void {
  activeEmbedPlayabilityChecker = checker;
}

export function resetInstagramEmbedPlayabilityChecker(): void {
  activeEmbedPlayabilityChecker = defaultCheckOfficialEmbedPlayability;
}

export async function checkOfficialEmbedPlayability(
  shortcode: string
): Promise<OfficialEmbedPlayability> {
  return activeEmbedPlayabilityChecker(shortcode);
}

export async function fetchLegitimateInstagramMetadata(
  normalizedUrl: string,
  shortcode?: string
): Promise<LegitimateInstagramMetadata> {
  return activeMetadataFetcher(normalizedUrl, shortcode);
}

export function buildAccessibleContextText(input: {
  sourceCaption?: string | null;
  sourceDescription?: string | null;
  sourceTranscript?: string | null;
  personalNotes?: string | null;
  oEmbedTitle?: string | null;
  authorName?: string | null;
}): { combinedText: string; hasSufficientContext: boolean } {
  const parts: string[] = [];

  if (input.oEmbedTitle?.trim()) {
    parts.push(`Official oEmbed Caption/Title: ${input.oEmbedTitle.trim()}`);
  }
  if (input.authorName?.trim()) {
    parts.push(`Creator: @${input.authorName.trim().replace(/^@/, "")}`);
  }
  if (input.sourceCaption?.trim()) {
    parts.push(`Caption: ${input.sourceCaption.trim()}`);
  }
  if (input.sourceDescription?.trim()) {
    parts.push(`Description: ${input.sourceDescription.trim()}`);
  }
  if (input.sourceTranscript?.trim()) {
    parts.push(`Transcript: ${input.sourceTranscript.trim()}`);
  }
  if (input.personalNotes?.trim()) {
    parts.push(`User Notes: ${input.personalNotes.trim()}`);
  }

  const substantiveLength = [
    input.oEmbedTitle,
    input.sourceCaption,
    input.sourceDescription,
    input.sourceTranscript,
    input.personalNotes,
  ]
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .map((v) => v.trim())
    .join(" ").length;

  return {
    combinedText: parts.join("\n\n"),
    hasSufficientContext: substantiveLength >= 15,
  };
}
