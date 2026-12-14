import {
  CATEGORY_LABELS,
  SUBCATEGORY_LABELS,
  type Product,
  type ProductCategory,
  type ProductSubcategory,
} from "@reelkix/shared";

export function formatPrice(priceCents: number, currency: string): string {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(priceCents / 100);
}

export function formatConditionType(conditionType: Product["conditionType"]): string {
  return conditionType === "replica" ? "UA" : "Authentic";
}

export function formatCategory(category: ProductCategory): string {
  return CATEGORY_LABELS[category];
}

export function formatSubcategory(subcategory: ProductSubcategory): string {
  return SUBCATEGORY_LABELS[subcategory];
}
