#!/usr/bin/env bash
# End-to-end tests: fresh e2e database → production build → Playwright.
set -euo pipefail
export E2E_DATABASE_URL="${E2E_DATABASE_URL:-postgresql://ab1:ab1dev@localhost:5432/ab1_e2e}"
psql "$E2E_DATABASE_URL" -q -c "DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS drizzle CASCADE;"
DATABASE_URL="$E2E_DATABASE_URL" npx tsx scripts/migrate.ts
DATABASE_URL="$E2E_DATABASE_URL" CONTACT_EMAIL=coach@example.com npx tsx scripts/seed.ts
DATABASE_URL="$E2E_DATABASE_URL" ADMIN_EMAIL=e2e-admin@example.com ADMIN_NAME="E2E Admin" ADMIN_PASSWORD=E2eAdminPass2026 npx tsx scripts/create-admin.ts
# Runtime ISR output in .next/server/route-cache survives `next build`; drop it so
# pages regenerated against another database are never served to the tests.
rm -rf .next/server/route-cache
DATABASE_URL="$E2E_DATABASE_URL" SITE_URL=http://localhost:3100 npx next build
npx playwright test --trace off "$@"
