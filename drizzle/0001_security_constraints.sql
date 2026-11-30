-- Double-booking protection at the database level: two confirmed/completed
-- sessions can never overlap in time (any location). Pending requests are
-- checked by the application with an advisory lock.
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_no_overlap"
  EXCLUDE USING gist (tstzrange("start_at", "end_at", '[)') WITH &&)
  WHERE ("status" IN ('confirmed', 'completed'));
--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_time_order" CHECK ("end_at" > "start_at");
--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_player_count" CHECK ("player_count" BETWEEN 1 AND 20);
--> statement-breakpoint
ALTER TABLE "training_programs" ADD CONSTRAINT "programs_players" CHECK ("min_players" >= 1 AND "max_players" >= "min_players");
--> statement-breakpoint
ALTER TABLE "training_programs" ADD CONSTRAINT "programs_price" CHECK ("price_per_player_cents" >= 0);
--> statement-breakpoint
-- Row Level Security: enabled on every table with NO policies, so Supabase's
-- public "anon"/"authenticated" API keys can read or write nothing. The
-- application connects server-side with the database owner role, which
-- bypasses RLS. Public pages receive data only through server code.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['admin_users','rate_limits','site_settings','career_entries','coaching_entries',
    'media_assets','testimonials','training_programs','locations','availability_rules','availability_overrides',
    'guardians','athletes','bookings','booking_events','payment_records','calendar_connections','inquiries','email_log']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;
