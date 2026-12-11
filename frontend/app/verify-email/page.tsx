"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, MailCheck } from "lucide-react";
import { AuthLayout } from "@/components/auth/auth-layout";
import { FourDigitCodeInput } from "@/components/auth/four-digit-code-input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/hooks/use-auth";
import { ApiError } from "@/lib/api";
import { authService } from "@/services/nexus.service";

export default function VerifyEmailPage() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 4) {
      setError("Enter all 4 digits from your verification email.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await authService.verifyEmail(code);
      await refreshUser();
      toast({
        type: "success",
        title: "Email verified",
        description: "Your account ownership is now verified.",
      });
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Verification failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setError(null);
    try {
      await authService.resendVerification();
      toast({
        type: "info",
        title: "Verification code sent",
        description: "Check your inbox for a fresh 4-digit code.",
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not resend code.");
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      title="Verify your email"
      subtitle={
        user
          ? `Enter the 4-digit code sent to ${user.email}`
          : "Enter the 4-digit verification code sent to your inbox"
      }
    >
      <form onSubmit={handleVerify} className="space-y-6">
        <div className="flex justify-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <MailCheck className="h-6 w-6" />
          </div>
        </div>

        <FourDigitCodeInput value={code} onChange={setCode} disabled={submitting} />

        {error && (
          <p role="alert" className="text-center text-xs text-destructive">
            {error}
          </p>
        )}

        <Button type="submit" className="h-10 w-full" disabled={submitting || code.length !== 4}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Verify Email"}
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
          <Link href="/dashboard" className="hover:text-foreground">
            Skip for now →
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}
