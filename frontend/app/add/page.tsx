"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PersonalTagPicker } from "@/components/reels/personal-tag-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api";
import {
  aiService,
  categoriesService,
  personalTagsService,
  reelsService,
} from "@/services/nexus.service";
import type { Category, PersonalTag, Reel, ReelPriority } from "@/types/nexus";

export default function AddReelPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [instagramUrl, setInstagramUrl] = useState("");
  const [showManualContext, setShowManualContext] = useState(false);
  const [sourceCaption, setSourceCaption] = useState("");
  const [sourceDescription, setSourceDescription] = useState("");
  const [sourceTranscript, setSourceTranscript] = useState("");
  const [personalNotes, setPersonalNotes] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [priority, setPriority] = useState<ReelPriority>("MEDIUM");
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);

  const [categories, setCategories] = useState<Category[]>([]);
  const [personalTags, setPersonalTags] = useState<PersonalTag[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [createdReel, setCreatedReel] = useState<Reel | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([categoriesService.list(), personalTagsService.list()])
      .then(([catRes, tagRes]) => {
        setCategories(catRes.categories);
        setPersonalTags(tagRes.personalTags);
      })
      .catch(() => undefined);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const res = await reelsService.create({
        instagramUrl,
        sourceCaption: sourceCaption || null,
        sourceDescription: sourceDescription || null,
        sourceTranscript: sourceTranscript || null,
        personalNotes: personalNotes || null,
        categoryId: categoryId || null,
        priority,
        personalTagIds: selectedTagIds,
      });

      setCreatedReel(res.reel);
      if (res.reel.sourceCaption && !sourceCaption) {
        setSourceCaption(res.reel.sourceCaption);
      }

      if (res.reel.status === "PENDING_REVIEW") {
        toast({
          type: "success",
          title: res.reel.ingestionMeta?.captionAutoRetrieved
            ? "Caption fetched & AI draft ready"
            : "AI metadata generated",
          description: "Review and explicitly approve the Reel before adding it to your library.",
        });
      } else if (res.reel.status === "NEEDS_INPUT") {
        toast({
          type: "info",
          title: "Manual context needed",
          description:
            "Instagram did not expose a caption for this Reel. Add optional context below.",
        });
      } else {
        toast({
          type: "info",
          title: "Reel saved",
          description: `Current status: ${res.reel.status}`,
        });
      }
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Could not save Instagram Reel.";
      setErrorMsg(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSupplyContextAndAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createdReel) return;
    setErrorMsg(null);
    setAnalyzing(true);
    try {
      const res = await aiService.analyze({
        reelId: createdReel.id,
        sourceCaption: sourceCaption || null,
        sourceDescription: sourceDescription || null,
        sourceTranscript: sourceTranscript || null,
        personalNotes: personalNotes || null,
      });
      setCreatedReel(res.reel);
      if (res.reel.status === "PENDING_REVIEW") {
        toast({
          type: "success",
          title: "AI metadata ready",
          description: "Proceed to the AI Review Queue to approve.",
        });
      } else {
        toast({
          type: "info",
          title: `Reel status: ${res.reel.status}`,
          description: res.reel.aiError || undefined,
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "AI analysis failed.");
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Add Instagram Reel</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Paste any Instagram Reel URL. NEXUS automatically retrieves accessible public captions,
            creator info, and thumbnails via supported Instagram embed/oEmbed mechanisms and drafts
            metadata with Gemini AI.
          </p>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4 text-xs leading-relaxed text-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div>
            <strong>What is retrieved automatically:</strong> Public captions, creator handle, and
            thumbnail URLs are fetched automatically when exposed by Instagram&apos;s official embed
            or oEmbed API. Spoken audio/video transcripts are not exposed by Instagram&apos;s
            supported APIs—if a Reel is private or lacks a caption, NEXUS marks it{" "}
            <code className="font-mono">NEEDS_INPUT</code> instead of guessing.
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {createdReel ? (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>Reel Captured</CardTitle>
                <div className="flex items-center gap-2">
                  {createdReel.ingestionMeta?.captionAutoRetrieved && (
                    <Badge variant="outline">
                      Auto-retrieved ({createdReel.ingestionMeta.sourceMethod.replace("_", " ")})
                    </Badge>
                  )}
                  <Badge
                    variant={
                      createdReel.status === "PENDING_REVIEW"
                        ? "success"
                        : createdReel.status === "NEEDS_INPUT"
                        ? "warning"
                        : "destructive"
                    }
                  >
                    {createdReel.status}
                  </Badge>
                </div>
              </div>
              <CardDescription className="font-mono text-xs">
                {createdReel.instagramUrl}
                {createdReel.authorName ? ` • @${createdReel.authorName}` : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {createdReel.ingestionMeta?.limitationNote && (
                <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                  {createdReel.ingestionMeta.limitationNote}
                </div>
              )}

              {createdReel.aiError && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
                  {createdReel.aiError}
                </div>
              )}

              {createdReel.sourceCaption && (
                <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Retrieved Caption Context
                  </span>
                  <p className="whitespace-pre-line text-xs leading-relaxed text-foreground">
                    {createdReel.sourceCaption}
                  </p>
                </div>
              )}

              {createdReel.status === "PENDING_REVIEW" ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    Gemini AI metadata suggestions are ready for your review.
                  </div>
                  {createdReel.title && (
                    <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-2">
                      <p className="text-sm font-semibold">{createdReel.title}</p>
                      {createdReel.aiSummary && (
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {createdReel.aiSummary}
                        </p>
                      )}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-3">
                    <Button asChild>
                      <Link href="/review">
                        Go to AI Review Queue
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setCreatedReel(null);
                        setInstagramUrl("");
                        setSourceCaption("");
                        setSourceDescription("");
                        setSourceTranscript("");
                        setPersonalNotes("");
                        setSelectedTagIds([]);
                      }}
                    >
                      Add Another Reel
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSupplyContextAndAnalyze} className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Optionally provide or refine the Reel&apos;s caption, spoken transcript, or
                    description below to run Gemini AI analysis, or edit manually in the Review
                    Queue.
                  </p>
                  <div className="space-y-1.5">
                    <Label htmlFor="ctx-caption">Reel Caption</Label>
                    <Textarea
                      id="ctx-caption"
                      value={sourceCaption}
                      onChange={(e) => setSourceCaption(e.target.value)}
                      placeholder="Paste the Instagram caption..."
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ctx-transcript">Spoken Transcript / Key Text</Label>
                    <Textarea
                      id="ctx-transcript"
                      value={sourceTranscript}
                      onChange={(e) => setSourceTranscript(e.target.value)}
                      placeholder="Paste spoken transcript or key takeaways from the audio..."
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ctx-description">Additional Context / Description</Label>
                    <Textarea
                      id="ctx-description"
                      value={sourceDescription}
                      onChange={(e) => setSourceDescription(e.target.value)}
                      placeholder="What is this Reel teaching?"
                    />
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <Button type="submit" disabled={analyzing}>
                      {analyzing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                      Generate AI Metadata
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => router.push("/review")}
                    >
                      Edit Manually in Review Queue
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Submit Instagram Reel URL</CardTitle>
              <CardDescription>
                Paste a Reel URL to auto-fetch accessible metadata and draft insights for review.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-1.5">
                  <Label htmlFor="instagramUrl">Instagram Reel URL *</Label>
                  <Input
                    id="instagramUrl"
                    required
                    value={instagramUrl}
                    onChange={(e) => setInstagramUrl(e.target.value)}
                    placeholder="https://www.instagram.com/reel/C8example123/"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="categoryId">Category (Optional — AI can suggest)</Label>
                    <select
                      id="categoryId"
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <option value="">Let AI suggest a category</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.parent ? `${cat.parent.name} → ${cat.name}` : cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="priority">Priority</Label>
                    <select
                      id="priority"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as ReelPriority)}
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <option value="HIGH">High Priority</option>
                      <option value="MEDIUM">Medium Priority</option>
                      <option value="LOW">Low Priority</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-4">
                  <Label>Personal Tags (User-Created Only)</Label>
                  <PersonalTagPicker
                    availableTags={personalTags}
                    selectedTagIds={selectedTagIds}
                    onChange={setSelectedTagIds}
                    onTagCreated={(tag) => setPersonalTags((prev) => [...prev, tag])}
                  />
                </div>

                {/* Optional Manual Context Toggle */}
                <div className="rounded-xl border border-border">
                  <button
                    type="button"
                    onClick={() => setShowManualContext((v) => !v)}
                    className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    <span>
                      Optional: Add manual caption, spoken transcript, or private notes
                    </span>
                    {showManualContext ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>

                  {showManualContext && (
                    <div className="space-y-4 border-t border-border p-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="sourceCaption">Caption Override (Optional)</Label>
                        <Textarea
                          id="sourceCaption"
                          value={sourceCaption}
                          onChange={(e) => setSourceCaption(e.target.value)}
                          placeholder="Leave blank to auto-fetch public caption via official Instagram embed..."
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="sourceTranscript">Spoken Transcript (Optional)</Label>
                        <Textarea
                          id="sourceTranscript"
                          value={sourceTranscript}
                          onChange={(e) => setSourceTranscript(e.target.value)}
                          placeholder="Add spoken quotes or transcript if the audio isn't in the caption..."
                        />
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="sourceDescription">Context / Topic Description</Label>
                          <Textarea
                            id="sourceDescription"
                            value={sourceDescription}
                            onChange={(e) => setSourceDescription(e.target.value)}
                            placeholder="Brief context about why you saved it..."
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="personalNotes">Personal Notes (Private)</Label>
                          <Textarea
                            id="personalNotes"
                            value={personalNotes}
                            onChange={(e) => setPersonalNotes(e.target.value)}
                            placeholder="Your initial thoughts or action items..."
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <Button type="submit" className="h-10 w-full" disabled={submitting}>
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  Fetch Reel Context &amp; Analyze with AI
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
