import { productListQuerySchema, type ProductListQuery } from "@reelkix/shared";

export function catalogueQueryFromParams(params: URLSearchParams): ProductListQuery {
  const parsed = productListQuerySchema.safeParse(Object.fromEntries(params));
  return parsed.success ? parsed.data : productListQuerySchema.parse({});
}
