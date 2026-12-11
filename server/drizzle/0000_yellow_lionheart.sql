CREATE TYPE "public"."condition_type" AS ENUM('replica', 'authentic');--> statement-breakpoint
CREATE TYPE "public"."product_category" AS ENUM('shoes', 'shirts', 'pants', 'sunglasses', 'apparel_other');--> statement-breakpoint
CREATE TYPE "public"."quotation_source" AS ENUM('AI_SCAN', 'CATALOGUE');--> statement-breakpoint
CREATE TYPE "public"."quotation_status" AS ENUM('PENDING_QUOTE', 'QUOTED', 'UNAVAILABLE', 'EXPIRED');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('admin', 'super_admin');--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"brand" text NOT NULL,
	"category" "product_category" NOT NULL,
	"condition_type" "condition_type" NOT NULL,
	"factory_name" text,
	"colorway" text,
	"price_cents" integer NOT NULL,
	"currency" text DEFAULT 'PHP' NOT NULL,
	"aliases" text[] DEFAULT '{}'::text[] NOT NULL,
	"image_urls" text[] DEFAULT '{}'::text[] NOT NULL,
	"is_available" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "products_slug_unique" UNIQUE("slug"),
	CONSTRAINT "products_price_cents_nonnegative" CHECK ("products"."price_cents" >= 0)
);
--> statement-breakpoint
CREATE TABLE "quotations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"status" "quotation_status" NOT NULL,
	"source" "quotation_source" NOT NULL,
	"customer_image_url" text,
	"ai_result" jsonb,
	"matched_product_id" uuid,
	"quoted_model_name" text,
	"quoted_factory_name" text,
	"quoted_price_cents" integer,
	"admin_notes" text,
	"quoted_by_user_id" uuid,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quotations_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" "user_role" NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_matched_product_id_products_id_fk" FOREIGN KEY ("matched_product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_quoted_by_user_id_users_id_fk" FOREIGN KEY ("quoted_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;