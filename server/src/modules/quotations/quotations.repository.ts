import { eq } from "drizzle-orm";
import type { Db } from "../../shared/db/client.js";
import { quotations } from "../../shared/db/schema.js";

export type QuotationRow = typeof quotations.$inferSelect;
export type NewQuotation = typeof quotations.$inferInsert;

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
