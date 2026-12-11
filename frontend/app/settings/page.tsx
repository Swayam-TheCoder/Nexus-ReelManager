"use client";

import React, { useState } from "react";
import { KeyRound, Loader2, LogOut, Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/hooks/use-auth";
import { ApiError } from "@/lib/api";
import { authService } from "@/services/nexus.service";

export default function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [revoking, setRevoking] = useState(false);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmNewPassword) {
      toast({ type: "error", title: "New passwords do not match" });
      return;
    }
    setSavingPassword(true);
    try {
      await authService.changePassword({
        currentPassword: user?.hasPassword ? currentPassword : undefined,
        newPassword,
        confirmNewPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      await refreshUser();
      toast({
        type: "success",
        title: "Password updated",
        description: "All other active sessions have been signed out.",
      });
    } catch (err) {
      toast({
        type: "error",
        title: "Could not update password",
        description: err instanceof ApiError ? err.message : "Check your inputs.",
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRevokeOthers = async () => {
    setRevoking(true);
    try {
      const res = await authService.revokeOtherSessions();
      await refreshUser();
      toast({
        type: "success",
        title: "Sessions revoked",
        description: `${res.revokedCount} other session(s) signed out.`,
      });
    } catch (err) {
      toast({
        type: "error",
        title: "Could not revoke sessions",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    } finally {
      setRevoking(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Customize appearance, manage password security, and control active sessions.
          </p>
        </div>

        {/* Theme Preference */}
        <Card>
          <CardHeader>
            <CardTitle>Appearance &amp; Theme</CardTitle>
            <CardDescription>
              NEXUS supports system-aware Dark and Light modes with zero flicker.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            {[
              { id: "light", label: "Light Mode", icon: Sun },
              { id: "dark", label: "Dark Mode", icon: Moon },
              { id: "system", label: "System Default", icon: Monitor },
            ].map((item) => {
              const Icon = item.icon;
              const active = theme === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTheme(item.id)}
                  className={`flex items-center gap-2.5 rounded-xl border p-3.5 text-sm font-medium transition-all ${
                    active
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-card hover:bg-accent"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </CardContent>
        </Card>

        {/* Password Security */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-primary" />
              {user?.hasPassword ? "Change Password" : "Set Account Password"}
            </CardTitle>
            <CardDescription>
              Passwords are hashed with Argon2id. Changing your password revokes other sessions.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePasswordChange} className="space-y-4">
              {user?.hasPassword && (
                <div className="space-y-1.5">
                  <Label htmlFor="current-password">Current Password</Label>
                  <Input
                    id="current-password"
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="new-password">New Password</Label>
                  <Input
                    id="new-password"
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 8 chars, upper, lower & number"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="confirm-new-password">Confirm New Password</Label>
                  <Input
                    id="confirm-new-password"
                    type="password"
                    required
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                  />
                </div>
              </div>

              <Button type="submit" disabled={savingPassword}>
                {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
                {user?.hasPassword ? "Update Password" : "Set Password"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Session Control */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <LogOut className="h-4 w-4 text-primary" />
              Active Sessions
            </CardTitle>
            <CardDescription>
              Currently active sessions on this account: {user?.activeSessionsCount ?? 1}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              variant="outline"
              disabled={revoking}
              onClick={handleRevokeOthers}
            >
              {revoking && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign out all other devices
            </Button>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
