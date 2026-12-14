export const PRODUCT_CATEGORIES = [
  "footwear",
  "tops",
  "bottoms",
  "other_apparels",
] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const PRODUCT_SUBCATEGORIES_BY_CATEGORY = {
  footwear: [
    "basketball_shoes",
    "casual_shoes",
    "running_shoes",
    "clogs_and_sandals",
    "womens",
  ],
  tops: ["t_shirts", "sleeveless", "long_sleeves", "collared", "sports_gears"],
  bottoms: ["shorts", "pants", "three_fourths", "sports_gears"],
  other_apparels: [
    "eyewear",
    "headwear",
    "accessories",
    "bags",
    "wallets",
    "others",
  ],
} as const satisfies Record<ProductCategory, readonly string[]>;

export const PRODUCT_SUBCATEGORIES = [
  "basketball_shoes",
  "casual_shoes",
  "running_shoes",
  "clogs_and_sandals",
  "womens",
  "t_shirts",
  "sleeveless",
  "long_sleeves",
  "collared",
  "sports_gears",
  "shorts",
  "pants",
  "three_fourths",
  "eyewear",
  "headwear",
  "accessories",
  "bags",
  "wallets",
  "others",
] as const;
export type ProductSubcategory = (typeof PRODUCT_SUBCATEGORIES)[number];

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  footwear: "Footwear",
  tops: "Tops",
  bottoms: "Bottoms",
  other_apparels: "Other Apparels",
};

export const SUBCATEGORY_LABELS: Record<ProductSubcategory, string> = {
  basketball_shoes: "Basketball Shoes",
  casual_shoes: "Casual Shoes",
  running_shoes: "Running Shoes",
  clogs_and_sandals: "Clogs and Sandals",
  womens: "Womens",
  t_shirts: "T-Shirts",
  sleeveless: "Sleeveless",
  long_sleeves: "Long-sleeves",
  collared: "Collared",
  sports_gears: "Sports Gears",
  shorts: "Shorts",
  pants: "Pants",
  three_fourths: "Three-fourths",
  eyewear: "Eyewear",
  headwear: "Headwear",
  accessories: "Accessories",
  bags: "Bags",
  wallets: "Wallets",
  others: "Others",
};

export function isValidSubcategoryForCategory(
  category: ProductCategory,
  subcategory: ProductSubcategory,
): boolean {
  const allowed: readonly string[] = PRODUCT_SUBCATEGORIES_BY_CATEGORY[category];
  return allowed.includes(subcategory);
}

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
