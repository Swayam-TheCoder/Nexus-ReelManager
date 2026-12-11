"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FolderTree,
  Library,
  Loader2,
  PlusCircle,
  Sparkles,
} from "lucide-react";
import { CategoryIcon } from "@/components/category-icon";
import { AppShell } from "@/components/layout/app-shell";
import { ReelCard } from "@/components/reels/reel-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api";
import { reelsService } from "@/services/nexus.service";
import type { DashboardData, Reel } from "@/types/nexus";

export default function DashboardPage() {
  const { toast } = useToast();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [quickUrl, setQuickUrl] = useState("");
  const [quickSubmitting, setQuickSubmitting] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await reelsService.dashboard();
      setData(res);
    } catch (err) {
      toast({
        type: "error",
        title: "Could not load dashboard",
        description: err instanceof ApiError ? err.message : "Please try refreshing.",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickUrl.trim()) return;
    setQuickSubmitting(true);
    try {
      const res = await reelsService.create({
        instagramUrl: quickUrl.trim(),
        priority: "MEDIUM",
      });
      setQuickUrl("");
      toast({
        type: "info",
        title:
          res.reel.status === "NEEDS_INPUT"
            ? "Reel saved — context needed"
            : "Reel added to Review Queue",
        description:
          res.reel.status === "NEEDS_INPUT"
            ? "Instagram content wasn't accessible automatically. Open Review Queue or Add Reel to add context."
            : "Review and approve it before adding to your permanent library.",
      });
      await loadDashboard();
    } catch (err) {
      toast({
        type: "error",
        title: "Could not add Reel",
        description: err instanceof ApiError ? err.message : "Check the Instagram URL.",
      });
    } finally {
      setQuickSubmitting(false);
    }
  };

  const handleToggleWatched = async (reel: Reel) => {
    try {
      await reelsService.toggleWatched(reel.id, !reel.watched);
      await loadDashboard();
    } catch (err) {
      toast({
        type: "error",
        title: "Update failed",
        description: err instanceof ApiError ? err.message : "Could not update watched status.",
      });
    }
  };

  const totalCategoryReels =
    data?.categoryDistribution.reduce((sum, item) => sum + item.count, 0) || 0;

  return (
    <AppShell>
      <div className="space-y-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Knowledge Dashboard</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Your intentional learning overview — review pending Reels, track progress, and jump back into Focus Mode.
            </p>
          </div>
          <Button asChild>
            <Link href="/add">
              <PlusCircle className="h-4 w-4" />
              Add Reel
            </Link>
          </Button>
        </div>

        {/* Quick Add Reel */}
        <Card className="border-primary/20 bg-gradient-to-r from-primary/5 via-card to-card">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" />
              Quick Add Instagram Reel
            </CardTitle>
            <CardDescription>
              Paste an Instagram Reel link to capture it into your review pipeline. For full context &amp; AI analysis, use the dedicated Add Reel page.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleQuickAdd} className="flex flex-col gap-2.5 sm:flex-row">
              <Input
                value={quickUrl}
                onChange={(e) => setQuickUrl(e.target.value)}
                placeholder="https://www.instagram.com/reel/..."
                aria-label="Instagram Reel URL"
                className="flex-1"
              />
              <Button type="submit" disabled={quickSubmitting || !quickUrl.trim()}>
                {quickSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Capture Reel"}
              </Button>
              <Button asChild variant="outline">
                <Link href="/add">With Context &amp; AI</Link>
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Stats Grid */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-28 w-full" />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>Saved in Library</CardDescription>
                <Library className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">{data?.stats.totalSavedReels ?? 0}</p>
                <p className="mt-1 text-xs text-muted-foreground">Approved knowledge Reels</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>Categories</CardDescription>
                <FolderTree className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">{data?.stats.totalCategories ?? 0}</p>
                <p className="mt-1 text-xs text-muted-foreground">Structured topics</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>Watched Reels</CardDescription>
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">{data?.stats.watchedReels ?? 0}</p>
                <p className="mt-1 text-xs text-muted-foreground">Completed in Focus Mode</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>Pending Review</CardDescription>
                <Clock className="h-4 w-4 text-amber-500" />
              </CardHeader>
              <CardContent>
                <div className="flex items-baseline justify-between">
                  <p className="text-3xl font-bold">{data?.stats.pendingReviewReels ?? 0}</p>
                  {(data?.stats.pendingReviewReels ?? 0) > 0 && (
                    <Link
                      href="/review"
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      Review now →
                    </Link>
                  )}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data?.stats.needsInputReels ?? 0} awaiting user context
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Category Distribution + Recently Watched */}
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-1">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Category Distribution</CardTitle>
                <Link href="/categories" className="text-xs text-primary hover:underline">
                  Manage
                </Link>
              </div>
              <CardDescription>Approved Reels across your topics</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {loading ? (
                <Skeleton className="h-40 w-full" />
              ) : !data?.categoryDistribution.length ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  Approve your first Reel to see category insights here.
                </p>
              ) : (
                data.categoryDistribution.map((cat) => {
                  const pct =
                    totalCategoryReels > 0
                      ? Math.round((cat.count / totalCategoryReels) * 100)
                      : 0;
                  return (
                    <div key={cat.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 font-medium">
                          <CategoryIcon name={cat.icon} className="h-3.5 w-3.5 text-primary" />
                          {cat.name}
                        </span>
                        <span className="font-mono text-muted-foreground">
                          {cat.count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Recently Watched</CardTitle>
                  <CardDescription>Pick up insights you revisited recently</CardDescription>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/history">
                    Full History
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-40 w-full" />
              ) : !data?.recentlyWatchedReels.length ? (
                <div className="rounded-xl border border-dashed border-border py-10 text-center">
                  <p className="text-sm font-medium">No watched Reels yet</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Open a saved Reel in Focus Mode and mark it watched after studying.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {data.recentlyWatchedReels.map((reel) => (
                    <div
                      key={reel.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-accent/40"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/focus/${reel.id}`}
                          className="block truncate text-sm font-medium hover:text-primary"
                        >
                          {reel.title || reel.shortcode}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          {reel.category && (
                            <Badge variant="outline" className="text-[11px]">
                              {reel.category.name}
                            </Badge>
                          )}
                          <span className="text-[11px] text-muted-foreground">
                            Watched{" "}
                            {reel.watchedAt
                              ? new Date(reel.watchedAt).toLocaleDateString()
                              : ""}
                          </span>
                        </div>
                      </div>
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/focus/${reel.id}`}>Revisit</Link>
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Recently Added Reels */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Recently Added to Library</h2>
              <p className="text-xs text-muted-foreground">
                Latest approved Reels ready for distraction-free study
              </p>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/library">
                View All
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-64 w-full" />
              ))}
            </div>
          ) : !data?.recentlyAddedReels.length ? (
            <Card className="border-dashed py-12 text-center">
              <CardContent className="space-y-3 pt-4">
                <p className="text-sm font-medium">Your permanent library is empty</p>
                <p className="mx-auto max-w-md text-xs text-muted-foreground">
                  Add an Instagram Reel URL, enrich it with context or AI summaries, and approve it in the Review Queue.
                </p>
                <Button asChild size="sm">
                  <Link href="/add">Add Your First Reel</Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.recentlyAddedReels.map((reel) => (
                <ReelCard
                  key={reel.id}
                  reel={reel}
                  onToggleWatched={handleToggleWatched}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
