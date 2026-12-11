import {
  productListResponseSchema,
  productSchema,
  type Product,
  type ProductListQuery,
  type ProductListResponse,
} from "@reelkix/shared";

const baseUrl = import.meta.env.VITE_API_URL ?? "";

async function getJson(path: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(`${baseUrl}${path}`, { signal });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json();
}

export async function fetchProducts(
  query: ProductListQuery,
  signal?: AbortSignal,
): Promise<ProductListResponse> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(key, String(value));
  }
  const body = await getJson(`/api/products?${params.toString()}`, signal);
  return productListResponseSchema.parse(body);
}

export async function fetchProduct(id: string, signal?: AbortSignal): Promise<Product | null> {
  const body = await getJson(`/api/products/${encodeURIComponent(id)}`, signal);
  return body === null ? null : productSchema.parse(body);
}
