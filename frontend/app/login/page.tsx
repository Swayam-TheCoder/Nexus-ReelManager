"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { AuthLayout } from "@/components/auth/auth-layout";
import { GoogleOAuthButton } from "@/components/auth/google-oauth-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/hooks/use-auth";
import { ApiError } from "@/lib/api";
import { authService } from "@/services/nexus.service";

const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

type LoginValues = z.infer<typeof loginSchema>;

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  invalid_oauth_state:
    "Security state validation failed. Please try Google sign-in again.",
  google_auth_failed: "Google authentication could not be completed.",
  google_not_configured:
    "Google OAuth is not configured on the backend server yet.",
  unverified_account_link_blocked:
    "An unverified email/password account exists for this email. Sign in with your password and verify your email before linking Google.",
  google_email_unverified: "Your Google email address must be verified.",
};

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser } = useAuth();
  const { toast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    const errParam = searchParams.get("error");
    if (errParam) {
      setServerError(
        OAUTH_ERROR_MESSAGES[errParam] ||
          "Unable to complete sign-in. Please try again.",
      );
    }
  }, [searchParams]);

  const requestedReturnTo = searchParams.get("returnTo");

  const returnTo = (() => {
    if (!requestedReturnTo) return "/dashboard";

    try {
      const target = new URL(requestedReturnTo, window.location.origin);

      if (
        target.origin === window.location.origin &&
        target.pathname === "/share/confirm"
      ) {
        return `${target.pathname}${target.search}`;
      }
    } catch {
      // Invalid return URL
    }

    return "/dashboard";
  })();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginValues) => {
    setServerError(null);
    try {
      const data = await authService.login(values);
      setUser(data.user);
      toast({ type: "success", title: "Welcome back to NEXUS" });
      router.push(returnTo);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Invalid email or password.";
      setServerError(message);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to access your NEXUS knowledge library"
    >
      <div className="space-y-4">
        <GoogleOAuthButton label="Continue with Google" returnTo={returnTo}/>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-border" />
          <span className="mx-3 shrink-0 text-xs uppercase text-muted-foreground">
            Or sign in with email
          </span>
          <div className="flex-grow border-t border-border" />
        </div>

        {serverError && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email address</Label>
            <Input
              id="email"
              type="email"
              placeholder="alex@example.com"
              autoComplete="email"
              {...register("email")}
            />
            {errors.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-primary hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="password"
              type="password"
              placeholder="Enter your password"
              autoComplete="current-password"
              {...register("password")}
            />
            {errors.password && (
              <p className="text-xs text-destructive">
                {errors.password.message}
              </p>
            )}
          </div>

          <Button type="submit" className="h-10 w-full" disabled={isSubmitting}>
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              "Sign in"
            )}
          </Button>
        </form>

        <p className="text-center text-xs text-muted-foreground">
          New to NEXUS?{" "}
          <Link
            href="/register"
            className="font-medium text-primary hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <LoginFormContent />
    </Suspense>
  );
}
