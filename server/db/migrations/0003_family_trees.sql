ALTER TABLE "families" ADD COLUMN "people_family_id" uuid;--> statement-breakpoint
ALTER TABLE "families" ADD CONSTRAINT "families_people_family_id_families_id_fk" FOREIGN KEY ("people_family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "families" ADD CONSTRAINT "families_not_own_people" CHECK ("families"."people_family_id" is null or "families"."people_family_id" <> "families"."id");--> statement-breakpoint
CREATE UNIQUE INDEX "families_root_uq" ON "families" USING btree ("root_person_id");--> statement-breakpoint
CREATE INDEX "families_people_idx" ON "families" USING btree ("people_family_id");
