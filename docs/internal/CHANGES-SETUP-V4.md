# Setup redesign V4 — tester compatibility evidence

## Deploy
1. Back up the production D1 database. Run `database/migrations/MIGRATION-V8.sql` in the existing Lo-Key D1 database **before** deploying these site files. The migration creates a table and view and is repeatable. Do not run the fresh-install schema or earlier catalogue migration on production.
2. Deploy the website as usual. No new environment variables are required.
3. Test `/setup`: select year, make and model, finish setup and send feedback. Verify the usual tester feedback email and the new table under Admin > Vehicle catalogue > Tester compatibility results. Test the direct feedback shortcut and the manual vehicle entry fallback.
4. Verify that a second feedback from the same email for the same year/make/model changes its existing result rather than adding another vote. Verify another tester adds a vote. Check the CSV export and ensure the public compatibility rating is unchanged.

## Behavior
- Setup uses the same `/api/compatibility` catalogue as the product page. Manual entry remains available for vehicles that are missing or when the catalogue cannot load.
- Feedback and its evidence are saved atomically in D1 before the existing email delivery step. Raw feedback remains in `contact_messages`; the new table retains the latest classification for each normalized email + exact model year/make/model. A separate view computes counts without counters drifting. Self-reported evidence is not independently verified.
- `Works as expected` = working; `Works with issues` / `Does not work` = not working or issues; incomplete setup / something else = inconclusive. A later report replaces the earlier classification for that combination. Previous raw messages remain intact. No historical backfill is performed.
- Evidence is associated with the existing vehicle catalogue by normalized make/model and exact model year. Unlisted vehicles appear in the admin evidence table; use Add vehicle and review battery size/status manually. Existing public compatibility ratings, battery sizes and confidence are not changed automatically. Test evidence is not exposed through the public API.
- Admin > CSV exports > Tester compatibility results exports aggregate counts (no tester email). Admin display is limited to the latest 500 vehicles; CSV to 20,000.
- The direct feedback shortcut now collects contact and vehicle details on the feedback page rather than submitting empty identity data. The sleep/wake step button reads Continue.

## Verification
Local SQLite-backed D1 simulation passed migration replay, repeat/changed feedback, multiple testers, inconclusive results, unlisted vehicles, email failure, admin authorization and aggregate CSV export. JavaScript syntax checked. Browser navigation was blocked by the execution environment; live Cloudflare and Resend testing remains necessary.
