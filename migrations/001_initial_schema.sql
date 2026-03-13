CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS transactions (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wise_transaction_id   TEXT UNIQUE,
  source                TEXT NOT NULL DEFAULT 'manual',
  profile_id            TEXT,
  merchant_name         TEXT,
  description           TEXT,
  amount                DECIMAL(15, 4) NOT NULL,
  currency              CHAR(3) NOT NULL,
  amount_eur            DECIMAL(15, 4),
  exchange_rate         DECIMAL(15, 6),
  date                  TIMESTAMPTZ NOT NULL,
  category              TEXT NOT NULL DEFAULT 'other',
  categorized_by        TEXT DEFAULT 'pending',
  type                  TEXT,
  affects_balance       BOOLEAN NOT NULL DEFAULT TRUE,
  status                TEXT NOT NULL DEFAULT 'completed',
  refunded_by           UUID REFERENCES transactions(id),
  notes                 TEXT,
  raw_data              JSONB,
  created_at            TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category);
CREATE INDEX IF NOT EXISTS idx_transactions_currency ON transactions(currency);
CREATE INDEX IF NOT EXISTS idx_transactions_source ON transactions(source);
CREATE INDEX IF NOT EXISTS idx_transactions_merchant ON transactions(merchant_name);
CREATE INDEX IF NOT EXISTS idx_transactions_affects_balance ON transactions(affects_balance, date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions(status);

CREATE TABLE IF NOT EXISTS merchant_categories (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_name TEXT UNIQUE NOT NULL,
  category      TEXT NOT NULL,
  manually_set  BOOLEAN DEFAULT FALSE,
  use_count     INTEGER DEFAULT 1,
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key         TEXT UNIQUE NOT NULL,
  label       TEXT NOT NULL,
  emoji       TEXT NOT NULL,
  color       TEXT NOT NULL,
  is_system   BOOLEAN DEFAULT FALSE,
  sort_order  INTEGER DEFAULT 100,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS exchange_rates (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date          DATE NOT NULL,
  from_currency CHAR(3) NOT NULL,
  to_currency   CHAR(3) NOT NULL,
  rate          DECIMAL(15, 6) NOT NULL,
  UNIQUE(date, from_currency, to_currency)
);

CREATE INDEX IF NOT EXISTS idx_exchange_rates_lookup ON exchange_rates(date, from_currency, to_currency);

CREATE TABLE IF NOT EXISTS balances (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  currency    CHAR(3) UNIQUE NOT NULL,
  amount      DECIMAL(15, 4) NOT NULL,
  source      TEXT DEFAULT 'wise',
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wise_api_token    TEXT,
  wise_profile_id   TEXT,
  gemini_api_key    TEXT,
  webhook_secret    TEXT,
  base_currency     CHAR(3) DEFAULT 'EUR',
  last_sync_at      TIMESTAMPTZ,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure single settings row
INSERT INTO settings (id) VALUES (gen_random_uuid()) ON CONFLICT DO NOTHING;
