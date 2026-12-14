import {
  isValidSubcategoryForCategory,
  slugifyProductName,
  type AdminProductListQuery,
  type CreateProductInput,
  type Product,
  type ProductListResponse,
  type UpdateProductInput,
} from "@reelkix/shared";
import { and, asc, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import type { Db } from "../../shared/db/client.js";
import { products, type ProductRow } from "../../shared/db/schema.js";
import type {
  StorageAdapter,
  SupportedImageMimeType,
} from "../../shared/storage/storage.interface.js";

export class AdminProductConflictError extends Error {
  readonly statusCode = 409;

  constructor(message: string) {
    super(message);
    this.name = "AdminProductConflictError";
  }
}

export class AdminProductValidationError extends Error {
  readonly statusCode = 400;

  constructor(message: string) {
    super(message);
    this.name = "AdminProductValidationError";
  }
}

export interface UploadProductImageInput {
  buffer: Buffer;
  mimeType: SupportedImageMimeType;
}

export interface AdminProductsService {
  listProducts(query: AdminProductListQuery): Promise<ProductListResponse>;
  getProduct(id: string): Promise<Product | null>;
  createProduct(input: CreateProductInput): Promise<Product>;
  updateProduct(id: string, input: UpdateProductInput): Promise<Product | null>;
  archiveProduct(id: string): Promise<Product | null>;
  uploadProductImage(
    id: string,
    input: UploadProductImageInput,
  ): Promise<{ product: Product; imageUrl: string } | null>;
}

function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    slug: row.slug,
    sku: row.sku,
    name: row.name,
    brand: row.brand,
    category: row.category,
    subcategory: (row.subcategory as Product["subcategory"]) ?? null,
    conditionType: row.conditionType,
    factoryName: row.factoryName,
    colorway: row.colorway,
    sizeRange: row.sizeRange,
    priceCents: row.priceCents,
    currency: row.currency,
    aliases: row.aliases,
    imageUrls: row.imageUrls,
    isAvailable: row.isAvailable,
  };
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

function buildAdminProductFilters(query: AdminProductListQuery): SQL[] {
  const filters: SQL[] = [];

  if (query.isAvailable !== undefined) {
    filters.push(eq(products.isAvailable, query.isAvailable));
  }
  if (query.q) {
    const pattern = `%${escapeLike(query.q)}%`;
    const searchCondition = or(
      ilike(products.name, pattern),
      ilike(products.brand, pattern),
      ilike(products.sku, pattern),
      ilike(products.slug, pattern),
      ilike(products.colorway, pattern),
      sql`array_to_string(${products.aliases}, ' ') ilike ${pattern}`,
    );
    if (searchCondition) filters.push(searchCondition);
  }
  if (query.category) filters.push(eq(products.category, query.category));
  if (query.subcategory) filters.push(eq(products.subcategory, query.subcategory));
  if (query.conditionType) filters.push(eq(products.conditionType, query.conditionType));
  if (query.brand) filters.push(sql`lower(${products.brand}) = lower(${query.brand})`);

  return filters;
}

interface PgErrorLike {
  code?: unknown;
  constraint_name?: unknown;
  constraint?: unknown;
  cause?: unknown;
}

function extractPgError(error: unknown): { code?: string; constraint?: string } {
  if (typeof error !== "object" || error === null) {
    return {};
  }
  const err = error as PgErrorLike;
  if (typeof err.code === "string") {
    const constraint =
      typeof err.constraint_name === "string"
        ? err.constraint_name
        : typeof err.constraint === "string"
          ? err.constraint
          : undefined;
    return { code: err.code, constraint };
  }
  if (err.cause) {
    return extractPgError(err.cause);
  }
  return {};
}

function mapUniqueViolation(error: unknown): never {
  const { code, constraint } = extractPgError(error);
  if (code === "23505") {
    if (constraint?.includes("sku")) {
      throw new AdminProductConflictError("A product with this SKU already exists");
    }
    if (constraint?.includes("slug")) {
      throw new AdminProductConflictError("A product with this slug already exists");
    }
    throw new AdminProductConflictError("Product with duplicate unique field already exists");
  }
  throw error;
}

export function createAdminProductsService(
  db: Db,
  storage: StorageAdapter,
): AdminProductsService {
  return {
    async listProducts(query) {
      const filters = buildAdminProductFilters(query);
      const where = filters.length > 0 ? and(...filters) : undefined;
      const offset = (query.page - 1) * query.limit;

      const [items, totals] = await Promise.all([
        db
          .select()
          .from(products)
          .where(where)
          .orderBy(desc(products.updatedAt), asc(products.name), asc(products.id))
          .limit(query.limit)
          .offset(offset),
        db.select({ total: count() }).from(products).where(where),
      ]);

      return {
        items: items.map(toProduct),
        page: query.page,
        limit: query.limit,
        total: totals[0]?.total ?? 0,
      };
    },

    async getProduct(id) {
      const [row] = await db.select().from(products).where(eq(products.id, id)).limit(1);
      return row ? toProduct(row) : null;
    },

    async createProduct(input) {
      const slug = input.slug ?? slugifyProductName(input.name);
      try {
        const [created] = await db
          .insert(products)
          .values({
            slug,
            sku: input.sku ?? null,
            name: input.name,
            brand: input.brand,
            category: input.category,
            subcategory: input.subcategory ?? null,
            conditionType: input.conditionType,
            factoryName: input.factoryName ?? null,
            colorway: input.colorway ?? null,
            sizeRange: input.sizeRange ?? null,
            priceCents: input.priceCents,
            currency: input.currency,
            aliases: input.aliases,
            imageUrls: input.imageUrls,
            isAvailable: input.isAvailable,
          })
          .returning();

        if (!created) {
          throw new Error("Failed to create product");
        }
        return toProduct(created);
      } catch (error) {
        mapUniqueViolation(error);
      }
    },

    async updateProduct(id, input) {
      const updates: Partial<typeof products.$inferInsert> = {
        updatedAt: new Date(),
      };

      if (input.category !== undefined || input.subcategory !== undefined) {
        const [existing] = await db
          .select()
          .from(products)
          .where(eq(products.id, id))
          .limit(1);
        if (!existing) {
          return null;
        }

        const nextCategory = input.category ?? existing.category;
        if (input.subcategory !== undefined) {
          if (
            input.subcategory !== null &&
            !isValidSubcategoryForCategory(nextCategory, input.subcategory)
          ) {
            throw new AdminProductValidationError(
              `Subcategory "${input.subcategory}" is not valid for category "${nextCategory}"`,
            );
          }
          updates.subcategory = input.subcategory;
        } else if (input.category !== undefined && existing.subcategory !== null) {
          const existingSubcategory = existing.subcategory as Product["subcategory"];
          if (
            existingSubcategory !== null &&
            !isValidSubcategoryForCategory(nextCategory, existingSubcategory)
          ) {
            updates.subcategory = null;
          }
        }
      }

      if (input.slug !== undefined) updates.slug = input.slug;
      if (input.sku !== undefined) updates.sku = input.sku;
      if (input.name !== undefined) updates.name = input.name;
      if (input.brand !== undefined) updates.brand = input.brand;
      if (input.category !== undefined) updates.category = input.category;
      if (input.conditionType !== undefined) updates.conditionType = input.conditionType;
      if (input.factoryName !== undefined) updates.factoryName = input.factoryName;
      if (input.colorway !== undefined) updates.colorway = input.colorway;
      if (input.sizeRange !== undefined) updates.sizeRange = input.sizeRange;
      if (input.priceCents !== undefined) updates.priceCents = input.priceCents;
      if (input.currency !== undefined) updates.currency = input.currency;
      if (input.aliases !== undefined) updates.aliases = input.aliases;
      if (input.imageUrls !== undefined) updates.imageUrls = input.imageUrls;
      if (input.isAvailable !== undefined) updates.isAvailable = input.isAvailable;

      try {
        const [updated] = await db
          .update(products)
          .set(updates)
          .where(eq(products.id, id))
          .returning();

        return updated ? toProduct(updated) : null;
      } catch (error) {
        mapUniqueViolation(error);
      }
    },

    async archiveProduct(id) {
      const [archived] = await db
        .update(products)
        .set({ isAvailable: false, updatedAt: new Date() })
        .where(eq(products.id, id))
        .returning();

      return archived ? toProduct(archived) : null;
    },

    async uploadProductImage(id, input) {
      const [existing] = await db.select().from(products).where(eq(products.id, id)).limit(1);
      if (!existing) {
        return null;
      }

      const uploaded = await storage.uploadImage({
        buffer: input.buffer,
        mimeType: input.mimeType,
        prefix: "products",
      });

      const [updated] = await db
        .update(products)
        .set({
          imageUrls: [...existing.imageUrls, uploaded.url],
          updatedAt: new Date(),
        })
        .where(eq(products.id, id))
        .returning();

      if (!updated) {
        return null;
      }

      return {
        product: toProduct(updated),
        imageUrl: uploaded.url,
      };
    },
  };
}
