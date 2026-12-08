-- Group sessions: several bookings of the same group program may share one
-- time slot (up to the program's max goalkeepers). Each booking records the
-- session it belongs to; an individual session's key is its own booking id.
ALTER TABLE "bookings" ADD COLUMN "session_key" text;
--> statement-breakpoint
UPDATE "bookings" SET "session_key" = "id"::text WHERE "session_key" IS NULL;
--> statement-breakpoint
ALTER TABLE "bookings" ALTER COLUMN "session_key" SET NOT NULL;
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
-- Replace the overlap guard: confirmed/completed bookings may overlap only
-- when they are the same session (same key = same group program, same time).
-- Seat capacity is enforced by the application under an advisory lock.
ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "bookings_no_overlap";
--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_no_overlap"
  EXCLUDE USING gist (tstzrange("start_at", "end_at", '[)') WITH &&, "session_key" WITH <>)
  WHERE ("status" IN ('confirmed', 'completed'));
