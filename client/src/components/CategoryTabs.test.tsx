import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { CategoryTabs } from "./CategoryTabs";

function renderTabs(initialUrl = "/") {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[initialUrl]}>
      <CategoryTabs />
    </MemoryRouter>,
  );
}

describe("CategoryTabs", () => {
  it("renders all top-level category tabs and hides subcategory row when All is active", () => {
    const html = renderTabs("/");
    expect(html).toContain("All");
    expect(html).toContain("Footwear");
    expect(html).toContain("Tops");
    expect(html).toContain("Bottoms");
    expect(html).toContain("Other Apparels");
    expect(html).not.toContain("Basketball Shoes");
  });

  it("renders subcategory subtabs when a category is active in the URL", () => {
    const html = renderTabs("/?category=footwear");
    expect(html).toContain("All Footwear");
    expect(html).toContain("Basketball Shoes");
    expect(html).toContain("Running Shoes");
    expect(html).toContain("Clogs and Sandals");
    expect(html).not.toContain("T-Shirts");
  });

  it("marks the active subcategory pill as pressed", () => {
    const html = renderTabs("/?category=other_apparels&subcategory=eyewear");
    expect(html).toContain("All Other Apparels");
    expect(html).toContain("Eyewear");
    expect(html).toContain('aria-pressed="true"');
  });
});
