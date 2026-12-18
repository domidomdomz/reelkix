import {
  visionResultSchema,
  type AdminQuotationListQuery,
  type AdminQuotationListResponse,
  type ManualQuoteUpdateInput,
  type QuotationAdmin,
  type QuotationPublic,
  type QuotationStatus,
  type VisionResult,
} from "@reelkix/shared";
import type { Db } from "../../shared/db/client.js";
import type { CatalogueService } from "../catalogue/catalogue.service.js";
import { generateQuotationCode } from "./code-generator.js";
import {
  findQuotationByCode,
  findQuotationById,
  insertQuotation,
  listQuotations,
  updateQuotationById,
  type NewQuotation,
  type QuotationRow,
} from "./quotations.repository.js";

const QUOTE_TTL_MS = 48 * 60 * 60 * 1000;
const MAX_CODE_INSERT_ATTEMPTS = 5;

export interface CreateFromScanInput {
  customerImageUrl: string;
  aiResult: VisionResult;
  matchedProductId: string | null;
}

export interface RequestManualQuoteInput {
  /** Saved when provided and different from the stored value. `null` leaves any saved size unchanged. */
  preferredSize?: string | null;
}

export interface QuotationsService {
  /** `preferredSize` is optional; `null` or omitted means the customer gave no size preference. */
  createFromProduct(productId: string, preferredSize?: string | null): Promise<QuotationPublic | null>;
  createFromScan(input: CreateFromScanInput): Promise<QuotationPublic>;
  getByCode(code: string): Promise<QuotationPublic | null>;
  requestManualQuote(
    code: string,
    input?: RequestManualQuoteInput,
  ): Promise<QuotationPublic | null>;
  getForAdminById(id: string): Promise<QuotationAdmin | null>;
  listForAdmin(filters: AdminQuotationListQuery): Promise<AdminQuotationListResponse>;
  updateManualQuote(
    id: string,
    input: ManualQuoteUpdateInput,
    actorUserId: string,
  ): Promise<QuotationAdmin | null>;
  linkMatchedProduct(
    id: string,
    product: {
      id: string;
      name: string;
      factoryName: string | null;
      priceCents: number;
    },
    actorUserId: string,
  ): Promise<QuotationAdmin | null>;
}

export interface QuotationsServiceOptions {
  generateCode?: () => string;
  now?: () => Date;
}

function hasPgCode(value: unknown, pgCode: string): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    "code" in value &&
    (value as { code?: unknown }).code === pgCode
  );
}

function isUniqueViolation(error: unknown): boolean {
  if (hasPgCode(error, "23505")) return true;
  if (typeof error === "object" && error !== null && "cause" in error) {
    return hasPgCode((error as { cause?: unknown }).cause, "23505");
  }
  return false;
}

function resolveStatus(row: QuotationRow, now: Date): QuotationStatus {
  if (
    row.status === "QUOTED" &&
    row.expiresAt !== null &&
    row.expiresAt.getTime() <= now.getTime()
  ) {
    return "EXPIRED";
  }
  return row.status;
}

const LEGACY_CATEGORY_MAP: Record<string, string> = {
  shoes: "footwear",
  shirts: "tops",
  pants: "bottoms",
  apparel_other: "other_apparels",
  sunglasses: "other_apparels",
};

function parseStoredAiResult(raw: unknown): VisionResult | null {
  if (raw === null) return null;
  if (typeof raw === "object" && raw !== null && "category" in raw) {
    const category = (raw as { category?: unknown }).category;
    if (typeof category === "string" && category in LEGACY_CATEGORY_MAP) {
      return visionResultSchema.parse({
        ...raw,
        category: LEGACY_CATEGORY_MAP[category],
      });
    }
  }
  return visionResultSchema.parse(raw);
}

function toPublicQuotation(row: QuotationRow, now: Date): QuotationPublic {
  return {
    code: row.code,
    status: resolveStatus(row, now),
    source: row.source,
    customerImageUrl: row.customerImageUrl,
    aiResult: parseStoredAiResult(row.aiResult),
    quotedModelName: row.quotedModelName,
    quotedFactoryName: row.quotedFactoryName,
    quotedPriceCents: row.quotedPriceCents,
    preferredSize: row.preferredSize,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

function toAdminQuotation(row: QuotationRow, now: Date): QuotationAdmin {
  return {
    ...toPublicQuotation(row, now),
    id: row.id,
    matchedProductId: row.matchedProductId,
    adminNotes: row.adminNotes,
    quotedByUserId: row.quotedByUserId,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function createQuotationsService(
  db: Db,
  catalogue: CatalogueService,
  options: QuotationsServiceOptions = {},
): QuotationsService {
  const generateCode = options.generateCode ?? generateQuotationCode;
  const now = options.now ?? (() => new Date());

  async function insertWithRetry(data: Omit<NewQuotation, "code">): Promise<QuotationRow> {
    let lastError: unknown;
    for (let attempt = 0; attempt < MAX_CODE_INSERT_ATTEMPTS; attempt += 1) {
      try {
        return await insertQuotation(db, {
          ...data,
          code: generateCode(),
        });
      } catch (error) {
        if (!isUniqueViolation(error)) {
          throw error;
        }
        lastError = error;
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new Error("Failed to generate a unique quotation code");
  }

  return {
    async createFromProduct(productId, preferredSize) {
      const product = await catalogue.getProduct(productId);
      if (!product) return null;

      const currentTime = now();
      const row = await insertWithRetry({
        status: "QUOTED",
        source: "CATALOGUE",
        matchedProductId: product.id,
        quotedModelName: product.name,
        quotedFactoryName: product.factoryName,
        quotedPriceCents: product.priceCents,
        preferredSize: preferredSize ?? null,
        expiresAt: new Date(currentTime.getTime() + QUOTE_TTL_MS),
      });

      return toPublicQuotation(row, currentTime);
    },

    async createFromScan(input) {
      const product = input.matchedProductId
        ? await catalogue.getProduct(input.matchedProductId)
        : null;

      const currentTime = now();
      const row = product
        ? await insertWithRetry({
            status: "QUOTED",
            source: "AI_SCAN",
            customerImageUrl: input.customerImageUrl,
            aiResult: input.aiResult,
            matchedProductId: product.id,
            quotedModelName: product.name,
            quotedFactoryName: product.factoryName,
            quotedPriceCents: product.priceCents,
            expiresAt: new Date(currentTime.getTime() + QUOTE_TTL_MS),
          })
        : await insertWithRetry({
            status: "SCANNED",
            source: "AI_SCAN",
            customerImageUrl: input.customerImageUrl,
            aiResult: input.aiResult,
            matchedProductId: null,
            quotedModelName: null,
            quotedFactoryName: null,
            quotedPriceCents: null,
            expiresAt: null,
          });

      return toPublicQuotation(row, currentTime);
    },

    async getByCode(code) {
      const row = await findQuotationByCode(db, code);
      if (!row) return null;
      return toPublicQuotation(row, now());
    },

    async requestManualQuote(code, input = {}) {
      const existing = await findQuotationByCode(db, code);
      if (!existing) return null;

      const currentTime = now();
      const preferredSize = input.preferredSize ?? null;
      const needsStatusChange = existing.status === "SCANNED";
      const needsPreferenceChange =
        preferredSize !== null && preferredSize !== existing.preferredSize;

      if (!needsStatusChange && !needsPreferenceChange) {
        return toPublicQuotation(existing, currentTime);
      }

      const updated = await updateQuotationById(db, existing.id, {
        ...(needsStatusChange ? { status: "PENDING_QUOTE" as const } : {}),
        ...(needsPreferenceChange ? { preferredSize } : {}),
        updatedAt: currentTime,
      });
      if (!updated) return null;
      return toPublicQuotation(updated, currentTime);
    },

    async getForAdminById(id) {
      const row = await findQuotationById(db, id);
      if (!row) return null;
      return toAdminQuotation(row, now());
    },

    async listForAdmin(filters) {
      const currentTime = now();
      const { rows, total } = await listQuotations(db, {
        status: filters.status,
        limit: filters.limit,
        offset: filters.offset,
      });
      return {
        items: rows.map((row) => toAdminQuotation(row, currentTime)),
        total,
      };
    },

    async updateManualQuote(id, input, actorUserId) {
      const existing = await findQuotationById(db, id);
      if (!existing) return null;

      const currentTime = now();
      const nextStatus: QuotationStatus =
        input.status ??
        (input.quotedPriceCents !== undefined && input.quotedPriceCents !== null
          ? "QUOTED"
          : existing.status);

      let nextExpiresAt = existing.expiresAt;
      if (nextStatus === "QUOTED") {
        nextExpiresAt = new Date(currentTime.getTime() + QUOTE_TTL_MS);
      } else if (nextStatus === "UNAVAILABLE") {
        nextExpiresAt = null;
      }

      const updated = await updateQuotationById(db, id, {
        status: nextStatus,
        quotedModelName:
          input.quotedModelName !== undefined
            ? input.quotedModelName
            : existing.quotedModelName,
        quotedFactoryName:
          input.quotedFactoryName !== undefined
            ? input.quotedFactoryName
            : existing.quotedFactoryName,
        quotedPriceCents:
          input.quotedPriceCents !== undefined
            ? input.quotedPriceCents
            : existing.quotedPriceCents,
        adminNotes:
          input.adminNotes !== undefined ? input.adminNotes : existing.adminNotes,
        quotedByUserId: actorUserId,
        expiresAt: nextExpiresAt,
        updatedAt: currentTime,
      });

      if (!updated) return null;
      return toAdminQuotation(updated, currentTime);
    },

    async linkMatchedProduct(id, product, actorUserId) {
      const existing = await findQuotationById(db, id);
      if (!existing) return null;

      const currentTime = now();
      const shouldQuote =
        existing.status === "PENDING_QUOTE" || existing.status === "SCANNED";
      const updated = await updateQuotationById(db, id, {
        matchedProductId: product.id,
        ...(shouldQuote
          ? {
              status: "QUOTED",
              quotedModelName: existing.quotedModelName ?? product.name,
              quotedFactoryName: existing.quotedFactoryName ?? product.factoryName,
              quotedPriceCents: existing.quotedPriceCents ?? product.priceCents,
              quotedByUserId: actorUserId,
              expiresAt: new Date(currentTime.getTime() + QUOTE_TTL_MS),
            }
          : {}),
        updatedAt: currentTime,
      });
      if (!updated) return null;
      return toAdminQuotation(updated, currentTime);
    },
  };
}
