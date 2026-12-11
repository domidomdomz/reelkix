import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../../test/db.js";

describe("database schema", () => {
  let ctx: TestDb;

  beforeAll(async () => {
    ctx = await createTestDb();
  });

  afterAll(async () => {
    await ctx.close();
  });

  it("creates users, products, and quotations tables", async () => {
    const rows = await ctx.db.execute<{ table_name: string }>(sql`
      select table_name from information_schema.tables where table_schema = 'public'
    `);
    const tables = rows.map((row) => row.table_name);
    expect(tables).toEqual(expect.arrayContaining(["users", "products", "quotations"]));
  });

  it("stores price as integer cents and has a text slug column", async () => {
    const rows = await ctx.db.execute<{ column_name: string; data_type: string }>(sql`
      select column_name, data_type from information_schema.columns
      where table_name = 'products' and column_name in ('price_cents', 'slug')
    `);
    const byName = Object.fromEntries(rows.map((row) => [row.column_name, row.data_type]));
    expect(byName.price_cents).toBe("integer");
    expect(byName.slug).toBe("text");
  });
});
