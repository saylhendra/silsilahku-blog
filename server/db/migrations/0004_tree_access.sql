CREATE TABLE "family_members" (
	"user_id" uuid NOT NULL,
	"family_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "family_members_user_id_family_id_pk" PRIMARY KEY("user_id","family_id")
);
--> statement-breakpoint
ALTER TABLE "family_members" ADD CONSTRAINT "family_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "family_members" ADD CONSTRAINT "family_members_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "family_members_family_idx" ON "family_members" USING btree ("family_id");--> statement-breakpoint
ALTER TABLE "invites" ADD COLUMN "family_id" uuid;--> statement-breakpoint
ALTER TABLE "invites" ADD CONSTRAINT "invites_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Existing members keep the access they had: every tree that exists now.
INSERT INTO "family_members" ("user_id", "family_id") SELECT u."id", f."id" FROM "users" u CROSS JOIN "families" f WHERE u."role" = 'member';--> statement-breakpoint
-- Open member invites lead to the oldest family (the only one in the pilot).
UPDATE "invites" SET "family_id" = (SELECT "id" FROM "families" WHERE "people_family_id" IS NULL ORDER BY "created_at" LIMIT 1) WHERE "role" = 'member' AND "used_at" IS NULL;
