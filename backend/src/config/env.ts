import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  DATABASE_URL: z.string().min(1).default("postgresql://postgres:postgres@localhost:5432/nexus"),
  DIRECT_URL: z.string().optional(),
  PORT: z.coerce.number().int().positive().default(5000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  FRONTEND_URL: z.string().url().default("http://localhost:3000"),
  CORS_ALLOWED_ORIGINS: z.string().optional().default(""),
  SESSION_SECRET: z
    .string()
    .min(16)
    .default("dev-only-insecure-session-secret-change-in-production"),
  GOOGLE_CLIENT_ID: z.string().optional().default(""),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(""),
  GOOGLE_CALLBACK_URL: z
    .string()
    .optional()
    .default("http://localhost:5000/api/auth/google/callback"),
  GEMINI_API_KEY: z.string().optional().default(""),
  GEMINI_MODEL: z.string().optional().default(""),
  EMAIL_PROVIDER_API_KEY: z.string().optional().default(""),
  EMAIL_FROM: z.string().optional().default("NEXUS <noreply@nexus.local>"),
  INSTAGRAM_OEMBED_ACCESS_TOKEN: z.string().optional().default(""),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:", parsed.error.flatten().fieldErrors);
  throw new Error("Environment validation failed");
}

export const env = parsed.data;

if (
  env.NODE_ENV === "production" &&
  env.SESSION_SECRET === "dev-only-insecure-session-secret-change-in-production"
) {
  throw new Error("SESSION_SECRET must be set to a secure random value in production.");
}

export const features = {
  googleOAuth: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
  gemini: Boolean(env.GEMINI_API_KEY && env.GEMINI_MODEL),
  email: Boolean(env.EMAIL_PROVIDER_API_KEY),
  instagramOEmbed: Boolean(env.INSTAGRAM_OEMBED_ACCESS_TOKEN),
};

if (
  env.NODE_ENV === "production" &&
  features.googleOAuth &&
  env.GOOGLE_CALLBACK_URL.includes("localhost")
) {
  console.warn(
    "[NEXUS] Warning: NODE_ENV is production and Google OAuth is enabled, but GOOGLE_CALLBACK_URL still points to localhost."
  );
}
