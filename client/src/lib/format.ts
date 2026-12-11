import type { Product } from "@reelkix/shared";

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
