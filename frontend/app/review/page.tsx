"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PersonalTagPicker } from "@/components/reels/personal-tag-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api";
import {
  aiService,
  categoriesService,
  personalTagsService,
  reviewService,
} from "@/services/nexus.service";
import type { Category, PersonalTag, Reel, ReelPriority } from "@/types/nexus";

interface DraftState {
  title: string;
  description: string;
  aiSummary: string;
  keyTakeaways: string[];
  categoryId: string;
  priority: ReelPriority;
  personalNotes: string;
  personalTagIds: string[];
  sourceCaption: string;
  sourceTranscript: string;
  sourceDescription: string;
}

function toDraft(reel: Reel): DraftState {
  return {
    title: reel.title || `Instagram Reel (${reel.shortcode})`,
    description: reel.description || "",
    aiSummary: reel.aiSummary || "",
    keyTakeaways: reel.keyTakeaways?.length ? [...reel.keyTakeaways] : [],
    categoryId: reel.categoryId || "",
    priority: reel.priority,
    personalNotes: reel.personalNotes || "",
    personalTagIds: reel.personalTags.map((t) => t.id),
    sourceCaption: reel.sourceCaption || "",
    sourceTranscript: reel.sourceTranscript || "",
    sourceDescription: reel.sourceDescription || "",
  };
}

export default function ReviewQueuePage() {
  const { toast } = useToast();
  const [reels, setReels] = useState<Reel[]>([]);
  const [drafts, setDrafts] = useState<Record<string, DraftState>>({});
  const [categories, setCategories] = useState<Category[]>([]);
  const [personalTags, setPersonalTags] = useState<PersonalTag[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [newTakeaway, setNewTakeaway] = useState<Record<string, string>>({});

  const loadQueue = useCallback(async () => {
    try {
      const [queueRes, catRes, tagRes] = await Promise.all([
        reviewService.list(),
        categoriesService.list(),
        personalTagsService.list(),
      ]);
      setReels(queueRes.reels);
      setCategories(catRes.categories);
      setPersonalTags(tagRes.personalTags);
      const nextDrafts: Record<string, DraftState> = {};
      queueRes.reels.forEach((r) => {
        nextDrafts[r.id] = toDraft(r);
      });
      setDrafts(nextDrafts);
    } catch (err) {
      toast({
        type: "error",
        title: "Failed to load Review Queue",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const updateDraft = (id: string, patch: Partial<DraftState>) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: { ...prev[id], ...patch },
    }));
  };

  const handleApprove = async (reelId: string) => {
    const draft = drafts[reelId];
    if (!draft?.title.trim()) {
      toast({ type: "error", title: "Title is required to approve" });
      return;
    }

    setBusyId(reelId);
    try {
      await reviewService.approve(reelId, {
        title: draft.title.trim(),
        description: draft.description.trim() || null,
        aiSummary: draft.aiSummary.trim() || null,
        keyTakeaways: draft.keyTakeaways.map((k) => k.trim()).filter(Boolean),
        categoryId: draft.categoryId || null,
        priority: draft.priority,
        personalNotes: draft.personalNotes.trim() || null,
        personalTagIds: draft.personalTagIds,
      });
      toast({
        type: "success",
        title: "Reel approved",
        description: "Added to your permanent knowledge library.",
      });
      setReels((prev) => prev.filter((r) => r.id !== reelId));
    } catch (err) {
      toast({
        type: "error",
        title: "Approval failed",
        description: err instanceof ApiError ? err.message : "Could not approve Reel.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (reelId: string) => {
    setBusyId(reelId);
    try {
      await reviewService.reject(reelId);
      toast({ type: "info", title: "Reel rejected" });
      setReels((prev) => prev.filter((r) => r.id !== reelId));
    } catch (err) {
      toast({
        type: "error",
        title: "Rejection failed",
        description: err instanceof ApiError ? err.message : "Could not reject Reel.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleAnalyzeWithContext = async (reelId: string) => {
    const draft = drafts[reelId];
    if (!draft) return;
    setBusyId(reelId);
    try {
      const res = await aiService.analyze({
        reelId,
        sourceCaption: draft.sourceCaption || null,
        sourceTranscript: draft.sourceTranscript || null,
        sourceDescription: draft.sourceDescription || null,
        personalNotes: draft.personalNotes || null,
      });
      setReels((prev) => prev.map((r) => (r.id === reelId ? res.reel : r)));
      setDrafts((prev) => ({ ...prev, [reelId]: toDraft(res.reel) }));
      toast({
        type: res.reel.status === "PENDING_REVIEW" ? "success" : "info",
        title: `AI status: ${res.reel.status}`,
        description: res.reel.aiError || "Suggestions updated for review.",
      });
    } catch (err) {
      toast({
        type: "error",
        title: "AI analysis failed",
        description: err instanceof ApiError ? err.message : "Could not run AI analysis.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRetryAI = async (reelId: string) => {
    setBusyId(reelId);
    try {
      const res = await aiService.retry(reelId);
      setReels((prev) => prev.map((r) => (r.id === reelId ? res.reel : r)));
      setDrafts((prev) => ({ ...prev, [reelId]: toDraft(res.reel) }));
      toast({
        type: res.reel.status === "PENDING_REVIEW" ? "success" : "info",
        title: `Retry status: ${res.reel.status}`,
        description: res.reel.aiError || undefined,
      });
    } catch (err) {
      toast({
        type: "error",
        title: "Retry failed",
        description: err instanceof ApiError ? err.message : "Could not retry AI.",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">AI Review Queue</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              AI assists with drafting, never auto-publishes. Edit metadata, attach your own personal
              tags, and explicitly approve Reels into your library.
            </p>
          </div>
          <Button asChild>
            <Link href="/add">Add Another Reel</Link>
          </Button>
        </div>

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : reels.length === 0 ? (
          <Card className="border-dashed py-14 text-center">
            <CardContent className="space-y-3 pt-4">
              <Sparkles className="mx-auto h-8 w-8 text-primary/70" />
              <p className="text-base font-semibold">Review queue is clear</p>
              <p className="mx-auto max-w-md text-xs text-muted-foreground">
                Every captured Reel has been reviewed. Add a new Instagram Reel URL whenever you
                discover valuable content.
              </p>
              <Button asChild size="sm">
                <Link href="/add">Add Reel</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {reels.map((reel) => {
              const draft = drafts[reel.id] || toDraft(reel);
              const isBusy = busyId === reel.id;
              return (
                <Card key={reel.id} className="overflow-hidden">
                  <CardHeader className="border-b border-border bg-muted/20">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant={
                              reel.status === "PENDING_REVIEW"
                                ? "success"
                                : reel.status === "NEEDS_INPUT"
                                ? "warning"
                                : "destructive"
                            }
                          >
                            {reel.status}
                          </Badge>
                          {reel.suggestedCategoryName && (
                            <Badge variant="outline">
                              AI Suggested: {reel.suggestedCategoryName}
                            </Badge>
                          )}
                          {reel.aiModelUsed && (
                            <span className="font-mono text-[11px] text-muted-foreground">
                              {reel.aiModelUsed}
                            </span>
                          )}
                        </div>
                        <CardDescription className="flex flex-wrap items-center gap-2 font-mono text-xs">
                          <a
                            href={reel.instagramUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-primary hover:underline"
                          >
                            {reel.instagramUrl}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                          {reel.authorName && <span>• @{reel.authorName}</span>}
                        </CardDescription>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleRetryAI(reel.id)}
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Retry AI
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          disabled={isBusy}
                          onClick={() => void handleReject(reel.id)}
                        >
                          <X className="h-4 w-4" />
                          Reject
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleApprove(reel.id)}
                        >
                          {isBusy ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Check className="h-4 w-4" />
                          )}
                          Approve
                        </Button>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-5 pt-5">
                    {reel.aiError && (
                      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
                        {reel.aiError}
                      </div>
                    )}

                    {/* Context Input Section for NEEDS_INPUT or re-analysis */}
                    <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Accessible Source Context
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs"
                          disabled={isBusy}
                          onClick={() => void handleAnalyzeWithContext(reel.id)}
                        >
                          <Sparkles className="h-3 w-3" />
                          Analyze Context with AI
                        </Button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label className="text-xs">Caption</Label>
                          <Textarea
                            value={draft.sourceCaption}
                            onChange={(e) =>
                              updateDraft(reel.id, { sourceCaption: e.target.value })
                            }
                            placeholder="Paste Instagram caption..."
                            className="min-h-[70px] text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Transcript / Context</Label>
                          <Textarea
                            value={draft.sourceTranscript}
                            onChange={(e) =>
                              updateDraft(reel.id, { sourceTranscript: e.target.value })
                            }
                            placeholder="Paste transcript or key points..."
                            className="min-h-[70px] text-xs"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Editable Metadata */}
                    <div className="grid gap-4 sm:grid-cols-3">
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label>Title *</Label>
                        <Input
                          value={draft.title}
                          onChange={(e) => updateDraft(reel.id, { title: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Priority</Label>
                        <select
                          value={draft.priority}
                          onChange={(e) =>
                            updateDraft(reel.id, { priority: e.target.value as ReelPriority })
                          }
                          className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                        >
                          <option value="HIGH">High Priority</option>
                          <option value="MEDIUM">Medium Priority</option>
                          <option value="LOW">Low Priority</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label>Category</Label>
                        <select
                          value={draft.categoryId}
                          onChange={(e) => updateDraft(reel.id, { categoryId: e.target.value })}
                          className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                        >
                          <option value="">Uncategorized</option>
                          {categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.parent ? `${cat.parent.name} → ${cat.name}` : cat.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>Short Description</Label>
                        <Input
                          value={draft.description}
                          onChange={(e) => updateDraft(reel.id, { description: e.target.value })}
                          placeholder="1-2 sentence overview"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label>AI Summary</Label>
                      <Textarea
                        value={draft.aiSummary}
                        onChange={(e) => updateDraft(reel.id, { aiSummary: e.target.value })}
                        placeholder="Structured summary of the learning points..."
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Key Takeaways</Label>
                      <div className="space-y-2">
                        {draft.keyTakeaways.map((item, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <Input
                              value={item}
                              onChange={(e) => {
                                const next = [...draft.keyTakeaways];
                                next[idx] = e.target.value;
                                updateDraft(reel.id, { keyTakeaways: next });
                              }}
                            />
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                const next = draft.keyTakeaways.filter((_, i) => i !== idx);
                                updateDraft(reel.id, { keyTakeaways: next });
                              }}
                              aria-label="Remove takeaway"
                            >
                              <Trash2 className="h-4 w-4 text-muted-foreground" />
                            </Button>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <Input
                          value={newTakeaway[reel.id] || ""}
                          onChange={(e) =>
                            setNewTakeaway((p) => ({ ...p, [reel.id]: e.target.value }))
                          }
                          placeholder="Add a key takeaway..."
                          className="h-8 text-xs"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs"
                          onClick={() => {
                            const val = (newTakeaway[reel.id] || "").trim();
                            if (!val) return;
                            updateDraft(reel.id, {
                              keyTakeaways: [...draft.keyTakeaways, val],
                            });
                            setNewTakeaway((p) => ({ ...p, [reel.id]: "" }));
                          }}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label>Personal Notes</Label>
                      <Textarea
                        value={draft.personalNotes}
                        onChange={(e) => updateDraft(reel.id, { personalNotes: e.target.value })}
                        placeholder="Private reflections or reminders..."
                      />
                    </div>

                    <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-4">
                      <Label>Personal Tags (User-Controlled Only)</Label>
                      <PersonalTagPicker
                        availableTags={personalTags}
                        selectedTagIds={draft.personalTagIds}
                        onChange={(tagIds) => updateDraft(reel.id, { personalTagIds: tagIds })}
                        onTagCreated={(tag) => setPersonalTags((prev) => [...prev, tag])}
                      />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
