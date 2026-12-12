import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  CORS_ORIGIN: z.string().url().default("http://localhost:5173"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  STORAGE_DRIVER: z.enum(["local", "r2"]).default("local"),
  STORAGE_PUBLIC_BASE_URL: z
    .string()
    .url()
    .default("http://localhost:3000/uploads"),
  R2_ENDPOINT: z.string().url().optional(),
  R2_ACCESS_KEY_ID: z.string().min(1).optional(),
  R2_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  R2_BUCKET: z.string().min(1).optional(),
  VISION_PROVIDER: z.enum(["gemini", "mock"]).default("mock"),
  GEMINI_API_KEY: z.string().min(1).optional(),
  GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  SENTRY_DSN: z.string().url().optional(),
});

export const config = envSchema.parse(process.env);
