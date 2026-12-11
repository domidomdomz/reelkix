import {
  adminQuotationListResponseSchema,
  adminUserListResponseSchema,
  adminUserSchema,
  authResponseSchema,
  createProductFromQuotationResponseSchema,
  productListResponseSchema,
  productSchema,
  quotationAdminSchema,
  type AdminProductListQuery,
  type AdminQuotationListQuery,
  type AdminQuotationListResponse,
  type AdminUser,
  type AdminUserListResponse,
  type AuthUser,
  type CreateAdminUserInput,
  type CreateProductFromQuotationInput,
  type CreateProductFromQuotationResponse,
  type CreateProductInput,
  type ManualQuoteUpdateInput,
  type Product,
  type ProductListResponse,
  type QuotationAdmin,
  type UpdateAdminUserInput,
  type UpdateProductInput,
} from "@reelkix/shared";
import { z } from "zod";

const baseUrl = import.meta.env.VITE_API_URL ?? "";

const uploadProductImageResponseSchema = z.object({
  product: productSchema,
  imageUrl: z.string(),
});

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function extractErrorMessage(response: Response): Promise<string> {
  let message = `Request failed (${response.status})`;
  try {
    const body: unknown = await response.json();
    if (typeof body === "object" && body !== null) {
      if ("message" in body && typeof body.message === "string") {
        message = body.message;
      } else if (
        "issues" in body &&
        Array.isArray(body.issues) &&
        body.issues.length > 0 &&
        typeof body.issues[0] === "object" &&
        body.issues[0] !== null &&
        "message" in body.issues[0] &&
        typeof body.issues[0].message === "string"
      ) {
        message = body.issues[0].message;
      }
    }
  } catch {
    // Ignore non-JSON error body
  }
  return message;
}

async function adminFetchJson(
  path: string,
  init: RequestInit = {},
): Promise<unknown> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init.body && !(init.body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
      ...init.headers,
    },
  });

  if (!response.ok) {
    throw new ApiError(response.status, await extractErrorMessage(response));
  }

  return response.json();
}

export async function fetchCurrentUser(signal?: AbortSignal): Promise<AuthUser | null> {
  const response = await fetch(`${baseUrl}/api/admin/auth/me`, {
    credentials: "include",
    signal,
  });

  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    throw new ApiError(response.status, await extractErrorMessage(response));
  }

  const body: unknown = await response.json();
  return authResponseSchema.parse(body).user;
}

export async function loginAdmin(email: string, password: string): Promise<AuthUser> {
  const body = await adminFetchJson("/api/admin/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  return authResponseSchema.parse(body).user;
}

export async function logoutAdmin(): Promise<void> {
  await adminFetchJson("/api/admin/auth/logout", { method: "POST" });
}

export async function fetchAdminProducts(
  query: Partial<AdminProductListQuery>,
  signal?: AbortSignal,
): Promise<ProductListResponse> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  }
  const qs = params.toString();
  const body = await adminFetchJson(`/api/admin/products${qs ? `?${qs}` : ""}`, { signal });
  return productListResponseSchema.parse(body);
}

export async function createAdminProduct(input: CreateProductInput): Promise<Product> {
  const body = await adminFetchJson("/api/admin/products", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return productSchema.parse(body);
}

export async function updateAdminProduct(
  id: string,
  input: UpdateProductInput,
): Promise<Product> {
  const body = await adminFetchJson(`/api/admin/products/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  return productSchema.parse(body);
}

export async function archiveAdminProduct(id: string): Promise<Product> {
  const body = await adminFetchJson(`/api/admin/products/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  return productSchema.parse(body);
}

export async function uploadAdminProductImage(
  id: string,
  file: File,
): Promise<{ product: Product; imageUrl: string }> {
  const formData = new FormData();
  formData.append("image", file, file.name);
  const body = await adminFetchJson(`/api/admin/products/${encodeURIComponent(id)}/images`, {
    method: "POST",
    body: formData,
  });
  return uploadProductImageResponseSchema.parse(body);
}

export async function fetchAdminQuotations(
  query: Partial<AdminQuotationListQuery>,
  signal?: AbortSignal,
): Promise<AdminQuotationListResponse> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) {
      params.set(key, String(value));
    }
  }
  const qs = params.toString();
  const body = await adminFetchJson(`/api/admin/quotations${qs ? `?${qs}` : ""}`, { signal });
  return adminQuotationListResponseSchema.parse(body);
}

export async function updateAdminQuotation(
  id: string,
  input: ManualQuoteUpdateInput,
): Promise<QuotationAdmin> {
  const body = await adminFetchJson(`/api/admin/quotations/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  return quotationAdminSchema.parse(body);
}

export async function createProductFromQuotation(
  quotationId: string,
  input: Partial<CreateProductFromQuotationInput>,
): Promise<CreateProductFromQuotationResponse> {
  const body = await adminFetchJson(
    `/api/admin/quotations/${encodeURIComponent(quotationId)}/product`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
  return createProductFromQuotationResponseSchema.parse(body);
}

export async function fetchAdminUsers(signal?: AbortSignal): Promise<AdminUserListResponse> {
  const body = await adminFetchJson("/api/admin/users", { signal });
  return adminUserListResponseSchema.parse(body);
}

export async function createAdminUser(input: CreateAdminUserInput): Promise<AdminUser> {
  const body = await adminFetchJson("/api/admin/users", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return adminUserSchema.parse(body);
}

export async function updateAdminUser(
  id: string,
  input: UpdateAdminUserInput,
): Promise<AdminUser> {
  const body = await adminFetchJson(`/api/admin/users/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  return adminUserSchema.parse(body);
}
