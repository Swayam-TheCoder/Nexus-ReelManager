"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, ExternalLink, Film, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { reelsService } from "@/services/nexus.service";

interface InstagramEmbedProps {
  reelId?: string;
  instagramUrl: string;
  shortcode: string;
  title?: string | null;
}

type EmbedViewState = "checking" | "loading_player" | "ready" | "fallback";

export function InstagramEmbed({
  reelId,
  instagramUrl,
  shortcode,
  title,
}: InstagramEmbedProps) {
  const [embedState, setEmbedState] = useState<EmbedViewState>(
    reelId ? "checking" : "loading_player"
  );
  const [embedUrl, setEmbedUrl] = useState<string>(
    `https://www.instagram.com/reel/${shortcode}/embed/`
  );
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [iframeHeight, setIframeHeight] = useState<number>(660);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    const defaultEmbedUrl = `https://www.instagram.com/reel/${shortcode}/embed/`;
    setEmbedUrl(defaultEmbedUrl);
    setFallbackReason(null);
    setIframeHeight(660);

    if (!reelId) {
      setEmbedState("loading_player");
      return () => {
        active = false;
      };
    }

    setEmbedState("checking");

    reelsService
      .getEmbedStatus(reelId)
      .then((res) => {
        if (!active) return;
        const status = res.embedStatus;
        setEmbedUrl(status.embedUrl || defaultEmbedUrl);

        if (!status.playableInline) {
          setFallbackReason(
            status.reason ||
              "Inline playback is unavailable for this Reel on Instagram. Open it directly on Instagram to watch."
          );
          setEmbedState("fallback");
          return;
        }

        setEmbedState("loading_player");
      })
      .catch(() => {
        if (!active) return;
        // If status precheck fails transiently, still attempt official iframe directly
        setEmbedState("loading_player");
      });

    return () => {
      active = false;
    };
  }, [reelId, shortcode, reloadKey]);

  useEffect(() => {
    if (embedState !== "loading_player") return;

    const timer = window.setTimeout(() => {
      setEmbedState((prev) => {
        if (prev === "loading_player") {
          setFallbackReason(
            "Instagram's embedded player took too long to respond or was blocked by your browser."
          );
          return "fallback";
        }
        return prev;
      });
    }, 10000);

    return () => window.clearTimeout(timer);
  }, [embedState, reloadKey]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (
        typeof event.origin !== "string" ||
        (!event.origin.endsWith(".instagram.com") &&
          event.origin !== "https://www.instagram.com")
      ) {
        return;
      }

      if (typeof event.data !== "string") return;

      try {
        const parsed = JSON.parse(event.data) as {
          type?: string;
          details?: { height?: number };
        };
        if (
          parsed?.type === "MEASURE" &&
          typeof parsed.details?.height === "number" &&
          parsed.details.height >= 400
        ) {
          setIframeHeight(Math.min(Math.max(Math.round(parsed.details.height), 480), 860));
        }
      } catch {
        // Ignore unrelated postMessage payloads
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  const showIframe = embedState === "loading_player" || embedState === "ready";

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex min-h-[520px] w-full max-w-[400px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        {(embedState === "checking" || embedState === "loading_player") && (
          <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-card/95 p-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Film className="h-6 w-6 animate-pulse" />
            </div>
            <p className="text-sm font-medium">
              {embedState === "checking"
                ? "Checking official Instagram embed…"
                : "Loading interactive Instagram Reel player…"}
            </p>
            <p className="text-xs text-muted-foreground">
              Only this selected Reel is loaded — no feed or autoplay queue.
            </p>
          </div>
        )}

        {embedState === "fallback" ? (
          <div
            data-testid="instagram-embed-fallback"
            className="flex flex-col items-center justify-center gap-4 p-6 text-center"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <AlertCircle className="h-7 w-7" />
            </div>
            <div className="space-y-1.5">
              <h4 className="font-semibold">Inline playback unavailable</h4>
              <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
                {fallbackReason ||
                  "Instagram restricted inline playback for this Reel (e.g., licensed audio, privacy settings, or browser embed blocking)."}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button asChild size="sm">
                <a href={instagramUrl} target="_blank" rel="noopener noreferrer">
                  Open on Instagram
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setReloadKey((k) => k + 1)}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry Embed
              </Button>
            </div>
          </div>
        ) : showIframe ? (
          <iframe
            key={`${shortcode}-${reloadKey}`}
            src={embedUrl}
            title={title || `Instagram Reel (${shortcode})`}
            className="w-full border-0 bg-background"
            style={{ height: `${iframeHeight}px` }}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            onLoad={() => setEmbedState("ready")}
            onError={() => {
              setFallbackReason(
                "Instagram's official embedded player failed to load inside this browser frame."
              );
              setEmbedState("fallback");
            }}
          />
        ) : null}
      </div>

      <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
        <a
          href={instagramUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
        >
          Open on Instagram
          <ExternalLink className="h-3 w-3" />
        </a>
        <span>•</span>
        <span className="font-mono">{shortcode}</span>
      </div>
    </div>
  );
}
