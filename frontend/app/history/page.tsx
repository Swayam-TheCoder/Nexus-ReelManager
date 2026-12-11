"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, History as HistoryIcon, RotateCcw } from "lucide-react";
import { CategoryIcon } from "@/components/category-icon";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api";
import { formatRelativeDate } from "@/lib/utils";
import { historyService, reelsService } from "@/services/nexus.service";
import type { HistoryData } from "@/types/nexus";

export default function WatchedHistoryPage() {
  const { toast } = useToast();
  const [data, setData] = useState<HistoryData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadHistory = useCallback(async () => {
    try {
      const res = await historyService.get();
      setData(res);
    } catch (err) {
      toast({
        type: "error",
        title: "Failed to load history",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const handleMarkUnwatched = async (reelId: string) => {
    try {
      await reelsService.toggleWatched(reelId, false);
      toast({ type: "info", title: "Moved back to unwatched" });
      await loadHistory();
    } catch (err) {
      toast({
        type: "error",
        title: "Update failed",
        description: err instanceof ApiError ? err.message : "Could not update status.",
      });
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Watched History</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track your intentional learning completion and revisit studied Reels.
          </p>
        </div>

        {loading ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Learning Progress</CardTitle>
                  <CardDescription>
                    {data?.progress.watchedCount ?? 0} of {data?.progress.totalApproved ?? 0}{" "}
                    approved Reels watched
                  </CardDescription>
                </div>
                <span className="font-mono text-2xl font-bold text-primary">
                  {data?.progress.completionRate ?? 0}%
                </span>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${data?.progress.completionRate ?? 0}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{data?.progress.watchedCount ?? 0} completed</span>
                <span>{data?.progress.unwatchedCount ?? 0} remaining to watch</span>
              </div>
            </CardContent>
          </Card>
        )}

        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : !data?.reels.length ? (
          <Card className="border-dashed py-14 text-center">
            <CardContent className="space-y-3 pt-4">
              <HistoryIcon className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="text-base font-semibold">No watched history yet</p>
              <p className="mx-auto max-w-md text-xs text-muted-foreground">
                Open any Reel from your library in Focus Mode and mark it watched when you finish studying it.
              </p>
              <Button asChild size="sm">
                <Link href="/library">Browse Reel Library</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {data.reels.map((reel) => (
              <Card key={reel.id}>
                <CardContent className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                      <Link
                        href={`/focus/${reel.id}`}
                        className="truncate font-semibold hover:text-primary"
                      >
                        {reel.title || reel.shortcode}
                      </Link>
                      {reel.category && (
                        <Badge variant="outline" className="gap-1 text-[11px]">
                          <CategoryIcon name={reel.category.icon} className="h-3 w-3" />
                          {reel.category.name}
                        </Badge>
                      )}
                    </div>
                    {reel.aiSummary && (
                      <p className="line-clamp-2 text-xs text-muted-foreground">{reel.aiSummary}</p>
                    )}
                    <p className="text-[11px] text-muted-foreground">
                      Watched {formatRelativeDate(reel.watchedAt)}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleMarkUnwatched(reel.id)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Mark Unwatched
                    </Button>
                    <Button asChild size="sm">
                      <Link href={`/focus/${reel.id}`}>
                        <Eye className="h-3.5 w-3.5" />
                        Focus Mode
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
