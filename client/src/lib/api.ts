import {
  productListResponseSchema,
  productSchema,
  quotationPublicSchema,
  scanResponseSchema,
  type Product,
  type ProductListQuery,
  type ProductListResponse,
  type QuotationPublic,
  type ScanResponse,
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

export async function scanImage(image: Blob, signal?: AbortSignal): Promise<ScanResponse> {
  const formData = new FormData();
  formData.append("image", image, "scan.jpg");

  const response = await fetch(`${baseUrl}/api/vision/scan`, {
    method: "POST",
    body: formData,
    signal,
  });

  if (response.status === 429) {
    throw new Error("Too many scans. Please try again later.");
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const errorBody: unknown = await response.json();
      if (
        typeof errorBody === "object" &&
        errorBody !== null &&
        "message" in errorBody &&
        typeof errorBody.message === "string"
      ) {
        message = errorBody.message;
      }
    } catch {
      // Ignore non-JSON error body
    }
    throw new Error(message);
  }

  const body: unknown = await response.json();
  return scanResponseSchema.parse(body);
}

export async function createQuotationFromProduct(
  productId: string,
  preferredSize: string | null = null,
  signal?: AbortSignal,
): Promise<QuotationPublic> {
  const response = await fetch(`${baseUrl}/api/quotations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId, preferredSize }),
    signal,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const errorBody: unknown = await response.json();
      if (
        typeof errorBody === "object" &&
        errorBody !== null &&
        "message" in errorBody &&
        typeof errorBody.message === "string"
      ) {
        message = errorBody.message;
      }
    } catch {
      // Ignore non-JSON error body
    }
    throw new Error(message);
  }

  const body: unknown = await response.json();
  return quotationPublicSchema.parse(body);
}

export async function fetchQuotation(
  code: string,
  signal?: AbortSignal,
): Promise<QuotationPublic | null> {
  const body = await getJson(`/api/quotations/${encodeURIComponent(code)}`, signal);
  return body === null ? null : quotationPublicSchema.parse(body);
}

export async function requestManualQuotation(
  code: string,
  preferredSize: string | null = null,
): Promise<QuotationPublic> {
  const response = await fetch(
    `${baseUrl}/api/quotations/${encodeURIComponent(code)}/request`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preferredSize }),
    },
  );

  if (!response.ok) {
    throw new Error(`Request failed (${response.status})`);
  }

  const body: unknown = await response.json();
  return quotationPublicSchema.parse(body);
}
