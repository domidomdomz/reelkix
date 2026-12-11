import type { QuotationStatus } from "@reelkix/shared";
import { count, desc, eq } from "drizzle-orm";
import type { Db } from "../../shared/db/client.js";
import { quotations } from "../../shared/db/schema.js";

export type QuotationRow = typeof quotations.$inferSelect;
export type NewQuotation = typeof quotations.$inferInsert;

export interface ListQuotationsFilter {
  status?: QuotationStatus;
  limit: number;
  offset: number;
}

export async function insertQuotation(db: Db, data: NewQuotation): Promise<QuotationRow> {
  const [row] = await db.insert(quotations).values(data).returning();
  if (!row) {
    throw new Error("Failed to insert quotation");
  }
  return row;
}

export async function findQuotationByCode(db: Db, code: string): Promise<QuotationRow | null> {
  const [row] = await db.select().from(quotations).where(eq(quotations.code, code)).limit(1);
  return row ?? null;
}

export async function findQuotationById(db: Db, id: string): Promise<QuotationRow | null> {
  const [row] = await db.select().from(quotations).where(eq(quotations.id, id)).limit(1);
  return row ?? null;
}

export async function listQuotations(
  db: Db,
  filter: ListQuotationsFilter,
): Promise<{ rows: QuotationRow[]; total: number }> {
  const whereClause = filter.status ? eq(quotations.status, filter.status) : undefined;

  const [rows, totalResult] = await Promise.all([
    db
      .select()
      .from(quotations)
      .where(whereClause)
      .orderBy(desc(quotations.createdAt))
      .limit(filter.limit)
      .offset(filter.offset),
    db.select({ total: count() }).from(quotations).where(whereClause),
  ]);

  return {
    rows,
    total: Number(totalResult[0]?.total ?? 0),
  };
}

export async function updateQuotationById(
  db: Db,
  id: string,
  data: Partial<NewQuotation>,
): Promise<QuotationRow | null> {
  const [row] = await db
    .update(quotations)
    .set(data)
    .where(eq(quotations.id, id))
    .returning();
  return row ?? null;
}
