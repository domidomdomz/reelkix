import { z } from "zod";
import { DEFAULT_CURRENCY, isValidSubcategoryForCategory } from "../constants.js";
import {
  conditionTypeSchema,
  productCategorySchema,
  productSchema,
  productSubcategorySchema,
} from "./product.js";
import { quotationAdminSchema, type QuotationAdmin } from "./quotation.js";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const optionalNullableTrimmedString = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .transform((value) => (value.length === 0 ? null : value))
    .nullable()
    .optional();

export function slugifyProductName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "product";
}

export const createProductSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(1)
      .max(120)
      .regex(SLUG_REGEX, "Slug must be lowercase letters, numbers, and hyphens")
      .optional(),
    sku: optionalNullableTrimmedString(64),
    name: z.string().trim().min(1).max(200),
    brand: z.string().trim().min(1).max(100),
    category: productCategorySchema,
    subcategory: productSubcategorySchema.nullable().optional(),
    conditionType: conditionTypeSchema,
    factoryName: optionalNullableTrimmedString(120),
    colorway: optionalNullableTrimmedString(120),
    sizeRange: optionalNullableTrimmedString(80),
    priceCents: z.number().int().nonnegative(),
    currency: z.string().trim().toUpperCase().length(3).default(DEFAULT_CURRENCY),
    aliases: z.array(z.string().trim().min(1).max(120)).max(50).default([]),
    imageUrls: z.array(z.string().trim().min(1).max(1000)).max(20).default([]),
    isAvailable: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (
      data.subcategory &&
      !isValidSubcategoryForCategory(data.category, data.subcategory)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Subcategory "${data.subcategory}" is not valid for category "${data.category}"`,
        path: ["subcategory"],
      });
    }
  });
export type CreateProductInput = z.infer<typeof createProductSchema>;

export const updateProductSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(1)
      .max(120)
      .regex(SLUG_REGEX, "Slug must be lowercase letters, numbers, and hyphens")
      .optional(),
    sku: optionalNullableTrimmedString(64),
    name: z.string().trim().min(1).max(200).optional(),
    brand: z.string().trim().min(1).max(100).optional(),
    category: productCategorySchema.optional(),
    subcategory: productSubcategorySchema.nullable().optional(),
    conditionType: conditionTypeSchema.optional(),
    factoryName: optionalNullableTrimmedString(120),
    colorway: optionalNullableTrimmedString(120),
    sizeRange: optionalNullableTrimmedString(80),
    priceCents: z.number().int().nonnegative().optional(),
    currency: z.string().trim().toUpperCase().length(3).optional(),
    aliases: z.array(z.string().trim().min(1).max(120)).max(50).optional(),
    imageUrls: z.array(z.string().trim().min(1).max(1000)).max(20).optional(),
    isAvailable: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  })
  .superRefine((data, ctx) => {
    if (
      data.category &&
      data.subcategory &&
      !isValidSubcategoryForCategory(data.category, data.subcategory)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Subcategory "${data.subcategory}" is not valid for category "${data.category}"`,
        path: ["subcategory"],
      });
    }
  });
export type UpdateProductInput = z.infer<typeof updateProductSchema>;

export const adminProductListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: productCategorySchema.optional(),
  subcategory: productSubcategorySchema.optional(),
  conditionType: conditionTypeSchema.optional(),
  brand: z.string().trim().max(60).optional(),
  isAvailable: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});
export type AdminProductListQuery = z.infer<typeof adminProductListQuerySchema>;

export interface ProductPrefillFromQuotation {
  name: string | null;
  brand: string | null;
  category: z.infer<typeof productCategorySchema>;
  subcategory: z.infer<typeof productSubcategorySchema> | null;
  conditionType: z.infer<typeof conditionTypeSchema>;
  factoryName: string | null;
  colorway: string | null;
  priceCents: number | null;
  aliases: string[];
  customerImageUrl: string | null;
}

export function buildProductPrefillFromQuotation(
  quotation: Pick<
    QuotationAdmin,
    | "aiResult"
    | "quotedModelName"
    | "quotedFactoryName"
    | "quotedPriceCents"
    | "customerImageUrl"
  >,
): ProductPrefillFromQuotation {
  const ai = quotation.aiResult;
  const name = quotation.quotedModelName?.trim() || ai?.modelName?.trim() || null;
  const brand = ai?.brand?.trim() || null;
  const category = ai?.category ?? "footwear";
  const factoryName = quotation.quotedFactoryName?.trim() || null;
  const colorway = ai?.colorway?.trim() || null;
  const priceCents = quotation.quotedPriceCents ?? null;

  const candidateAliases: string[] = [];
  if (ai?.modelName?.trim()) {
    candidateAliases.push(ai.modelName.trim());
  }
  if (ai?.topCandidates) {
    for (const candidate of ai.topCandidates) {
      const trimmed = candidate.trim();
      if (trimmed) candidateAliases.push(trimmed);
    }
  }

  const seen = new Set<string>();
  if (name) {
    seen.add(name.toLowerCase());
  }
  const aliases: string[] = [];
  for (const alias of candidateAliases) {
    const key = alias.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      aliases.push(alias);
    }
  }

  return {
    name,
    brand,
    category,
    subcategory: null,
    conditionType: "replica",
    factoryName,
    colorway,
    priceCents,
    aliases,
    customerImageUrl: quotation.customerImageUrl ?? null,
  };
}

export const createProductFromQuotationSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(1)
      .max(120)
      .regex(SLUG_REGEX, "Slug must be lowercase letters, numbers, and hyphens")
      .optional(),
    sku: optionalNullableTrimmedString(64),
    name: z.string().trim().min(1).max(200).optional(),
    brand: z.string().trim().min(1).max(100).optional(),
    category: productCategorySchema.optional(),
    subcategory: productSubcategorySchema.nullable().optional(),
    conditionType: conditionTypeSchema.optional(),
    factoryName: optionalNullableTrimmedString(120),
    colorway: optionalNullableTrimmedString(120),
    sizeRange: optionalNullableTrimmedString(80),
    priceCents: z.number().int().nonnegative().optional(),
    currency: z.string().trim().toUpperCase().length(3).optional(),
    aliases: z.array(z.string().trim().min(1).max(120)).max(50).optional(),
    isAvailable: z.boolean().optional(),
    reuseCustomerImage: z.boolean().default(true),
    linkQuotation: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (
      data.category &&
      data.subcategory &&
      !isValidSubcategoryForCategory(data.category, data.subcategory)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Subcategory "${data.subcategory}" is not valid for category "${data.category}"`,
        path: ["subcategory"],
      });
    }
  });
export type CreateProductFromQuotationInput = z.infer<
  typeof createProductFromQuotationSchema
>;

export const createProductFromQuotationResponseSchema = z.object({
  product: productSchema,
  quotation: quotationAdminSchema,
});
export type CreateProductFromQuotationResponse = z.infer<
  typeof createProductFromQuotationResponseSchema
>;
