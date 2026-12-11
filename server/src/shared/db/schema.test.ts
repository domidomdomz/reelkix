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

  it("stores price as integer cents and has text slug and sku columns", async () => {
    const rows = await ctx.db.execute<{ column_name: string; data_type: string }>(sql`
      select column_name, data_type from information_schema.columns
      where table_name = 'products' and column_name in ('price_cents', 'slug', 'sku')
    `);
    const byName = Object.fromEntries(rows.map((row) => [row.column_name, row.data_type]));
    expect(byName.price_cents).toBe("integer");
    expect(byName.slug).toBe("text");
    expect(byName.sku).toBe("text");
  });

  it("enforces uniqueness on products.sku", async () => {
    const rows = await ctx.db.execute<{ constraint_name: string }>(sql`
      select tc.constraint_name
      from information_schema.table_constraints tc
      join information_schema.key_column_usage kcu
        on tc.constraint_name = kcu.constraint_name
       and tc.table_schema = kcu.table_schema
      where tc.table_name = 'products'
        and tc.constraint_type = 'UNIQUE'
        and kcu.column_name = 'sku'
    `);
    expect(rows.length).toBe(1);
  });
});
