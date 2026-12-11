"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Edit3, Loader2, ShieldCheck, Tag as TagIcon, Trash2 } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api";
import { personalTagsService } from "@/services/nexus.service";
import type { PersonalTag } from "@/types/nexus";

const COLOR_PRESETS = [
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#10b981",
  "#f59e0b",
  "#0ea5e9",
  "#ef4444",
];

export default function PersonalTagsPage() {
  const { toast } = useToast();
  const [tags, setTags] = useState<PersonalTag[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState("#6366f1");
  const [saving, setSaving] = useState(false);

  const loadTags = useCallback(async () => {
    try {
      const res = await personalTagsService.list();
      setTags(res.personalTags);
    } catch (err) {
      toast({
        type: "error",
        title: "Failed to load personal tags",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadTags();
  }, [loadTags]);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setColor("#6366f1");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (editingId) {
        await personalTagsService.update(editingId, { name: name.trim(), color });
        toast({ type: "success", title: "Personal tag updated" });
      } else {
        await personalTagsService.create({ name: name.trim(), color });
        toast({ type: "success", title: "Personal tag created" });
      }
      resetForm();
      await loadTags();
    } catch (err) {
      toast({
        type: "error",
        title: "Could not save tag",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (tag: PersonalTag) => {
    if (!window.confirm(`Delete personal tag "${tag.name}"?`)) return;
    try {
      await personalTagsService.delete(tag.id);
      toast({ type: "info", title: `Deleted "${tag.name}"` });
      if (editingId === tag.id) resetForm();
      await loadTags();
    } catch (err) {
      toast({
        type: "error",
        title: "Delete failed",
        description: err instanceof ApiError ? err.message : "Could not delete tag.",
      });
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Personal Tags</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create and manage your private learning labels. Tags are 100% user-controlled and are
            never generated or assigned automatically by AI.
          </p>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4 text-xs">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span>
            Your personal tags are strictly isolated to your account (e.g., <em>Must Revisit</em>,{" "}
            <em>Practical</em>, <em>Deep Thinking</em>, <em>Watch Again</em>).
          </span>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-4 lg:self-start">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TagIcon className="h-4 w-4 text-primary" />
                {editingId ? "Rename Personal Tag" : "New Personal Tag"}
              </CardTitle>
              <CardDescription>
                Reuse your personal tags across multiple Reels in your library.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="tag-name">Tag Name *</Label>
                  <Input
                    id="tag-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Must Revisit"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Accent Color</Label>
                  <div className="flex flex-wrap gap-2">
                    {COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setColor(preset)}
                        aria-label={`Select color ${preset}`}
                        className={`h-7 w-7 rounded-full border-2 transition-transform ${
                          color === preset ? "scale-110 border-foreground" : "border-transparent"
                        }`}
                        style={{ backgroundColor: preset }}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button type="submit" className="flex-1" disabled={saving}>
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    {editingId ? "Save Tag" : "Create Tag"}
                  </Button>
                  {editingId && (
                    <Button type="button" variant="outline" onClick={resetForm}>
                      Cancel
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-3 lg:col-span-8">
            {loading ? (
              <Skeleton className="h-64 w-full" />
            ) : tags.length === 0 ? (
              <Card className="border-dashed py-12 text-center">
                <CardContent className="space-y-2 pt-4">
                  <TagIcon className="mx-auto h-7 w-7 text-muted-foreground" />
                  <p className="text-sm font-medium">No personal tags yet</p>
                  <p className="text-xs text-muted-foreground">
                    Create tags like &ldquo;Must Revisit&rdquo;, &ldquo;Practical&rdquo;, or
                    &ldquo;Deep Thinking&rdquo; to curate your library.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {tags.map((tag) => (
                  <Card key={tag.id} className="transition-colors hover:border-primary/40">
                    <CardContent className="flex items-center justify-between gap-3 p-4">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: tag.color || "#6366f1" }}
                          />
                          <Link
                            href={`/library?tagId=${tag.id}`}
                            className="truncate font-semibold hover:text-primary"
                          >
                            {tag.name}
                          </Link>
                        </div>
                        <Badge variant="secondary" className="text-[11px]">
                          {tag._count?.reels ?? 0} tagged Reels
                        </Badge>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setEditingId(tag.id);
                            setName(tag.name);
                            setColor(tag.color || "#6366f1");
                          }}
                          aria-label={`Edit ${tag.name}`}
                        >
                          <Edit3 className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => void handleDelete(tag)}
                          aria-label={`Delete ${tag.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
