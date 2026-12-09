#!/usr/bin/env bash
# End-to-end tests: fresh e2e database → production build → Playwright.
set -euo pipefail
export E2E_DATABASE_URL="${E2E_DATABASE_URL:-postgresql://ab1:ab1dev@localhost:5432/ab1_e2e}"
psql "$E2E_DATABASE_URL" -q -c "DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS drizzle CASCADE;"
DATABASE_URL="$E2E_DATABASE_URL" npx tsx scripts/migrate.ts
DATABASE_URL="$E2E_DATABASE_URL" CONTACT_EMAIL=coach@example.com npx tsx scripts/seed.ts
# Seasons relative to today so the tests don't depend on the real school calendar:
# Brentwood now → +60 days, Knoxville after that.
psql "$E2E_DATABASE_URL" -q -c "DELETE FROM location_seasons;
  INSERT INTO location_seasons (location_id, start_date, end_date, label)
    SELECT id, current_date - 1, current_date + 60, 'Winter break' FROM locations WHERE name LIKE 'Brentwood%';
  INSERT INTO location_seasons (location_id, start_date, end_date, label)
    SELECT id, current_date + 61, current_date + 400, 'School year' FROM locations WHERE name = 'Knoxville';"
DATABASE_URL="$E2E_DATABASE_URL" ADMIN_EMAIL=e2e-admin@example.com ADMIN_NAME="E2E Admin" ADMIN_PASSWORD=E2eAdminPass2026 npx tsx scripts/create-admin.ts
# Runtime ISR output in .next/server/route-cache survives `next build`; drop it so
# pages regenerated against another database are never served to the tests.
rm -rf .next/server/route-cache
DATABASE_URL="$E2E_DATABASE_URL" SITE_URL=http://localhost:3100 npx next build
npx playwright test --trace off "$@"
