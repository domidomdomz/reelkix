import { z } from "zod";
import { DEFAULT_CURRENCY } from "../constants.js";
import { conditionTypeSchema, productCategorySchema } from "./product.js";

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

export const createProductSchema = z.object({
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
  conditionType: conditionTypeSchema,
  factoryName: optionalNullableTrimmedString(120),
  colorway: optionalNullableTrimmedString(120),
  sizeRange: optionalNullableTrimmedString(80),
  priceCents: z.number().int().nonnegative(),
  currency: z.string().trim().toUpperCase().length(3).default(DEFAULT_CURRENCY),
  aliases: z.array(z.string().trim().min(1).max(120)).max(50).default([]),
  imageUrls: z.array(z.string().trim().min(1).max(1000)).max(20).default([]),
  isAvailable: z.boolean().default(true),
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
  });
export type UpdateProductInput = z.infer<typeof updateProductSchema>;

export const adminProductListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: productCategorySchema.optional(),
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
