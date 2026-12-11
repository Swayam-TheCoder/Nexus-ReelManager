"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Clock, Loader2, ShieldCheck } from "lucide-react";
import { AuthLayout } from "@/components/auth/auth-layout";
import { FourDigitCodeInput } from "@/components/auth/four-digit-code-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api";
import { authService } from "@/services/nexus.service";

const CODE_EXPIRY_SECONDS = 5 * 60;

function VerifyCodeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [email, setEmail] = useState(() => searchParams.get("email") || "");
  const [code, setCode] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(CODE_EXPIRY_SECONDS);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, "0");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }
    if (code.length !== 4) {
      setError("Please enter the complete 4-digit code.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const result = await authService.verifyResetCode(email.trim(), code);
      toast({
        type: "success",
        title: "Code verified",
        description: "Set your new password now.",
      });
      router.push(`/reset-password?token=${encodeURIComponent(result.resetToken)}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Invalid or expired code.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim()) {
      setError("Enter your email address before resending.");
      return;
    }
    setResending(true);
    setError(null);
    try {
      await authService.forgotPassword(email.trim());
      setCode("");
      setSecondsLeft(CODE_EXPIRY_SECONDS);
      toast({
        type: "info",
        title: "New code sent",
        description: "Previous codes have been invalidated.",
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to resend code.");
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      title="Enter verification code"
      subtitle="Check your email for the 4-digit password reset code"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="flex justify-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <ShieldCheck className="h-6 w-6" />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="email">Email address</Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="alex@example.com"
          />
        </div>

        <div className="space-y-3">
          <FourDigitCodeInput value={code} onChange={setCode} disabled={submitting} />
          <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            {secondsLeft > 0 ? (
              <span>
                Code expires in{" "}
                <strong className="font-mono text-foreground">
                  {mins}:{secs}
                </strong>
              </span>
            ) : (
              <span className="text-destructive">Code expired — request a new one</span>
            )}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-center text-xs text-destructive"
          >
            {error}
          </div>
        )}

        <Button
          type="submit"
          className="h-10 w-full"
          disabled={submitting || code.length !== 4 || secondsLeft === 0}
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Verify Code"}
        </Button>

        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="font-medium text-primary hover:underline disabled:opacity-50"
          >
            {resending ? "Sending..." : "Resend code"}
          </button>
          <Link href="/login" className="hover:text-foreground">
            Back to login
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}

export default function VerifyCodePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <VerifyCodeContent />
    </Suspense>
  );
}
