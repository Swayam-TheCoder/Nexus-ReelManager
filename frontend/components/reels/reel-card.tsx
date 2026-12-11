"use client";

import React from "react";
import Link from "next/link";
import { CheckCircle2, Circle, ExternalLink, Eye, Film, Sparkles } from "lucide-react";
import { CategoryIcon } from "@/components/category-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, formatShortDate } from "@/lib/utils";
import type { Reel, ReelPriority } from "@/types/nexus";

const PRIORITY_STYLES: Record<ReelPriority, { label: string; className: string }> = {
  HIGH: {
    label: "High Priority",
    className: "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400",
  },
  MEDIUM: {
    label: "Medium",
    className: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  },
  LOW: {
    label: "Low",
    className: "border-border bg-secondary text-muted-foreground",
  },
};

interface ReelCardProps {
  reel: Reel;
  view?: "grid" | "list";
  onToggleWatched?: (reel: Reel) => void;
}

export function ReelCard({ reel, view = "grid", onToggleWatched }: ReelCardProps) {
  const priorityStyle = PRIORITY_STYLES[reel.priority];

  if (view === "list") {
    return (
      <div className="group flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/40 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-gradient-to-br from-primary/15 via-violet-500/10 to-background">
            {reel.thumbnailUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={reel.thumbnailUrl}
                alt={reel.title || "Reel thumbnail"}
                className="h-full w-full object-cover"
              />
            ) : (
              <Film className="h-6 w-6 text-primary/80" />
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/focus/${reel.id}`}
                className="truncate text-sm font-semibold text-foreground hover:text-primary"
              >
                {reel.title || `Reel ${reel.shortcode}`}
              </Link>
              <Badge variant={reel.watched ? "success" : "secondary"} className="text-[11px]">
                {reel.watched ? "Watched" : "Unwatched"}
              </Badge>
              <span
                className={cn(
                  "rounded-full border px-2 py-0.5 text-[11px] font-medium",
                  priorityStyle.className
                )}
              >
                {priorityStyle.label}
              </span>
            </div>

            {reel.aiSummary && (
              <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                {reel.aiSummary}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {reel.category && (
                <Badge variant="outline" className="gap-1 text-[11px]">
                  <CategoryIcon name={reel.category.icon} className="h-3 w-3" />
                  {reel.category.name}
                </Badge>
              )}
              {reel.personalTags.map((tag) => (
                <span
                  key={tag.id}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[11px] text-foreground"
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: tag.color || "#6366f1" }}
                  />
                  {tag.name}
                </span>
              ))}
              <span className="text-[11px] text-muted-foreground">
                Added {formatShortDate(reel.createdAt)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {onToggleWatched && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onToggleWatched(reel)}
              title={reel.watched ? "Mark as unwatched" : "Mark as watched"}
            >
              {reel.watched ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              ) : (
                <Circle className="h-4 w-4 text-muted-foreground" />
              )}
            </Button>
          )}
          <Button asChild size="sm">
            <Link href={`/focus/${reel.id}`}>
              <Eye className="h-3.5 w-3.5" />
              Focus Mode
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="group flex flex-col justify-between overflow-hidden rounded-xl border border-border bg-card transition-all hover:border-primary/40 hover:shadow-md">
      <div>
        {/* Visual header / Fallback artwork */}
        <div className="relative flex h-36 items-center justify-center overflow-hidden border-b border-border bg-gradient-to-br from-primary/15 via-violet-500/10 to-muted/40">
          {reel.thumbnailUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={reel.thumbnailUrl}
              alt={reel.title || "Reel thumbnail"}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 text-center px-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-background/80 text-primary shadow-sm backdrop-blur-sm">
                <Sparkles className="h-5 w-5" />
              </div>
              <span className="font-mono text-[11px] text-muted-foreground">
                @{reel.authorName || reel.shortcode}
              </span>
            </div>
          )}

          <div className="absolute left-3 top-3 flex items-center gap-1.5">
            <Badge variant={reel.watched ? "success" : "secondary"} className="backdrop-blur-sm">
              {reel.watched ? "Watched" : "Unwatched"}
            </Badge>
          </div>
          <div className="absolute right-3 top-3">
            <span
              className={cn(
                "rounded-full border px-2 py-0.5 text-[10px] font-semibold backdrop-blur-sm",
                priorityStyle.className
              )}
            >
              {reel.priority}
            </span>
          </div>
        </div>

        <div className="space-y-3 p-4">
          <div className="space-y-1">
            {reel.category && (
              <div className="flex items-center gap-1.5 text-xs font-medium text-primary">
                <CategoryIcon name={reel.category.icon} className="h-3.5 w-3.5" />
                <span className="truncate">{reel.category.name}</span>
              </div>
            )}
            <Link
              href={`/focus/${reel.id}`}
              className="block line-clamp-2 text-sm font-semibold leading-snug text-foreground hover:text-primary"
            >
              {reel.title || `Instagram Reel (${reel.shortcode})`}
            </Link>
          </div>

          {(reel.aiSummary || reel.description) && (
            <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
              {reel.aiSummary || reel.description}
            </p>
          )}

          {reel.personalTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {reel.personalTags.map((tag) => (
                <span
                  key={tag.id}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 px-2 py-0.5 text-[11px] text-foreground"
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: tag.color || "#6366f1" }}
                  />
                  {tag.name}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border bg-muted/20 px-4 py-2.5">
        <span className="text-[11px] text-muted-foreground">
          {formatShortDate(reel.createdAt)}
        </span>
        <div className="flex items-center gap-1.5">
          {onToggleWatched && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => onToggleWatched(reel)}
              title={reel.watched ? "Mark as unwatched" : "Mark as watched"}
            >
              {reel.watched ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Circle className="h-3.5 w-3.5 text-muted-foreground" />
              )}
            </Button>
          )}
          <Button asChild variant="ghost" size="icon" className="h-7 w-7" title="Open on Instagram">
            <a href={reel.instagramUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </Button>
          <Button asChild size="sm" className="h-7 px-2.5 text-xs">
            <Link href={`/focus/${reel.id}`}>Focus</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
