import type { Product, ProductListQuery, ProductListResponse } from "@reelkix/shared";
import type { Db } from "../../shared/db/client.js";
import type { ProductRow } from "../../shared/db/schema.js";
import { findProductById, findProducts } from "./catalogue.repository.js";

export interface CatalogueService {
  listProducts(query: ProductListQuery): Promise<ProductListResponse>;
  getProduct(id: string): Promise<Product | null>;
}

function toPublicProduct(row: ProductRow): Product {
  return {
    id: row.id,
    slug: row.slug,
    sku: row.sku,
    name: row.name,
    brand: row.brand,
    category: row.category,
    conditionType: row.conditionType,
    factoryName: row.factoryName,
    colorway: row.colorway,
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
  };
}
