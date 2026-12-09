-- Like every other table (0001): Row Level Security on, no policies, so Supabase's
-- public API keys can't read or write it. The app connects server-side.
ALTER TABLE "location_seasons" ENABLE ROW LEVEL SECURITY;
