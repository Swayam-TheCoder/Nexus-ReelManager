"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  ExternalLink,
  Loader2,
  Save,
  Trash2,
} from "lucide-react";
import { AuthGuard } from "@/components/auth/auth-guard";
import { CategoryIcon } from "@/components/category-icon";
import { InstagramEmbed } from "@/components/reels/instagram-embed";
import { PersonalTagPicker } from "@/components/reels/personal-tag-picker";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api";
import { personalTagsService, reelsService } from "@/services/nexus.service";
import type { PersonalTag, Reel } from "@/types/nexus";

export default function FocusModePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { toast } = useToast();

  const [reel, setReel] = useState<Reel | null>(null);
  const [availableTags, setAvailableTags] = useState<PersonalTag[]>([]);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingNotes, setSavingNotes] = useState(false);
  const [updatingWatch, setUpdatingWatch] = useState(false);

  const loadReel = useCallback(async () => {
    if (!params?.id) return;
    try {
      const [reelRes, tagRes] = await Promise.all([
        reelsService.get(params.id),
        personalTagsService.list(),
      ]);
      setReel(reelRes.reel);
      setNotes(reelRes.reel.personalNotes || "");
      setAvailableTags(tagRes.personalTags);
    } catch (err) {
      toast({
        type: "error",
        title: "Reel not found",
        description: err instanceof ApiError ? err.message : "Could not load Focus Mode.",
      });
      router.push("/library");
    } finally {
      setLoading(false);
    }
  }, [params?.id, router, toast]);

  useEffect(() => {
    void loadReel();
  }, [loadReel]);

  const handleToggleWatched = async () => {
    if (!reel) return;
    setUpdatingWatch(true);
    try {
      const res = await reelsService.toggleWatched(reel.id, !reel.watched);
      setReel(res.reel);
      toast({
        type: "success",
        title: res.reel.watched ? "Marked as watched" : "Marked as unwatched",
      });
    } catch (err) {
      toast({
        type: "error",
        title: "Update failed",
        description: err instanceof ApiError ? err.message : "Could not update watched state.",
      });
    } finally {
      setUpdatingWatch(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!reel) return;
    setSavingNotes(true);
    try {
      const res = await reelsService.update(reel.id, {
        personalNotes: notes,
      });
      setReel(res.reel);
      toast({ type: "success", title: "Personal notes saved" });
    } catch (err) {
      toast({
        type: "error",
        title: "Failed to save notes",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    } finally {
      setSavingNotes(false);
    }
  };

  const handleTagsChange = async (nextTagIds: string[]) => {
    if (!reel) return;
    const currentIds = reel.personalTags.map((t) => t.id);
    const added = nextTagIds.filter((id) => !currentIds.includes(id));
    const removed = currentIds.filter((id) => !nextTagIds.includes(id));

    try {
      if (added.length > 0) {
        await reelsService.assignTags(reel.id, added);
      }
      for (const tagId of removed) {
        await reelsService.removeTag(reel.id, tagId);
      }
      const updated = await reelsService.get(reel.id);
      setReel(updated.reel);
    } catch (err) {
      toast({
        type: "error",
        title: "Could not update personal tags",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    }
  };

  const handleDelete = async () => {
    if (!reel) return;
    if (!window.confirm("Remove this Reel permanently from your NEXUS library?")) return;
    try {
      await reelsService.delete(reel.id);
      toast({ type: "info", title: "Reel deleted" });
      router.push("/library");
    } catch (err) {
      toast({
        type: "error",
        title: "Delete failed",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    }
  };

  return (
    <AuthGuard>
      <div className="min-h-screen bg-background">
        {/* Distraction-minimized Focus Mode Header */}
        <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
            <div className="flex items-center gap-3">
              <Button asChild variant="ghost" size="sm">
                <Link href="/library">
                  <ArrowLeft className="h-4 w-4" />
                  Back to Library
                </Link>
              </Button>
              <span className="hidden text-xs text-muted-foreground sm:inline">
                Focus Mode — Single Reel Intentional Study
              </span>
            </div>

            <div className="flex items-center gap-2">
              {reel && (
                <>
                  <Button
                    type="button"
                    variant={reel.watched ? "secondary" : "default"}
                    size="sm"
                    disabled={updatingWatch}
                    onClick={handleToggleWatched}
                  >
                    {reel.watched ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        Watched
                      </>
                    ) : (
                      <>
                        <Circle className="h-4 w-4" />
                        Mark as Watched
                      </>
                    )}
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <a href={reel.instagramUrl} target="_blank" rel="noopener noreferrer">
                      Open on Instagram
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </Button>
                </>
              )}
              <ThemeToggle compact />
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          {loading || !reel ? (
            <div className="grid gap-8 lg:grid-cols-12">
              <Skeleton className="h-[520px] lg:col-span-5" />
              <Skeleton className="h-[520px] lg:col-span-7" />
            </div>
          ) : (
            <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
              {/* Centered single-Reel Instagram Embed */}
              <div className="lg:col-span-5">
                <InstagramEmbed
                  reelId={reel.id}
                  instagramUrl={reel.instagramUrl}
                  shortcode={reel.shortcode}
                  title={reel.title}
                />
              </div>

              {/* Structured Knowledge & Notes Panel */}
              <div className="space-y-6 lg:col-span-7">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {reel.category && (
                      <Badge variant="default" className="gap-1.5">
                        <CategoryIcon name={reel.category.icon} className="h-3.5 w-3.5" />
                        {reel.category.name}
                      </Badge>
                    )}
                    <Badge variant={reel.watched ? "success" : "secondary"}>
                      {reel.watched ? "Watched" : "Unwatched"}
                    </Badge>
                    <Badge variant="outline">{reel.priority} Priority</Badge>
                  </div>

                  <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                    {reel.title || `Instagram Reel (${reel.shortcode})`}
                  </h1>

                  {reel.description && (
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {reel.description}
                    </p>
                  )}
                </div>

                {reel.aiSummary && (
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm uppercase tracking-wider text-muted-foreground">
                        AI Summary
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm leading-relaxed text-foreground">{reel.aiSummary}</p>
                    </CardContent>
                  </Card>
                )}

                {reel.keyTakeaways.length > 0 && (
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm uppercase tracking-wider text-muted-foreground">
                        Key Takeaways
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-2">
                        {reel.keyTakeaways.map((point, index) => (
                          <li key={index} className="flex items-start gap-2.5 text-sm">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                            <span className="leading-relaxed">{point}</span>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                )}

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm uppercase tracking-wider text-muted-foreground">
                      Personal Tags (User Controlled)
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <PersonalTagPicker
                      availableTags={availableTags}
                      selectedTagIds={reel.personalTags.map((t) => t.id)}
                      onChange={handleTagsChange}
                      onTagCreated={(tag) => setAvailableTags((prev) => [...prev, tag])}
                    />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm uppercase tracking-wider text-muted-foreground">
                      Personal Notes
                    </CardTitle>
                    <Button
                      type="button"
                      size="sm"
                      disabled={savingNotes}
                      onClick={handleSaveNotes}
                    >
                      {savingNotes ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      Save Notes
                    </Button>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <Textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Write your reflections, key quotes, or action steps from this Reel..."
                      className="min-h-[140px]"
                    />
                    <div className="flex justify-end pt-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={handleDelete}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete Reel
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </main>
      </div>
    </AuthGuard>
  );
}
