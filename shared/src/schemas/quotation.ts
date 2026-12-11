import { z } from "zod";
import { QUOTATION_SOURCES, QUOTATION_STATUSES } from "../constants.js";
import { visionResultSchema } from "./vision.js";

export const quotationStatusSchema = z.enum(QUOTATION_STATUSES);
export type QuotationStatus = z.infer<typeof quotationStatusSchema>;

export const quotationSourceSchema = z.enum(QUOTATION_SOURCES);
export type QuotationSource = z.infer<typeof quotationSourceSchema>;

export const PREFERRED_SIZE_MAX_LENGTH = 50;

/**
 * Optional customer size preference (e.g. "US 10", "EU 44", "L").
 * Input is trimmed; an empty string becomes `null`, so "no preference" is stored
 * the same way whether the field was omitted or left blank.
 */
export const preferredSizeInputSchema = z
  .string()
  .trim()
  .max(PREFERRED_SIZE_MAX_LENGTH)
  .transform((value) => (value.length === 0 ? null : value))
  .nullable()
  .optional();
export type PreferredSizeInput = z.infer<typeof preferredSizeInputSchema>;

export const quotationPublicSchema = z.object({
  code: z.string().min(1),
  status: quotationStatusSchema,
  source: quotationSourceSchema,
  customerImageUrl: z.string().nullable(),
  aiResult: visionResultSchema.nullable(),
  quotedModelName: z.string().nullable(),
  quotedFactoryName: z.string().nullable(),
  quotedPriceCents: z.number().int().nonnegative().nullable(),
  preferredSize: z.string().nullable(),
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
  preferredSize: preferredSizeInputSchema,
});
export type CreateQuotationFromProductInput = z.infer<typeof createQuotationFromProductSchema>;

/**
 * Body for `POST /api/quotations/:code/request`. Every field is optional so the
 * endpoint still works with no body; `preferredSize: null` (or omitted) keeps any
 * size the customer already saved.
 */
export const requestQuotationBodySchema = z.object({
  preferredSize: preferredSizeInputSchema,
});
export type RequestQuotationBody = z.infer<typeof requestQuotationBodySchema>;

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
