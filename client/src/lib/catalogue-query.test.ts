import { describe, expect, it } from "vitest";
import { catalogueQueryFromParams } from "./catalogue-query";

describe("catalogueQueryFromParams", () => {
  it("parses valid filters from the URL", () => {
    const query = catalogueQueryFromParams(
      new URLSearchParams("category=footwear&subcategory=basketball_shoes&page=2"),
    );
    expect(query).toEqual({
      category: "footwear",
      subcategory: "basketball_shoes",
      page: 2,
      limit: 24,
    });
  });

  it("falls back to defaults when a parameter is invalid", () => {
    const query = catalogueQueryFromParams(new URLSearchParams("category=hats"));
    expect(query).toEqual({ page: 1, limit: 24 });
  });
});
