"use client";

import React, { useState } from "react";
import { Plus, Tag as TagIcon, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { personalTagsService } from "@/services/nexus.service";
import type { PersonalTag } from "@/types/nexus";

interface PersonalTagPickerProps {
  availableTags: PersonalTag[];
  selectedTagIds: string[];
  onChange: (tagIds: string[]) => void;
  onTagCreated?: (tag: PersonalTag) => void;
}

export function PersonalTagPicker({
  availableTags,
  selectedTagIds,
  onChange,
  onTagCreated,
}: PersonalTagPickerProps) {
  const { toast } = useToast();
  const [newTagName, setNewTagName] = useState("");
  const [creating, setCreating] = useState(false);

  const toggleTag = (id: string) => {
    if (selectedTagIds.includes(id)) {
      onChange(selectedTagIds.filter((t) => t !== id));
    } else {
      onChange([...selectedTagIds, id]);
    }
  };

  const handleCreate = async () => {
    const trimmed = newTagName.trim();
    if (!trimmed) return;
    setCreating(true);
    try {
      const res = await personalTagsService.create({ name: trimmed });
      onTagCreated?.(res.personalTag);
      onChange([...selectedTagIds, res.personalTag.id]);
      setNewTagName("");
      toast({ type: "success", title: `Personal tag "${res.personalTag.name}" created` });
    } catch (err) {
      toast({
        type: "error",
        title: "Could not create tag",
        description: err instanceof ApiError ? err.message : "Try another name.",
      });
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {availableTags.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No personal tags yet. Create your own labels below (AI never generates tags).
          </p>
        ) : (
          availableTags.map((tag) => {
            const active = selectedTagIds.includes(tag.id);
            return (
              <button
                key={tag.id}
                type="button"
                onClick={() => toggleTag(tag.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-all",
                  active
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                )}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: tag.color || "#6366f1" }}
                />
                {tag.name}
                {active && <Check className="h-3 w-3" />}
              </button>
            );
          })
        )}
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <TagIcon className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={newTagName}
            onChange={(e) => setNewTagName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleCreate();
              }
            }}
            placeholder="Create a personal tag (e.g. Must Revisit)..."
            className="h-8 pl-8 text-xs"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 text-xs"
          disabled={creating || !newTagName.trim()}
          onClick={() => void handleCreate()}
        >
          <Plus className="h-3.5 w-3.5" />
          Add Tag
        </Button>
      </div>
    </div>
  );
}
