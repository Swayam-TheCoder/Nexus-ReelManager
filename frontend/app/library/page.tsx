"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { LayoutGrid, List, PlusCircle, Search, SlidersHorizontal } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { ReelCard } from "@/components/reels/reel-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api";
import { categoriesService, personalTagsService, reelsService } from "@/services/nexus.service";
import type { Category, PaginationMeta, PersonalTag, Reel, ReelPriority } from "@/types/nexus";

function LibraryContent() {
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [view, setView] = useState<"grid" | "list">("grid");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryId, setCategoryId] = useState(() => searchParams.get("categoryId") || "");
  const [tagId, setTagId] = useState(() => searchParams.get("tagId") || "");
  const [watched, setWatched] = useState<"" | "true" | "false">("");
  const [priority, setPriority] = useState<"" | ReelPriority>("");
  const [sort, setSort] = useState<"recent" | "watched" | "priority">("recent");
  const [page, setPage] = useState(1);

  const [reels, setReels] = useState<Reel[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [personalTags, setPersonalTags] = useState<PersonalTag[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    Promise.all([categoriesService.list(), personalTagsService.list()])
      .then(([catRes, tagRes]) => {
        setCategories(catRes.categories);
        setPersonalTags(tagRes.personalTags);
      })
      .catch(() => undefined);
  }, []);

  const loadReels = useCallback(async () => {
    setLoading(true);
    try {
      const res = await reelsService.list({
        status: "APPROVED",
        search: debouncedSearch || undefined,
        categoryId: categoryId || undefined,
        tagId: tagId || undefined,
        watched: watched || undefined,
        priority: priority || undefined,
        sort,
        page,
        limit: 12,
      });
      setReels(res.reels);
      setPagination(res.pagination);
    } catch (err) {
      toast({
        type: "error",
        title: "Could not load library",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, categoryId, tagId, watched, priority, sort, page, toast]);

  useEffect(() => {
    void loadReels();
  }, [loadReels]);

  const handleToggleWatched = async (reel: Reel) => {
    try {
      const res = await reelsService.toggleWatched(reel.id, !reel.watched);
      setReels((prev) => prev.map((r) => (r.id === reel.id ? res.reel : r)));
    } catch (err) {
      toast({
        type: "error",
        title: "Failed to update watched status",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    }
  };

  const resetFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setCategoryId("");
    setTagId("");
    setWatched("");
    setPriority("");
    setSort("recent");
    setPage(1);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Reel Library</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Search, filter, and revisit your approved knowledge Reels intentionally.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-lg border border-border bg-card p-0.5">
              <Button
                type="button"
                variant={view === "grid" ? "secondary" : "ghost"}
                size="sm"
                className="h-8 px-2.5"
                onClick={() => setView("grid")}
                aria-label="Grid view"
              >
                <LayoutGrid className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant={view === "list" ? "secondary" : "ghost"}
                size="sm"
                className="h-8 px-2.5"
                onClick={() => setView("list")}
                aria-label="List view"
              >
                <List className="h-4 w-4" />
              </Button>
            </div>
            <Button asChild size="sm">
              <Link href="/add">
                <PlusCircle className="h-4 w-4" />
                Add Reel
              </Link>
            </Button>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <Card>
          <CardContent className="space-y-3 pt-5">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search titles, summaries, notes, categories, or personal tags..."
                className="pl-9"
              />
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by category"
                className="h-9 rounded-lg border border-input bg-background px-3 text-xs"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.parent ? `${cat.parent.name} → ${cat.name}` : cat.name}
                  </option>
                ))}
              </select>

              <select
                value={tagId}
                onChange={(e) => {
                  setTagId(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by personal tag"
                className="h-9 rounded-lg border border-input bg-background px-3 text-xs"
              >
                <option value="">All Personal Tags</option>
                {personalTags.map((tag) => (
                  <option key={tag.id} value={tag.id}>
                    {tag.name}
                  </option>
                ))}
              </select>

              <select
                value={watched}
                onChange={(e) => {
                  setWatched(e.target.value as "" | "true" | "false");
                  setPage(1);
                }}
                aria-label="Filter by watch status"
                className="h-9 rounded-lg border border-input bg-background px-3 text-xs"
              >
                <option value="">Watched &amp; Unwatched</option>
                <option value="false">Unwatched Only</option>
                <option value="true">Watched Only</option>
              </select>

              <select
                value={priority}
                onChange={(e) => {
                  setPriority(e.target.value as "" | ReelPriority);
                  setPage(1);
                }}
                aria-label="Filter by priority"
                className="h-9 rounded-lg border border-input bg-background px-3 text-xs"
              >
                <option value="">All Priorities</option>
                <option value="HIGH">High Priority</option>
                <option value="MEDIUM">Medium Priority</option>
                <option value="LOW">Low Priority</option>
              </select>

              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as "recent" | "watched" | "priority");
                  setPage(1);
                }}
                aria-label="Sort Reels"
                className="h-9 rounded-lg border border-input bg-background px-3 text-xs"
              >
                <option value="recent">Sort: Recently Added</option>
                <option value="watched">Sort: Recently Watched</option>
                <option value="priority">Sort: Priority</option>
              </select>
            </div>
          </CardContent>
        </Card>

        {loading ? (
          <div className={view === "grid" ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "space-y-3"}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className={view === "grid" ? "h-72 w-full" : "h-24 w-full"} />
            ))}
          </div>
        ) : reels.length === 0 ? (
          <Card className="border-dashed py-14 text-center">
            <CardContent className="space-y-3 pt-4">
              <SlidersHorizontal className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="text-base font-semibold">No matching Reels found</p>
              <p className="mx-auto max-w-md text-xs text-muted-foreground">
                Try clearing your filters, or approve pending Reels in your AI Review Queue.
              </p>
              <div className="flex justify-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                  Reset Filters
                </Button>
                <Button asChild size="sm">
                  <Link href="/review">Check Review Queue</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            <div
              className={
                view === "grid" ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "space-y-3"
              }
            >
              {reels.map((reel) => (
                <ReelCard
                  key={reel.id}
                  reel={reel}
                  view={view}
                  onToggleWatched={handleToggleWatched}
                />
              ))}
            </div>

            {pagination && pagination.totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-muted-foreground">
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
                </span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}

export default function LibraryPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <LibraryContent />
    </Suspense>
  );
}
