CREATE TABLE "location_seasons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"location_id" uuid NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"label" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "location_seasons" ADD CONSTRAINT "location_seasons_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "location_seasons_location_idx" ON "location_seasons" USING btree ("location_id");