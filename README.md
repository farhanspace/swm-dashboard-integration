# SWM Fill log

Shift log for medical and industrial cylinder filling. Operators record a day in order, hospital staff verify the fills, the company reads the whole line, and an admin manages accounts.

The interface is light by default, with a dark theme and Indonesian / English. The default language is Indonesian.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- Prisma + SQLite, so the app runs without a separate database server
- Session cookie signed with `jose`
- Photo files stored in `storage/uploads` and served only to signed-in users

SQLite is the local default. The current schema is in `prisma/schema.prisma`. To use PostgreSQL, change `provider` in `prisma/schema.prisma` to `postgresql`, set `DATABASE_URL`, then run `npx prisma db push` and `npx prisma db seed`.

## Setup

```bash
npm install
npx prisma db push
npx prisma db seed
npm run dev
```

Open http://localhost:3000.

Copy `.env.example` to `.env` if you do not already have one. Trial sign-in is on unless `NEXT_PUBLIC_DEMO_LOGIN` is `false`.

On the login screen, click a name to enter. To type instead, use the short username and password `1234`.

| Person | Role | Username | What to try |
| --- | --- | --- | --- |
| Rina Hartono | Operator, Shift 1 | rina | Today is already clocked in, with a pre-start and two batches. Add a batch, file the summary, then clock out. |
| Budi Santoso | Operator, Shift 2 | budi | Clock in, file batches, the shift summary, the shutdown check, then clock out. |
| Sari Wijaya | Hospital management | sari | Open the queue and mark filling records verified. She cannot see attendance or machine checks. |
| Agus Pratama | Company | agus | Read the day sequence, filter the logs, download CSV, or print. |
| Maya Lestari | Admin | maya | Create an account, change a role, or restore Joko Susanto (inactive operator). |

The seed builds three days relative to today in Asia/Jakarta: a completed day two days ago (including a machine check that needed attention), a completed yesterday, and today with Shift 1 still open. Sample images are generated sheets, not camera photos. Real photos are uploaded from the operator forms. On a phone, the photo button opens the camera.

## Roles

- **Operator** clocks in and out on the assigned shift, files the pre-start (Shift 1) or shutdown (Shift 2), files a batch for every three cylinders, and files one shift summary. New entries are allowed for today only, and only while the shift is still open.
- **Hospital management** can read filling batches and shift summaries, and can set or clear `verified` with their name, the time, and an optional note. Each change is kept in the verification log.
- **Company** can read attendance, machine checks, batches, summaries, and verification status for any date, then export CSV or print.
- **Admin** creates accounts, assigns `operator`, `hospital_management`, `company`, or `admin`, sets shift and station, and deactivates accounts. An admin cannot deactivate themselves, and the last active admin cannot be removed.

Company and admin users can preview reports in a new tab. **Preview PDF** opens the filling report in the browser's PDF viewer. **Preview Excel** shows the filling or machine report as a table using the selected dates and language. Choose **Download Excel** in that tab to save the `.xlsx` file.

## Monthly supply contracts

Choose **Contract month** in the company or hospital contract page. Each hospital account has one contract per calendar month. Sending a replacement PDF or redrawing a signature affects only that month. The default is the current month in Jakarta.

`GET /api/contract?month=YYYY-MM` reads one period. Send `month` in the JSON body for contract edits and signatures, in the form data for PDF uploads, and in the query string when clearing a signature. Writes require an explicit month.

For an existing local `prisma/dev.db` with single contracts, stop the development server and run `node prisma/upgrade-contracts.mjs` (Node 22.13+), then `npx prisma generate` and `npm run dev`. **Do not reseed an existing database.** The upgrade keeps the documents and signatures and assigns the signing month, or the last edit month for unsigned contracts, in Jakarta time. For an existing D1 database, apply `prisma/monthly-contracts.sql` once as a transaction before deploying. Fresh databases use the current schema directly.

## Day sequence

Shift 1: clock in, machine condition before startup, repeatable 3-cylinder batches, shift filling summary, clock out.

Shift 2: clock in, repeatable 3-cylinder batches, shift filling summary, machine condition at shutdown, clock out.

Clocking out closes the shift even if a step was skipped. Skipped steps stay visible as not done.

## Monitoring API (client side — SWM)

- `GET /api/health` — public health check (database + Cloudflare R2/D1 flags)
- `GET /api/v1/monitoring/profit?month=YYYY-MM` — client profit (laba rugi)
- Auth: `Authorization: Bearer swm_…` or `X-API-Key: swm_…`
- Only admins can list, create or revoke keys under **API keys** (`/admin/api-keys`). The public trial key `swm_trial_monitoring_key_change_me_01` is for demo data only.

`month` must match `YYYY-MM` with a month from `01` to `12` and defaults to the current Asia/Jakarta month. An invalid month returns `400 { "error": "VALIDATION" }`.

Response (`200`):

```json
{
  "schemaVersion": 1,
  "status": "provisional",
  "month": "2026-12",
  "period": "2026-12",
  "from": "2026-12-01",
  "to": "2026-12-31",
  "source": "database",
  "currency": "IDR",
  "generatedAt": "2026-12-19T08:00:00.000Z",
  "closedThrough": null,
  "income": { "revenue": 0, "cogs": 0, "expense": 0, "profit": 0 }
}
```

- `status: "final"` — ledger rows exist for the month and the books are closed through at least the month end (`closedThrough >= to`).
- `status: "provisional"` — ledger rows exist for the month, but the books are not closed through month end; or the income came from a cloud snapshot that is not closed.
- `status: "not_reported"` — no ledger rows exist for that month (even when the ledger has rows for other months), or the database has no ledger rows and no cloud snapshot exists. Income is zero and `source` is `"none"`. Cloud snapshots are only consulted when the database has no ledger rows at all.
- `source` — `"database"`, `"r2"`, `"d1"`, or `"none"`.
- `closedThrough` — the book-close date from the app (`YYYY-MM-DD`), or `null` if the books have never been closed.
- `period` repeats `month`; `currency` is always `"IDR"`.

### Subscription gate

The middleware checks the eco Mirai monitor gate before page navigations (`GET` pages only; API routes, `_next`, icons and files with an extension skip it). If the gate reports `allowed: false`, the request is rewritten to `/blocked`. The app fails open when the gate is unset or unreachable.

- `EM_GATE_URL` — monitor base URL (for example `https://ecomirai.web.id`); unset disables the check
- `EM_GATE_TOKEN` — per-client gate token (`em_gate_…`)
- `EM_GATE_SLUG` — client slug (default `swm-fill-log`)
- `EM_GATE_CACHE_MS` — gate response cache in milliseconds (default `300000`, minimum `1000`; failures are cached for at most 30 seconds)

## Monitor (you watch clients)

Sign in as trial user **monitor** / password `1234`. Open **Monitor clients**, add SWM with its site URL and API key, then **Refresh** to pull health and profit into the monitor database.

Ledger snapshots sync to Cloudflare R2 when R2 is configured. Optional D1: `CF_ACCOUNT_ID`, `CF_API_TOKEN`, `CF_D1_DATABASE_ID` + `cloudflare/d1-schema.sql`.

## Cloudflare

The live Worker is on the current Cloudflare account:

https://swm-fill-log.ecomiraicode.workers.dev

It uses D1 for the app database and the `PHOTOS` R2 binding for files. Local development still uses SQLite and disk uploads.

The live login page asks for username and password. Trial account buttons stay off while `NEXT_PUBLIC_DEMO_LOGIN` is `"false"` in `wrangler.jsonc`. `npm run deploy` builds with that same value.

On a new Cloudflare account, create the D1 database and `swm-photos` bucket, put their IDs in `wrangler.jsonc`, apply `cloudflare/app-schema.sql` once, then `npm run deploy`.

## Scripts

- `npm run dev` — local app with SQLite; use `npm run preview` for the Workers runtime with local D1
- `node --test tests/local-login.test.mjs tests/report-preview.test.mjs` — check demo login, report previews and downloads against the seeded dev server on localhost:3000
- `node --test tests/monthly-contracts.test.mjs` — test contract migration, upload and signing against isolated SQLite databases
- `npm run db:setup` — create the database and seed it
- `npm run db:reset` — wipe the local database and seed again
- `npm run typecheck` — TypeScript check
- `npm run deploy` — build and publish to Cloudflare Workers, using the trial-login value in `wrangler.jsonc`
