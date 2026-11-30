ALTER TABLE "media_assets" ADD COLUMN "source_url" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "career_entry_id" uuid;--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_career_entry_id_career_entries_id_fk" FOREIGN KEY ("career_entry_id") REFERENCES "public"."career_entries"("id") ON DELETE set null ON UPDATE no action;