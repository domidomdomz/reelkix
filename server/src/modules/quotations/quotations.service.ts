import {
  visionResultSchema,
  type QuotationPublic,
  type QuotationStatus,
  type VisionResult,
} from "@reelkix/shared";
import type { Db } from "../../shared/db/client.js";
import type { CatalogueService } from "../catalogue/catalogue.service.js";
import { generateQuotationCode } from "./code-generator.js";
import {
  findQuotationByCode,
  insertQuotation,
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

export interface QuotationsService {
  createFromProduct(productId: string): Promise<QuotationPublic | null>;
  createFromScan(input: CreateFromScanInput): Promise<QuotationPublic>;
  getByCode(code: string): Promise<QuotationPublic | null>;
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

function toPublicQuotation(row: QuotationRow, now: Date): QuotationPublic {
  return {
    code: row.code,
    status: resolveStatus(row, now),
    source: row.source,
    customerImageUrl: row.customerImageUrl,
    aiResult: row.aiResult === null ? null : visionResultSchema.parse(row.aiResult),
    quotedModelName: row.quotedModelName,
    quotedFactoryName: row.quotedFactoryName,
    quotedPriceCents: row.quotedPriceCents,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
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
    async createFromProduct(productId) {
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
            status: "PENDING_QUOTE",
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
  };
}
