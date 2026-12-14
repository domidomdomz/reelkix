import {
  CONDITION_TYPES,
  PRODUCT_CATEGORIES,
  QUOTATION_SOURCES,
  QUOTATION_STATUSES,
  USER_ROLES,
  DEFAULT_CURRENCY,
} from "@reelkix/shared";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const productCategoryEnum = pgEnum("product_category", PRODUCT_CATEGORIES);
export const conditionTypeEnum = pgEnum("condition_type", CONDITION_TYPES);
export const userRoleEnum = pgEnum("user_role", USER_ROLES);
export const quotationStatusEnum = pgEnum("quotation_status", QUOTATION_STATUSES);
export const quotationSourceEnum = pgEnum("quotation_source", QUOTATION_SOURCES);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: userRoleEnum("role").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  ...timestamps,
});

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    sku: text("sku").unique(),
    name: text("name").notNull(),
    brand: text("brand").notNull(),
    category: productCategoryEnum("category").notNull(),
    subcategory: text("subcategory"),
    conditionType: conditionTypeEnum("condition_type").notNull(),
    factoryName: text("factory_name"),
    colorway: text("colorway"),
    sizeRange: text("size_range"),
    priceCents: integer("price_cents").notNull(),
    currency: text("currency").notNull().default(DEFAULT_CURRENCY),
    aliases: text("aliases")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    imageUrls: text("image_urls")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    isAvailable: boolean("is_available").notNull().default(true),
    ...timestamps,
  },
  (table) => [check("products_price_cents_nonnegative", sql`${table.priceCents} >= 0`)],
);

export const quotations = pgTable("quotations", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  status: quotationStatusEnum("status").notNull(),
  source: quotationSourceEnum("source").notNull(),
  customerImageUrl: text("customer_image_url"),
  aiResult: jsonb("ai_result"),
  matchedProductId: uuid("matched_product_id").references(() => products.id),
  quotedModelName: text("quoted_model_name"),
  quotedFactoryName: text("quoted_factory_name"),
  quotedPriceCents: integer("quoted_price_cents"),
  preferredSize: text("preferred_size"),
  adminNotes: text("admin_notes"),
  quotedByUserId: uuid("quoted_by_user_id").references(() => users.id),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  ...timestamps,
});

export type NewProduct = typeof products.$inferInsert;
export type ProductRow = typeof products.$inferSelect;
