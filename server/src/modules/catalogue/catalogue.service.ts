import type { Product, ProductListQuery, ProductListResponse } from "@reelkix/shared";
import type { Db } from "../../shared/db/client.js";
import type { ProductRow } from "../../shared/db/schema.js";
import {
  findMostSimilarProduct,
  findProductById,
  findProductByNormalizedAlias,
  findProducts,
} from "./catalogue.repository.js";

export interface CatalogueService {
  listProducts(query: ProductListQuery): Promise<ProductListResponse>;
  getProduct(id: string): Promise<Product | null>;
  findByNormalizedAlias(normalizedAlias: string): Promise<Product | null>;
  findMostSimilar(
    queryText: string,
    minScore: number,
  ): Promise<{ product: Product; score: number } | null>;
}

function toPublicProduct(row: ProductRow): Product {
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

export function createCatalogueService(db: Db): CatalogueService {
  return {
    async listProducts(query) {
      const { items, total } = await findProducts(db, query);
      return {
        items: items.map(toPublicProduct),
        page: query.page,
        limit: query.limit,
        total,
      };
    },
    async getProduct(id) {
      const row = await findProductById(db, id);
      return row ? toPublicProduct(row) : null;
    },
    async findByNormalizedAlias(normalizedAlias) {
      const row = await findProductByNormalizedAlias(db, normalizedAlias);
      return row ? toPublicProduct(row) : null;
    },
    async findMostSimilar(queryText, minScore) {
      const match = await findMostSimilarProduct(db, queryText, minScore);
      return match ? { product: toPublicProduct(match.row), score: match.score } : null;
    },
  };
}
