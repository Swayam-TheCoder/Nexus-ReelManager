"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CheckSquare,
  FolderTree,
  History,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  PlusCircle,
  Settings,
  Sparkles,
  Tag,
  User,
  X,
} from "lucide-react";
import { AuthGuard } from "@/components/auth/auth-guard";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { reviewService } from "@/services/nexus.service";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/library", label: "Reel Library", icon: Library },
  { href: "/add", label: "Add Reel", icon: PlusCircle },
  { href: "/review", label: "AI Review Queue", icon: CheckSquare, badgeKey: "review" },
  { href: "/categories", label: "Categories", icon: FolderTree },
  { href: "/tags", label: "Personal Tags", icon: Tag },
  { href: "/history", label: "Watched History", icon: History },
];

const SECONDARY_ITEMS = [
  { href: "/profile", label: "Profile", icon: User },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [reviewCount, setReviewCount] = useState<number>(0);

  useEffect(() => {
    if (!user) return;
    reviewService
      .list()
      .then((res) => setReviewCount(res.reels.length))
      .catch(() => undefined);
  }, [user, pathname]);

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  const renderNavLinks = (onNavigate?: () => void) => (
    <div className="flex flex-1 flex-col justify-between gap-6">
      <nav className="space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4" />
                {item.label}
              </span>
              {item.badgeKey === "review" && reviewCount > 0 && (
                <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary">
                  {reviewCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-border pt-4">
        {SECONDARY_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}

        <div className="flex items-center justify-between px-1 pt-2">
          <ThemeToggle />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            className="gap-1.5 text-muted-foreground hover:text-destructive"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </Button>
        </div>

        {user && (
          <div className="mt-2 flex items-center gap-2.5 rounded-lg border border-border bg-muted/40 px-3 py-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-foreground">{user.name}</p>
              <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <AuthGuard>
      <div className="flex min-h-screen bg-background">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-card/50 p-4 lg:flex">
          <Link href="/dashboard" className="mb-6 flex items-center gap-2.5 px-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-wider">NEXUS</span>
              <span className="block text-[10px] text-muted-foreground">Knowledge Library</span>
            </div>
          </Link>
          {renderNavLinks()}
        </aside>

        {/* Mobile Header + Drawer */}
        <div className="flex flex-1 flex-col min-w-0">
          <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background/85 px-4 py-3 backdrop-blur-md lg:hidden">
            <Link href="/dashboard" className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Sparkles className="h-3.5 w-3.5" />
              </div>
              <span className="text-sm font-bold tracking-wider">NEXUS</span>
            </Link>
            <div className="flex items-center gap-1">
              <ThemeToggle compact />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Toggle navigation"
                onClick={() => setMobileOpen(true)}
              >
                <Menu className="h-5 w-5" />
              </Button>
            </div>
          </header>

          {mobileOpen && (
            <div className="fixed inset-0 z-50 flex lg:hidden">
              <div
                className="fixed inset-0 bg-black/50 backdrop-blur-sm"
                onClick={() => setMobileOpen(false)}
              />
              <div className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-border bg-card p-4 shadow-xl">
                <div className="mb-6 flex items-center justify-between px-1">
                  <span className="text-sm font-bold tracking-wider">NEXUS</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setMobileOpen(false)}
                    aria-label="Close navigation"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                {renderNavLinks(() => setMobileOpen(false))}
              </div>
            </div>
          )}

          <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
            {children}
          </main>
        </div>
      </div>
    </AuthGuard>
  );
}
