import { z } from "zod";
import { QUOTATION_SOURCES, QUOTATION_STATUSES } from "../constants.js";
import { visionResultSchema } from "./vision.js";

export const quotationStatusSchema = z.enum(QUOTATION_STATUSES);
export type QuotationStatus = z.infer<typeof quotationStatusSchema>;

export const quotationSourceSchema = z.enum(QUOTATION_SOURCES);
export type QuotationSource = z.infer<typeof quotationSourceSchema>;

export const quotationPublicSchema = z.object({
  code: z.string().min(1),
  status: quotationStatusSchema,
  source: quotationSourceSchema,
  customerImageUrl: z.string().nullable(),
  aiResult: visionResultSchema.nullable(),
  quotedModelName: z.string().nullable(),
  quotedFactoryName: z.string().nullable(),
  quotedPriceCents: z.number().int().nonnegative().nullable(),
  expiresAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
});
export type QuotationPublic = z.infer<typeof quotationPublicSchema>;

export const quotationAdminSchema = quotationPublicSchema.extend({
  id: z.string().uuid(),
  matchedProductId: z.string().uuid().nullable(),
  adminNotes: z.string().nullable(),
  quotedByUserId: z.string().uuid().nullable(),
  updatedAt: z.string().datetime(),
});
export type QuotationAdmin = z.infer<typeof quotationAdminSchema>;

export const createQuotationFromProductSchema = z.object({
  productId: z.string().uuid(),
});
export type CreateQuotationFromProductInput = z.infer<typeof createQuotationFromProductSchema>;
