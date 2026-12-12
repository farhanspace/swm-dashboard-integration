-- Run once against your Cloudflare D1 database (wrangler d1 execute ... --file=cloudflare/d1-schema.sql)
CREATE TABLE IF NOT EXISTS profit_snapshots (
  month TEXT PRIMARY KEY,
  from_date TEXT NOT NULL,
  to_date TEXT NOT NULL,
  revenue INTEGER NOT NULL,
  cogs INTEGER NOT NULL,
  expense INTEGER NOT NULL,
  profit INTEGER NOT NULL,
  updated_at TEXT NOT NULL
);
