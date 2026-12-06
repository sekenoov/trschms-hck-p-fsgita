CREATE TYPE "public"."reveal_mode" AS ENUM('exchange', 'manual', 'never');--> statement-breakpoint
ALTER TABLE "groups" ADD COLUMN "reveal" "reveal_mode" DEFAULT 'exchange' NOT NULL;--> statement-breakpoint
UPDATE "groups" SET "reveal" = 'manual' WHERE "reveal_on_exchange" = false;--> statement-breakpoint
ALTER TABLE "groups" DROP COLUMN "reveal_on_exchange";
