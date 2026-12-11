"use client";

import React, { useEffect, useRef, useState } from "react";
import { ExternalLink, Film, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

declare global {
  interface Window {
    instgrm?: {
      Embeds?: {
        process: () => void;
      };
    };
  }
}

interface InstagramEmbedProps {
  instagramUrl: string;
  shortcode: string;
  title?: string | null;
}

export function InstagramEmbed({ instagramUrl, shortcode, title }: InstagramEmbedProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [embedState, setEmbedState] = useState<"loading" | "ready" | "fallback">("loading");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setEmbedState("loading");

    const processEmbed = () => {
      if (!active) return;
      if (window.instgrm?.Embeds) {
        window.instgrm.Embeds.process();
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.instagram.com/embed.js"]'
    );

    if (existingScript) {
      processEmbed();
    } else {
      const script = document.createElement("script");
      script.src = "https://www.instagram.com/embed.js";
      script.async = true;
      script.onload = processEmbed;
      script.onerror = () => {
        if (active) setEmbedState("fallback");
      };
      document.body.appendChild(script);
    }

    // Detect whether Instagram rendered an iframe inside the container within a reasonable window
    const checkTimer = setInterval(() => {
      if (!active || !containerRef.current) return;
      const iframe = containerRef.current.querySelector("iframe");
      if (iframe) {
        setEmbedState("ready");
        clearInterval(checkTimer);
      }
    }, 350);

    const timeoutTimer = setTimeout(() => {
      if (!active || !containerRef.current) return;
      const iframe = containerRef.current.querySelector("iframe");
      if (!iframe) {
        setEmbedState("fallback");
      }
      clearInterval(checkTimer);
    }, 6500);

    return () => {
      active = false;
      clearInterval(checkTimer);
      clearTimeout(timeoutTimer);
    };
  }, [instagramUrl, reloadKey]);

  return (
    <div className="flex flex-col items-center">
      <div
        key={reloadKey}
        ref={containerRef}
        className="relative flex min-h-[460px] w-full max-w-[420px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-border bg-card p-3 shadow-sm"
      >
        {embedState === "loading" && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-card/90 p-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Film className="h-6 w-6 animate-pulse" />
            </div>
            <p className="text-sm font-medium">Loading official Instagram embed…</p>
            <p className="text-xs text-muted-foreground">
              Only this selected Reel is loaded — no feed or autoplay queue.
            </p>
          </div>
        )}

        {embedState === "fallback" ? (
          <div className="flex flex-col items-center justify-center gap-4 p-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-violet-500/20 text-primary">
              <Film className="h-7 w-7" />
            </div>
            <div className="space-y-1.5">
              <h4 className="font-semibold">Official embed unavailable here</h4>
              <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
                Instagram may restrict embedding for this Reel or browser privacy settings blocked{" "}
                <code className="font-mono">instagram.com</code>.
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
        ) : (
          <blockquote
            className="instagram-media w-full"
            data-instgrm-permalink={`${instagramUrl}?utm_source=ig_embed`}
            data-instgrm-version="14"
            style={{
              background: "transparent",
              border: 0,
              margin: "0 auto",
              maxWidth: "400px",
              width: "100%",
            }}
          >
            <a href={instagramUrl} target="_blank" rel="noopener noreferrer">
              {title || `Instagram Reel (${shortcode})`}
            </a>
          </blockquote>
        )}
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
