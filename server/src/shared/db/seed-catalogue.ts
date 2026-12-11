import { products } from "./schema.js";
import type { Db } from "./client.js";
import { seedProducts } from "./seed-data.js";

export async function seedCatalogue(db: Db): Promise<number> {
  for (const product of seedProducts) {
    await db
      .insert(products)
      .values(product)
      .onConflictDoUpdate({ target: products.slug, set: product });
  }
  return seedProducts.length;
}
