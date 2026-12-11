import { env, features } from "../../config/env";

export interface LegitimateInstagramMetadata {
  authorName: string | null;
  thumbnailUrl: string | null;
  oEmbedTitle: string | null;
  accessible: boolean;
}

/**
 * Queries Instagram's official Meta Graph oEmbed API ONLY when
 * INSTAGRAM_OEMBED_ACCESS_TOKEN is configured.
 * Never scrapes private content or extracts unauthorized video URLs.
 */
export async function fetchLegitimateInstagramMetadata(
  normalizedUrl: string
): Promise<LegitimateInstagramMetadata> {
  if (!features.instagramOEmbed) {
    return {
      authorName: null,
      thumbnailUrl: null,
      oEmbedTitle: null,
      accessible: false,
    };
  }

  try {
    const endpoint = new URL("https://graph.facebook.com/v19.0/instagram_oembed");
    endpoint.searchParams.set("url", normalizedUrl);
    endpoint.searchParams.set("access_token", env.INSTAGRAM_OEMBED_ACCESS_TOKEN);
    endpoint.searchParams.set("omitscript", "true");

    const response = await fetch(endpoint.toString(), {
      method: "GET",
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      return {
        authorName: null,
        thumbnailUrl: null,
        oEmbedTitle: null,
        accessible: false,
      };
    }

    const payload = (await response.json()) as {
      author_name?: string;
      thumbnail_url?: string;
      title?: string;
    };

    const oEmbedTitle = typeof payload.title === "string" && payload.title.trim() ? payload.title.trim() : null;
    const authorName =
      typeof payload.author_name === "string" && payload.author_name.trim()
        ? payload.author_name.trim()
        : null;
    const thumbnailUrl =
      typeof payload.thumbnail_url === "string" && payload.thumbnail_url.startsWith("https://")
        ? payload.thumbnail_url
        : null;

    return {
      authorName,
      thumbnailUrl,
      oEmbedTitle,
      accessible: Boolean(oEmbedTitle),
    };
  } catch {
    return {
      authorName: null,
      thumbnailUrl: null,
      oEmbedTitle: null,
      accessible: false,
    };
  }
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
    parts.push(`Creator: ${input.authorName.trim()}`);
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
