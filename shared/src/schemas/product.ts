import { z } from "zod";
import {
  CONDITION_TYPES,
  PRODUCT_CATEGORIES,
  PRODUCT_SORT_OPTIONS,
  PRODUCT_SUBCATEGORIES,
} from "../constants.js";

export const productCategorySchema = z.enum(PRODUCT_CATEGORIES);
export const productSubcategorySchema = z.enum(PRODUCT_SUBCATEGORIES);
export const conditionTypeSchema = z.enum(CONDITION_TYPES);
export const productSortSchema = z.enum(PRODUCT_SORT_OPTIONS);

export const productSchema = z.object({
  id: z.string().uuid(),
  slug: z.string().min(1),
  sku: z.string().min(1).nullable(),
  name: z.string().min(1),
  brand: z.string().min(1),
  category: productCategorySchema,
  subcategory: productSubcategorySchema.nullable(),
  conditionType: conditionTypeSchema,
  factoryName: z.string().nullable(),
  colorway: z.string().nullable(),
  sizeRange: z.string().min(1).nullable(),
  priceCents: z.number().int().nonnegative(),
  currency: z.string().length(3),
  aliases: z.array(z.string()),
  imageUrls: z.array(z.string()),
  isAvailable: z.boolean(),
});
export type Product = z.infer<typeof productSchema>;

export const productListQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    category: productCategorySchema.optional(),
    subcategory: productSubcategorySchema.optional(),
    conditionType: conditionTypeSchema.optional(),
    brand: z.string().trim().max(60).optional(),
    minPriceCents: z.coerce.number().int().nonnegative().optional(),
    maxPriceCents: z.coerce.number().int().nonnegative().optional(),
    sort: productSortSchema.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(24),
  })
  .refine(
    (query) =>
      query.minPriceCents === undefined ||
      query.maxPriceCents === undefined ||
      query.minPriceCents <= query.maxPriceCents,
    { message: "minPriceCents must be less than or equal to maxPriceCents", path: ["minPriceCents"] },
  );
export type ProductListQuery = z.infer<typeof productListQuerySchema>;

export const productListResponseSchema = z.object({
  items: z.array(productSchema),
  page: z.number().int().min(1),
  limit: z.number().int().min(1),
  total: z.number().int().nonnegative(),
});
export type ProductListResponse = z.infer<typeof productListResponseSchema>;
