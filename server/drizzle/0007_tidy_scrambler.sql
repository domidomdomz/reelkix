ALTER TABLE "products" ADD COLUMN "subcategory" text;--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "category" SET DATA TYPE text;--> statement-breakpoint
UPDATE "products"
SET
  "subcategory" = CASE
    WHEN "category" = 'sunglasses' AND "subcategory" IS NULL THEN 'eyewear'
    ELSE "subcategory"
  END,
  "category" = CASE "category"
    WHEN 'shoes' THEN 'footwear'
    WHEN 'shirts' THEN 'tops'
    WHEN 'pants' THEN 'bottoms'
    WHEN 'apparel_other' THEN 'other_apparels'
    WHEN 'sunglasses' THEN 'other_apparels'
    ELSE "category"
  END;--> statement-breakpoint
DROP TYPE "public"."product_category";--> statement-breakpoint
CREATE TYPE "public"."product_category" AS ENUM('footwear', 'tops', 'bottoms', 'other_apparels');--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "category" SET DATA TYPE "public"."product_category" USING "category"::"public"."product_category";
