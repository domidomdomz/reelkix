import {
  PRODUCT_CATEGORIES,
  PRODUCT_SUBCATEGORIES_BY_CATEGORY,
  type ProductCategory,
  type ProductSubcategory,
} from "@reelkix/shared";
import { useSearchParams } from "react-router-dom";
import { formatCategory, formatSubcategory } from "../lib/format";

export function CategoryTabs() {
  const [searchParams, setSearchParams] = useSearchParams();

  const rawCategory = searchParams.get("category");
  const activeCategory: ProductCategory | null =
    PRODUCT_CATEGORIES.find((c) => c === rawCategory) ?? null;

  const subcategories: readonly ProductSubcategory[] = activeCategory
    ? PRODUCT_SUBCATEGORIES_BY_CATEGORY[activeCategory]
    : [];

  const rawSubcategory = searchParams.get("subcategory");
  const activeSubcategory: ProductSubcategory | null =
    subcategories.find((s) => s === rawSubcategory) ?? null;

  function selectCategory(category: ProductCategory | null) {
    const next = new URLSearchParams(searchParams);
    if (category) {
      next.set("category", category);
    } else {
      next.delete("category");
    }
    next.delete("subcategory");
    next.set("page", "1");
    setSearchParams(next);
  }

  function selectSubcategory(subcategory: ProductSubcategory | null) {
    const next = new URLSearchParams(searchParams);
    if (subcategory) {
      next.set("subcategory", subcategory);
    } else {
      next.delete("subcategory");
    }
    next.set("page", "1");
    setSearchParams(next);
  }

  return (
    <div className="space-y-2">
      <nav
        aria-label="Product categories"
        className="flex gap-2 overflow-x-auto border-b border-neutral-200 pb-2"
      >
        <button
          type="button"
          aria-pressed={activeCategory === null}
          onClick={() => selectCategory(null)}
          className={`shrink-0 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
            activeCategory === null
              ? "bg-neutral-900 text-white"
              : "bg-white text-neutral-700 hover:bg-neutral-100"
          }`}
        >
          All
        </button>
        {PRODUCT_CATEGORIES.map((category) => {
          const isActive = activeCategory === category;
          return (
            <button
              key={category}
              type="button"
              aria-pressed={isActive}
              onClick={() => selectCategory(category)}
              className={`shrink-0 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-neutral-900 text-white"
                  : "bg-white text-neutral-700 hover:bg-neutral-100"
              }`}
            >
              {formatCategory(category)}
            </button>
          );
        })}
      </nav>

      {activeCategory !== null && (
        <nav
          aria-label={`${formatCategory(activeCategory)} subcategories`}
          className="flex gap-2 overflow-x-auto pb-1"
        >
          <button
            type="button"
            aria-pressed={activeSubcategory === null}
            onClick={() => selectSubcategory(null)}
            className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              activeSubcategory === null
                ? "border-neutral-900 bg-neutral-900 text-white"
                : "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100"
            }`}
          >
            All {formatCategory(activeCategory)}
          </button>
          {subcategories.map((subcategory) => {
            const isActive = activeSubcategory === subcategory;
            return (
              <button
                key={subcategory}
                type="button"
                aria-pressed={isActive}
                onClick={() => selectSubcategory(subcategory)}
                className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  isActive
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100"
                }`}
              >
                {formatSubcategory(subcategory)}
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
