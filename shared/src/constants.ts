export const PRODUCT_CATEGORIES = [
  "shoes",
  "shirts",
  "pants",
  "sunglasses",
  "apparel_other",
] as const;

export const CONDITION_TYPES = ["replica", "authentic"] as const;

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
