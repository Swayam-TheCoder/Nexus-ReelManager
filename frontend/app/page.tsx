"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Eye,
  FolderTree,
  Layers,
  Lock,
  Search,
  Sparkles,
  Tag,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

const PILLARS = [
  {
    icon: Eye,
    title: "Distraction-Free Focus Mode",
    description:
      "Watch one saved Reel inside a clean, centered official Instagram embed — no algorithmic feed, no endless scroll, no recommendations trap.",
  },
  {
    icon: Brain,
    title: "Grounded AI Insights",
    description:
      "Generate structured titles, descriptions, summaries, key takeaways, and category suggestions from accessible captions, transcripts, and notes.",
  },
  {
    icon: CheckCircle2,
    title: "Human-in-the-Loop Review",
    description:
      "AI assists, never auto-publishes. Inspect, refine, and explicitly approve every Reel before it enters your permanent knowledge library.",
  },
  {
    icon: FolderTree,
    title: "Hierarchical Categories",
    description:
      "Start with 7 curated learning pillars and customize nested parent/child categories tailored to your intellectual goals.",
  },
  {
    icon: Tag,
    title: "100% Personal Tags",
    description:
      "Tags are strictly your own labels — Must Revisit, Practical, Deep Thinking. AI never invents or pollutes your personal taxonomy.",
  },
  {
    icon: Search,
    title: "Searchable Second Brain",
    description:
      "Instantly find saved insights across titles, summaries, categories, personal tags, and your private study notes.",
  },
];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Subtle atmospheric header glow */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 -z-10 overflow-hidden">
        <div className="mx-auto h-[28rem] max-w-5xl rounded-full bg-primary/10 blur-3xl" />
      </div>

      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <Sparkles className="h-4 w-4" />
            </div>
            <span className="text-base font-bold tracking-wider">NEXUS</span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle compact />
            {user ? (
              <Button asChild size="sm">
                <Link href="/dashboard">
                  Open Library
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/login">Sign in</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/register">Get Started</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 sm:pt-24">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-sm">
              <Layers className="h-3.5 w-3.5 text-primary" />
              Intentional Personal Reel Knowledge System
            </div>
            <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
              Turn saved Instagram Reels into{" "}
              <span className="bg-gradient-to-r from-primary to-violet-500 bg-clip-text text-transparent">
                structured knowledge
              </span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Stop losing valuable insights inside chaotic bookmark folders. NEXUS organizes your
              saved learning Reels with grounded AI summaries, user-controlled approval, personal
              tags, and a distraction-free Focus Mode.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link href={user ? "/dashboard" : "/register"}>
                  {user ? "Go to Dashboard" : "Create Free Library"}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
                <Link href="/login">Sign in to NEXUS</Link>
              </Button>
            </div>
          </div>

          {/* Minimal Product Preview Card */}
          <div className="mt-16 rounded-2xl border border-border bg-card/90 p-2 shadow-2xl">
            <div className="rounded-xl border border-border/80 bg-background p-6 sm:p-8">
              <div className="grid gap-6 md:grid-cols-3">
                <div className="rounded-xl border border-border bg-card p-4">
                  <span className="text-xs font-medium text-primary">1. Capture URL</span>
                  <h3 className="mt-1.5 font-semibold">Zero Video Storage</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Paste any Instagram Reel link. Duplicate detection prevents clutter, and no
                    video binaries are ever downloaded or stored.
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-card p-4">
                  <span className="text-xs font-medium text-primary">2. Review & Curate</span>
                  <h3 className="mt-1.5 font-semibold">AI Assists, You Decide</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Edit AI-drafted titles, takeaways, and categories. Attach your own personal
                    tags before approving to your library.
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-card p-4">
                  <span className="text-xs font-medium text-primary">3. Revisit Intentionally</span>
                  <h3 className="mt-1.5 font-semibold">Focus Mode Player</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Watch a single Reel alongside key takeaways and private notes, mark it watched,
                    and return intentionally.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Grid */}
        <section className="border-t border-border bg-muted/20 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Built for deep learning, not doomscrolling
              </h2>
              <p className="mt-3 text-sm text-muted-foreground sm:text-base">
                Every workflow in NEXUS is engineered around focus, user ownership, and privacy.
              </p>
            </div>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {PILLARS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-xl border border-border bg-card p-6 shadow-sm transition-colors hover:border-primary/40"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 font-semibold">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5" />
            <span>Private, isolated knowledge libraries with Argon2id & HTTP-only sessions</span>
          </div>
          <span>NEXUS — Personal Reel Knowledge Library</span>
        </div>
      </footer>
    </div>
  );
}
