import { CorsOptions } from "cors";
import { env } from "./env";
import { ForbiddenError } from "../utils/errors";

function normalizeOrigin(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    return new URL(trimmed).origin;
  } catch {
    return null;
  }
}

const extraEnvOrigins = env.CORS_ALLOWED_ORIGINS.split(",")
  .map(normalizeOrigin)
  .filter((origin): origin is string => Boolean(origin));

const devOrigins =
  env.NODE_ENV !== "production"
    ? ["http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:5173"]
    : [];

const defaultDeployedOrigins = [
  "https://nexus-reel-manager.vercel.app",
  "https://nexus-reel-manager-git-main-hello-e803509d.vercel.app",
];

export const allowedOrigins = Array.from(
  new Set(
    [
      normalizeOrigin(env.FRONTEND_URL),
      ...defaultDeployedOrigins.map(normalizeOrigin),
      ...extraEnvOrigins,
      ...devOrigins.map(normalizeOrigin),
    ].filter((origin): origin is string => Boolean(origin))
  )
);

export function isAllowedOrigin(origin: string): boolean {
  const normalized = normalizeOrigin(origin);
  return Boolean(normalized && allowedOrigins.includes(normalized));
}

export const corsOptions: CorsOptions = {
  origin: (origin, callback) => {
    if (!origin || isAllowedOrigin(origin)) {
      callback(null, true);
      return;
    }
    callback(new ForbiddenError(`CORS blocked origin: ${origin}`, "CORS_ORIGIN_BLOCKED"));
  },
  credentials: true,
  methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "X-CSRF-Token"],
  exposedHeaders: ["X-CSRF-Token"],
  optionsSuccessStatus: 204,
  maxAge: 86400,
};
