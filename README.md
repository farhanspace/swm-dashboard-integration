# SWM Fill log

Shift log for medical and industrial cylinder filling. Operators record a day in order, hospital staff verify the fills, the company reads the whole line, and an admin manages accounts.

The interface is light by default, with a dark theme and Indonesian / English. The default language is Indonesian.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- Prisma + SQLite, so the app runs without a separate database server
- Session cookie signed with `jose` (HS256, 14 hour expiry)
- Photo files stored in `storage/uploads` and served only to signed-in users

SQLite is the local default. The same schema is in `prisma/migrations/20261210000000_init/migration.sql`. To use PostgreSQL, change `provider` in `prisma/schema.prisma` to `postgresql`, set `DATABASE_URL`, then run `npx prisma db push`.

## Setup

```bash
npm install
npx prisma generate
npx prisma db push
npm run dev
```

Open http://localhost:3000.

Copy `.env.example` to `.env` and set `AUTH_SECRET` to a random string of at least 32 characters. The app refuses to sign or verify sessions when it is missing or too short. Seed data, demo accounts, and built-in trial credentials were removed: sign in with a real account only.

To create the first admin on an empty database, set `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` (at least 10 characters with letters and numbers), then run `npx tsx prisma/bootstrap.ts`.

## Roles

- **Operator** clocks in and out on the assigned shift, files the pre-start (Shift 1) or shutdown (Shift 2), files a batch for every three cylinders, and files one shift summary. New entries are allowed for today only, and only while the shift is still open.
- **Hospital management** can read filling batches and shift summaries, and can set or clear `verified` with their name, the time, and an optional note. Each change is kept in the verification log.
- **Company** can read attendance, machine checks, batches, summaries, and verification status for any date, then export CSV or print. Company users manage non-admin accounts only.
- **Admin** creates accounts, assigns `operator`, `hospital_management`, `company`, `monitor`, or `admin`, sets shift and station, and deactivates accounts. An admin cannot deactivate themselves, and the last active admin cannot be removed.
- **Monitor** reads health and profit from configured client sites; only admins add, edit, or remove monitor clients.

## Day sequence

Shift 1: clock in, machine condition before startup, repeatable 3-cylinder batches, shift filling summary, clock out.

Shift 2: clock in, repeatable 3-cylinder batches, shift filling summary, machine condition at shutdown, clock out.

Clocking out closes the shift even if a step was skipped. Skipped steps stay visible as not done.

## Monitoring API (client side — SWM)

- `GET /api/health` — public health check (`{ "ok": true }`, or `{ "ok": false }` with `503` when the database check fails)
- `GET /api/v1/monitoring/profit?month=YYYY-MM` — client profit (laba rugi)
- Auth: `Authorization: Bearer swm_…` or `X-API-Key: swm_…`
- Company users create keys under **API keys**. A new key is shown once when created.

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

The middleware checks the eco Mirai monitor gate before every request, including API routes and unsafe methods. Exempt paths: `/_next*`, `/icon*`, `/favicon*`, `/blocked`, `/api/health`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/clear`, `/api/v1/*`, and static asset extensions.

The app fails closed: missing configuration, a non-OK response, an invalid payload, or a timeout blocks access. Blocked API requests receive `403 { "error": "blocked" }` with `Cache-Control: no-store`; blocked pages redirect to `/blocked`.

- `EM_GATE_URL` — monitor base URL (for example `https://ecomirai.web.id`); required
- `EM_GATE_TOKEN` — per-client gate token (`em_gate_…`); required
- `EM_GATE_SLUG` — client slug (default `swm-fill-log`)
- `EM_GATE_CACHE_MS` — allowed-response cache in milliseconds (default `300000`, minimum `1000`; failures and blocked states are cached for at most 30 seconds)

## Monitor (you watch clients)

Open **Monitor clients** as an admin to add, edit, or remove clients; admins and monitor accounts can trigger a refresh to pull health and profit into the monitor database. Client base URLs must be public HTTPS domains: no IP literals, credentials, custom ports, or `.local` / `.internal` hostnames.

Ledger snapshots sync to Cloudflare R2 when R2 is configured. Optional D1: `CF_ACCOUNT_ID`, `CF_API_TOKEN`, `CF_D1_DATABASE_ID` + `cloudflare/d1-schema.sql`.

## Cloudflare

The live Worker is on the current Cloudflare account:

https://swm-fill-log.ecomiraicode.workers.dev

It uses D1 for the app database and the `PHOTOS` R2 binding for files. Local development still uses SQLite and disk uploads.

On a new Cloudflare account, create the D1 database and `swm-photos` bucket, put their IDs in `wrangler.jsonc`, apply `cloudflare/app-schema.sql` once, then `npm run deploy`.

## Scripts

- `npm run dev` — local app
- `npm run db:push` — push the Prisma schema to the local database
- `npm run typecheck` — TypeScript check
- `npm run deploy` — build and publish to Cloudflare Workers
