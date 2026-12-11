export const PRODUCT_CATEGORIES = [
  "shoes",
  "shirts",
  "pants",
  "sunglasses",
  "apparel_other",
] as const;

export const CONDITION_TYPES = ["replica", "authentic"] as const;

export const PRODUCT_SORT_OPTIONS = [
  "date_desc",
  "date_asc",
  "price_asc",
  "price_desc",
  "name_asc",
  "name_desc",
  "brand_asc",
  "brand_desc",
] as const;
export type ProductSortOption = (typeof PRODUCT_SORT_OPTIONS)[number];

export const USER_ROLES = ["admin", "super_admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const QUOTATION_STATUSES = [
  "SCANNED",
  "PENDING_QUOTE",
  "QUOTED",
  "UNAVAILABLE",
  "EXPIRED",
] as const;

export const QUOTATION_SOURCES = ["AI_SCAN", "CATALOGUE"] as const;

export const DEFAULT_CURRENCY = "PHP";
