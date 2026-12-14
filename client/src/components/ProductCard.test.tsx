import type { Product } from "@reelkix/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { ProductCard } from "./ProductCard";

const baseProduct: Product = {
  id: "00000000-0000-4000-8000-000000000001",
  slug: "kobe-5-black-mamba",
  sku: "KB5-001",
  name: "Kobe 5",
  brand: "Nike",
  category: "footwear",
  subcategory: "basketball_shoes",
  conditionType: "replica",
  factoryName: "H12",
  colorway: "Black Mamba",
  sizeRange: "US7 - US13",
  priceCents: 838800,
  currency: "PHP",
  aliases: [],
  imageUrls: ["http://localhost:3000/uploads/products/kobe.jpg"],
  isAvailable: true,
};

function renderCard(product: Product = baseProduct) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <ProductCard product={product} />
    </MemoryRouter>,
  );
}

describe("ProductCard", () => {
  it("renders the first product image when imageUrls is present", () => {
    const html = renderCard();
    expect(html).toContain('src="http://localhost:3000/uploads/products/kobe.jpg"');
    expect(html).toContain('alt="Kobe 5"');
  });

  it("keeps a placeholder when there are no images", () => {
    const html = renderCard({ ...baseProduct, imageUrls: [] });
    expect(html).not.toContain("<img");
    expect(html).toContain("bg-neutral-100");
  });

  it("displays the colorway name when present", () => {
    const html = renderCard();
    expect(html).toContain("Black Mamba");
  });

  it("omits colorway text when colorway is null", () => {
    const html = renderCard({ ...baseProduct, colorway: null });
    expect(html).not.toContain("Black Mamba");
  });

  it("displays UA for replica conditionType and Authentic for authentic", () => {
    expect(renderCard()).toContain("UA");
    expect(renderCard()).not.toContain("Replica");
    expect(renderCard({ ...baseProduct, conditionType: "authentic" })).toContain("Authentic");
  });

  it("displays formatted category and subcategory when present", () => {
    const html = renderCard();
    expect(html).toContain("Footwear");
    expect(html).toContain("Basketball Shoes");

    const withoutSub = renderCard({ ...baseProduct, subcategory: null });
    expect(withoutSub).toContain("Footwear");
    expect(withoutSub).not.toContain("Basketball Shoes");
  });
});
