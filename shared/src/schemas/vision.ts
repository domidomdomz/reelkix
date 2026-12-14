import { z } from "zod";
import { QUOTATION_STATUSES } from "../constants.js";
import { productCategorySchema } from "./product.js";

export const CONFIDENCE_LEVELS = ["high", "medium", "low"] as const;

export const confidenceLevelSchema = z.enum(CONFIDENCE_LEVELS);
export type ConfidenceLevel = z.infer<typeof confidenceLevelSchema>;

export const visionResultSchema = z.object({
  category: productCategorySchema,
  brand: z.string().min(1),
  modelName: z.string().min(1),
  colorway: z.string().nullable(),
  confidenceLevel: confidenceLevelSchema,
  reasoning: z.string().max(500),
  topCandidates: z.array(z.string().min(1)).max(3),
});
export type VisionResult = z.infer<typeof visionResultSchema>;

export const MATCH_TYPES = ["exact", "different_colorway"] as const;
export const matchTypeSchema = z.enum(MATCH_TYPES);
export type MatchType = z.infer<typeof matchTypeSchema>;

export const scanMatchSchema = z.object({
  productId: z.string().uuid(),
  score: z.number().min(0).max(1),
  matchType: matchTypeSchema.default("exact"),
});
export type ScanMatch = z.infer<typeof scanMatchSchema>;

export const scanQuotationSchema = z.object({
  code: z.string().min(1),
  status: z.enum(QUOTATION_STATUSES),
});
export type ScanQuotation = z.infer<typeof scanQuotationSchema>;

export const scanResponseSchema = z.object({
  identification: visionResultSchema,
  match: scanMatchSchema.nullable(),
  quotation: scanQuotationSchema,
});
export type ScanResponse = z.infer<typeof scanResponseSchema>;
