import { count, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../../test/db.js";
import { products } from "./schema.js";
import { seedCatalogue } from "./seed-catalogue.js";

describe("seedCatalogue", () => {
  let ctx: TestDb;

  beforeAll(async () => {
    ctx = await createTestDb();
  });

  afterAll(async () => {
    await ctx.close();
  });

  it("inserts the generic catalogue and is idempotent on re-run", async () => {
    await seedCatalogue(ctx.db);
    await seedCatalogue(ctx.db);

    const [row] = await ctx.db.select({ value: count() }).from(products);
    expect(row?.value).toBe(8);
  });

  it("includes a replica shoe with a factory and an authentic basketball shoe", async () => {
    await seedCatalogue(ctx.db);

    const replica = await ctx.db
      .select()
      .from(products)
      .where(eq(products.slug, "stride-court-high-white-replica"));
    const authentic = await ctx.db
      .select()
      .from(products)
      .where(eq(products.slug, "vantor-hoop-pro-red-authentic"));

    expect(replica[0]?.conditionType).toBe("replica");
    expect(replica[0]?.factoryName).toBe("Factory A");
    expect(authentic[0]?.conditionType).toBe("authentic");
    expect(authentic[0]?.factoryName).toBeNull();
  });
});
