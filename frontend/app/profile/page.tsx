"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, MailWarning, Shield, User } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/hooks/use-auth";
import { ApiError } from "@/lib/api";
import { formatShortDate } from "@/lib/utils";
import { authService } from "@/services/nexus.service";

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const [name, setName] = useState(user?.name || "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user?.name) {
      setName(user.name);
    }
  }, [user?.name]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await authService.updateProfile(name.trim());
      await refreshUser();
      toast({ type: "success", title: "Profile updated" });
    } catch (err) {
      toast({
        type: "error",
        title: "Update failed",
        description: err instanceof ApiError ? err.message : "Could not update profile.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Profile</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your NEXUS identity, verified email status, and linked sign-in providers.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-4 w-4 text-primary" />
              Account Identity
            </CardTitle>
            <CardDescription>
              Joined {formatShortDate(user?.createdAt)} • {user?.activeSessionsCount ?? 1} active
              session(s)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="profile-name">Full Name</Label>
                <Input
                  id="profile-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label>Email Address</Label>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2">
                  <span className="text-sm">{user?.email}</span>
                  {user?.emailVerifiedAt ? (
                    <Badge variant="success" className="gap-1">
                      <CheckCircle2 className="h-3 w-3" />
                      Verified
                    </Badge>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Badge variant="warning" className="gap-1">
                        <MailWarning className="h-3 w-3" />
                        Unverified
                      </Badge>
                      <Button asChild variant="link" size="sm" className="h-auto p-0 text-xs">
                        <Link href="/verify-email">Verify now</Link>
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Profile
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-primary" />
              Linked Authentication Methods
            </CardTitle>
            <CardDescription>
              How you can sign in to your isolated NEXUS account.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-lg border border-border p-3 text-sm">
              <span>Email &amp; Password (Argon2id)</span>
              <Badge variant={user?.hasPassword ? "success" : "secondary"}>
                {user?.hasPassword ? "Configured" : "Not Set"}
              </Badge>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border p-3 text-sm">
              <span>Google OAuth</span>
              <Badge variant={user?.providers?.includes("google") ? "success" : "secondary"}>
                {user?.providers?.includes("google") ? "Linked" : "Not Linked"}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
