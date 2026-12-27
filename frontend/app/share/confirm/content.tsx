
"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { useAuth } from "@/hooks/use-auth";
import { ApiError } from "@/lib/api";
import { aiService, reelsService } from "@/services/nexus.service";
import type { Reel } from "@/types/nexus";

type DuplicateReelDetails = {
  existingReelId?: string;
  status?: string;
};

export default function ShareConfirmPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading } = useAuth();

  const [submitting, setSubmitting] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [reel, setReel] = useState<Reel | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [sourceCaption, setSourceCaption] = useState("");
  const [sourceTranscript, setSourceTranscript] = useState("");
  const [sourceDescription, setSourceDescription] = useState("");

  const sharedUrl = searchParams.get("url");

  useEffect(() => {
    if (loading) return;

    if (!user) {
      const returnTo = `/share/confirm?${searchParams.toString()}`;
      router.replace(`/login?returnTo=${encodeURIComponent(returnTo)}`);
    }
  }, [loading, user, router, searchParams]);

  
const handleSave = async () => {
  if (!sharedUrl || submitting) return;

  setSubmitting(true);
  setError(null);

  try {
    const result = await reelsService.create({
      instagramUrl: sharedUrl,
      priority: "MEDIUM",
    });

    setReel(result.reel);
    setSourceCaption(result.reel.sourceCaption || "");
  } catch (err) {
    if (err instanceof ApiError && err.code === "DUPLICATE_REEL") {
      const details = err.details as DuplicateReelDetails | undefined;

      if (!details?.existingReelId) {
        setError("This Reel already exists, but its details could not be retrieved.");
        return;
      }

      try {
        const existing = await reelsService.get(details.existingReelId);

        setReel(existing.reel);
        setSourceCaption(existing.reel.sourceCaption || "");
      } catch (fetchError) {
        setError(
          fetchError instanceof ApiError
            ? fetchError.message
            : "Could not retrieve your existing Reel.",
        );
      }

      return;
    }

    setError(
      err instanceof ApiError
        ? err.message
        : "Unable to save this Reel. Please try again.",
    );
  } finally {
    setSubmitting(false);
  }
};


  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!reel || analyzing) return;

    if (
      !sourceCaption.trim() &&
      !sourceTranscript.trim() &&
      !sourceDescription.trim()
    ) {
      setError("Please provide at least one piece of context.");
      return;
    }

    setAnalyzing(true);
    setError(null);

    try {
      const result = await aiService.analyze({
        reelId: reel.id,
        sourceCaption: sourceCaption || null,
        sourceTranscript: sourceTranscript || null,
        sourceDescription: sourceDescription || null,
      });

      setReel(result.reel);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "AI analysis failed. Please try again.",
      );
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading || !user) {
    return (
      <AppShell>
        <div className="mx-auto max-w-xl p-6 text-center text-sm text-muted-foreground">
          Checking your session...
        </div>
      </AppShell>
    );
  }

  if (!sharedUrl) {
    return (
      <AppShell>
        <div className="mx-auto max-w-xl space-y-4 p-6">
          <h1 className="text-xl font-semibold">Invalid shared Reel</h1>
          <p className="text-sm text-muted-foreground">
            No valid Instagram Reel URL was received.
          </p>
          <button
            onClick={() => router.push("/add")}
            className="text-sm font-medium text-primary hover:underline"
          >
            Add a Reel manually
          </button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-xl space-y-6 p-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold">Save to NEXUS</h1>
          <p className="text-sm text-muted-foreground">
            You shared an Instagram Reel. Confirm to add it to your personal
            library.
          </p>
        </div>

        <div className="break-all rounded-lg border border-border bg-muted/30 p-4 font-mono text-sm">
          {sharedUrl}
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {error}
          </div>
        )}

        {!reel ? (
          <button
            onClick={handleSave}
            disabled={submitting}
            className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            {submitting ? "Saving Reel..." : "Confirm and Save Reel"}
          </button>
        ) : (
          <div className="space-y-4 rounded-lg border border-border p-4">
            <h2 className="font-semibold">Reel captured</h2>

            <p className="text-sm">
              Status: <strong>{reel.status}</strong>
            </p>

            {reel.status === "PENDING_REVIEW" && (
              <>
                <p className="text-sm text-muted-foreground">
                  AI suggestions are ready. Review and approve them before
                  adding the Reel to your library.
                </p>

                <button
                  onClick={() => router.push("/review")}
                  className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground"
                >
                  Open Review Queue
                </button>
              </>
            )}

            {reel.status === "NEEDS_INPUT" && (
              <form onSubmit={handleAnalyze} className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Instagram did not provide enough information. Add some
                  context so NEXUS can generate AI suggestions.
                </p>

                <div className="space-y-1.5">
                  <label htmlFor="caption" className="text-sm font-medium">
                    Reel Caption
                  </label>
                  <textarea
                    id="caption"
                    value={sourceCaption}
                    onChange={(e) => setSourceCaption(e.target.value)}
                    placeholder="Paste the Instagram caption..."
                    rows={3}
                    className="w-full rounded-lg border border-border bg-background p-3 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="transcript" className="text-sm font-medium">
                    Spoken Transcript / Key Text
                  </label>
                  <textarea
                    id="transcript"
                    value={sourceTranscript}
                    onChange={(e) => setSourceTranscript(e.target.value)}
                    placeholder="Paste spoken transcript or key takeaways..."
                    rows={4}
                    className="w-full rounded-lg border border-border bg-background p-3 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="description" className="text-sm font-medium">
                    Additional Context / Description
                  </label>
                  <textarea
                    id="description"
                    value={sourceDescription}
                    onChange={(e) => setSourceDescription(e.target.value)}
                    placeholder="What is this Reel about?"
                    rows={3}
                    className="w-full rounded-lg border border-border bg-background p-3 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={analyzing}
                  className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground disabled:opacity-50"
                >
                  {analyzing ? "Generating AI Metadata..." : "Generate AI Metadata"}
                </button>
              </form>
            )}

            {reel.status === "FAILED" && (
              <p className="text-sm text-destructive">
                Reel processing failed. Please check the Reel or try again later.
              </p>
            )}

            <button
              onClick={() => router.push("/dashboard")}
              className="w-full rounded-lg border border-border px-4 py-3 text-sm"
            >
              Go to Dashboard
            </button>
          </div>
        )}
      </div>
    </AppShell>
  );
}
