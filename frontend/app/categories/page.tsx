"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Edit3, FolderPlus, Loader2, Trash2 } from "lucide-react";
import { AVAILABLE_CATEGORY_ICONS, CategoryIcon } from "@/components/category-icon";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api";
import { categoriesService } from "@/services/nexus.service";
import type { Category } from "@/types/nexus";

export default function CategoriesPage() {
  const { toast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState("Folder");
  const [parentId, setParentId] = useState("");
  const [saving, setSaving] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      const res = await categoriesService.list();
      setCategories(res.categories);
    } catch (err) {
      toast({
        type: "error",
        title: "Failed to load categories",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setDescription("");
    setIcon("Folder");
    setParentId("");
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setDescription(cat.description || "");
    setIcon(cat.icon || "Folder");
    setParentId(cat.parentId || "");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (editingId) {
        await categoriesService.update(editingId, {
          name: name.trim(),
          description: description.trim() || null,
          icon,
          parentId: parentId || null,
        });
        toast({ type: "success", title: "Category updated" });
      } else {
        await categoriesService.create({
          name: name.trim(),
          description: description.trim() || null,
          icon,
          parentId: parentId || null,
        });
        toast({ type: "success", title: "Category created" });
      }
      resetForm();
      await loadCategories();
    } catch (err) {
      toast({
        type: "error",
        title: "Could not save category",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: Category) => {
    if (
      !window.confirm(
        `Delete "${cat.name}"? Approved Reels inside it will become uncategorized (not deleted).`
      )
    ) {
      return;
    }
    try {
      await categoriesService.delete(cat.id);
      toast({ type: "info", title: `Deleted "${cat.name}"` });
      if (editingId === cat.id) resetForm();
      await loadCategories();
    } catch (err) {
      toast({
        type: "error",
        title: "Delete failed",
        description: err instanceof ApiError ? err.message : "Could not delete category.",
      });
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Category Management</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Organize your library into hierarchical knowledge domains and nested sub-categories.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Create / Edit Form */}
          <Card className="lg:col-span-4 lg:self-start">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FolderPlus className="h-4 w-4 text-primary" />
                {editingId ? "Edit Category" : "Create Category"}
              </CardTitle>
              <CardDescription>
                Choose an icon, description, and optional parent category.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="cat-name">Name *</Label>
                  <Input
                    id="cat-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Systems Engineering"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="cat-parent">Parent Category (Optional)</Label>
                  <select
                    id="cat-parent"
                    value={parentId}
                    onChange={(e) => setParentId(e.target.value)}
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    <option value="">None (Top-level category)</option>
                    {categories
                      .filter((c) => c.id !== editingId)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label>Icon</Label>
                  <div className="grid grid-cols-7 gap-1.5">
                    {AVAILABLE_CATEGORY_ICONS.map((iconName) => (
                      <button
                        key={iconName}
                        type="button"
                        onClick={() => setIcon(iconName)}
                        title={iconName}
                        className={`flex h-9 items-center justify-center rounded-lg border transition-colors ${
                          icon === iconName
                            ? "border-primary bg-primary/15 text-primary"
                            : "border-border hover:bg-accent"
                        }`}
                      >
                        <CategoryIcon name={iconName} className="h-4 w-4" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="cat-desc">Description</Label>
                  <Textarea
                    id="cat-desc"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What kinds of Reels belong here?"
                    className="min-h-[76px]"
                  />
                </div>

                <div className="flex gap-2">
                  <Button type="submit" className="flex-1" disabled={saving}>
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    {editingId ? "Save Changes" : "Create Category"}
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

          {/* Categories List */}
          <div className="space-y-3 lg:col-span-8">
            {loading ? (
              <Skeleton className="h-72 w-full" />
            ) : categories.length === 0 ? (
              <Card className="border-dashed py-12 text-center">
                <CardContent className="pt-4 text-sm text-muted-foreground">
                  No categories yet. Create your first category on the left.
                </CardContent>
              </Card>
            ) : (
              categories.map((cat) => (
                <Card key={cat.id} className="transition-colors hover:border-primary/40">
                  <CardContent className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center">
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <CategoryIcon name={cat.icon} className="h-5 w-5" />
                      </div>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/library?categoryId=${cat.id}`}
                            className="font-semibold hover:text-primary"
                          >
                            {cat.name}
                          </Link>
                          {cat.parent && (
                            <Badge variant="outline" className="text-[11px]">
                              Child of {cat.parent.name}
                            </Badge>
                          )}
                          <Badge variant="secondary" className="text-[11px]">
                            {cat._count?.reels ?? 0} Reels
                          </Badge>
                        </div>
                        {cat.description && (
                          <p className="text-xs text-muted-foreground">{cat.description}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/library?categoryId=${cat.id}`}>Filter Library</Link>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => startEdit(cat)}
                        aria-label={`Edit ${cat.name}`}
                      >
                        <Edit3 className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => void handleDelete(cat)}
                        aria-label={`Delete ${cat.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
