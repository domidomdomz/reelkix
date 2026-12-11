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

export const adminQuotationListQuerySchema = z.object({
  status: quotationStatusSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
export type AdminQuotationListQuery = z.infer<typeof adminQuotationListQuerySchema>;

export const adminQuotationListResponseSchema = z.object({
  items: z.array(quotationAdminSchema),
  total: z.number().int().nonnegative(),
});
export type AdminQuotationListResponse = z.infer<typeof adminQuotationListResponseSchema>;

export const manualQuoteUpdateSchema = z
  .object({
    quotedModelName: z.string().trim().min(1).max(200).nullable().optional(),
    quotedFactoryName: z.string().trim().min(1).max(200).nullable().optional(),
    quotedPriceCents: z.number().int().nonnegative().nullable().optional(),
    adminNotes: z.string().trim().max(2000).nullable().optional(),
    status: z.enum(["QUOTED", "UNAVAILABLE"]).optional(),
  })
  .refine(
    (data) => !(data.status === "QUOTED" && data.quotedPriceCents === null),
    {
      message: "quotedPriceCents cannot be null when status is QUOTED",
      path: ["quotedPriceCents"],
    },
  );
export type ManualQuoteUpdateInput = z.infer<typeof manualQuoteUpdateSchema>;
