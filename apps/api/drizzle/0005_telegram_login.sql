CREATE TABLE "telegram_logins" (
	"id" text PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"telegram_id" bigint,
	"name" text,
	"locale" "locale",
	"confirmed_at" timestamp with time zone,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
