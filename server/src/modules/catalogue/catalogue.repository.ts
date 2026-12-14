import { and, asc, count, desc, eq, gte, ilike, lte, or, sql, type SQL } from "drizzle-orm";
import type { ProductListQuery, ProductSortOption } from "@reelkix/shared";
import type { Db } from "../../shared/db/client.js";
import { products, type ProductRow } from "../../shared/db/schema.js";

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export function buildProductFilters(query: ProductListQuery): SQL[] {
  const filters: SQL[] = [eq(products.isAvailable, true)];

  if (query.q) {
    const pattern = `%${escapeLike(query.q)}%`;
    const searchCondition = or(
      ilike(products.name, pattern),
      ilike(products.brand, pattern),
      ilike(products.sku, pattern),
      ilike(products.colorway, pattern),
      sql`array_to_string(${products.aliases}, ' ') ilike ${pattern}`,
    );
    if (searchCondition) filters.push(searchCondition);
  }
  if (query.category) filters.push(eq(products.category, query.category));
  if (query.subcategory) filters.push(eq(products.subcategory, query.subcategory));
  if (query.conditionType) filters.push(eq(products.conditionType, query.conditionType));
  if (query.brand) filters.push(sql`lower(${products.brand}) = lower(${query.brand})`);
  if (query.minPriceCents !== undefined) filters.push(gte(products.priceCents, query.minPriceCents));
  if (query.maxPriceCents !== undefined) filters.push(lte(products.priceCents, query.maxPriceCents));

  return filters;
}

export function buildProductOrderBy(sort?: ProductSortOption): SQL[] {
  switch (sort) {
    case "date_desc":
      return [desc(products.createdAt), asc(products.id)];
    case "date_asc":
      return [asc(products.createdAt), asc(products.id)];
    case "price_asc":
      return [asc(products.priceCents), asc(products.id)];
    case "price_desc":
      return [desc(products.priceCents), asc(products.id)];
    case "name_asc":
      return [asc(products.name), asc(products.id)];
    case "name_desc":
      return [desc(products.name), asc(products.id)];
    case "brand_desc":
      return [desc(products.brand), asc(products.name), asc(products.id)];
    case "brand_asc":
    default:
      return [asc(products.brand), asc(products.name), asc(products.id)];
  }
}

export async function findProducts(
  db: Db,
  query: ProductListQuery,
): Promise<{ items: ProductRow[]; total: number }> {
  const where = and(...buildProductFilters(query));
  const offset = (query.page - 1) * query.limit;

  const [items, totals] = await Promise.all([
    db
      .select()
      .from(products)
      .where(where)
      .orderBy(...buildProductOrderBy(query.sort))
      .limit(query.limit)
      .offset(offset),
    db.select({ total: count() }).from(products).where(where),
  ]);

  return { items, total: totals[0]?.total ?? 0 };
}

export async function findProductById(db: Db, id: string): Promise<ProductRow | null> {
  const [row] = await db
    .select()
    .from(products)
    .where(and(eq(products.id, id), eq(products.isAvailable, true)))
    .limit(1);
  return row ?? null;
}

export async function findProductByNormalizedAlias(
  db: Db,
  normalizedAlias: string,
): Promise<ProductRow | null> {
  const [row] = await db
    .select()
    .from(products)
    .where(
      and(
        eq(products.isAvailable, true),
        or(
          sql`lower(regexp_replace(trim(${products.name}), '\\s+', ' ', 'g')) = ${normalizedAlias}`,
          sql`lower(regexp_replace(trim(concat_ws(' ', ${products.brand}, ${products.name})), '\\s+', ' ', 'g')) = ${normalizedAlias}`,
          sql`lower(regexp_replace(trim(concat_ws(' ', ${products.name}, ${products.colorway})), '\\s+', ' ', 'g')) = ${normalizedAlias}`,
          sql`lower(regexp_replace(trim(concat_ws(' ', ${products.brand}, ${products.name}, ${products.colorway})), '\\s+', ' ', 'g')) = ${normalizedAlias}`,
          sql`exists (
            select 1
            from unnest(${products.aliases}) as alias
            where lower(regexp_replace(trim(alias), '\\s+', ' ', 'g')) = ${normalizedAlias}
          )`,
        ),
      ),
    )
    .orderBy(
      sql`case when exists (
        select 1
        from unnest(${products.aliases}) as alias
        where lower(regexp_replace(trim(alias), '\\s+', ' ', 'g')) = ${normalizedAlias}
      ) then 0 else 1 end`,
      asc(products.id),
    )
    .limit(1);
  return row ?? null;
}

export async function findMostSimilarProduct(
  db: Db,
  queryText: string,
  minScore: number,
): Promise<{ row: ProductRow; score: number } | null> {
  const scoreExpr = sql<number>`greatest(
    similarity(trim(concat_ws(' ', ${products.name}, ${products.colorway})), ${queryText}),
    similarity(trim(concat_ws(' ', ${products.brand}, ${products.name}, ${products.colorway})), ${queryText})
  )`;

  const [match] = await db
    .select({
      product: products,
      score: scoreExpr,
    })
    .from(products)
    .where(and(eq(products.isAvailable, true), sql`${scoreExpr} >= ${minScore}`))
    .orderBy(sql`${scoreExpr} desc`, asc(products.id))
    .limit(1);

  if (!match) return null;
  return { row: match.product, score: Number(match.score) };
}
