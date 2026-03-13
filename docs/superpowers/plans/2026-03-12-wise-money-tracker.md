# Wise Money Tracker Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a personal finance PWA that auto-syncs Wise transactions, categorizes them via Gemini AI, supports manual cash entries, and displays everything in a unified EUR-based dashboard.

**Architecture:** Next.js 14 App Router with API routes as the backend, PostgreSQL (Supabase) as the database, and direct `pg` client (no ORM). All monetary amounts stored in original currency plus pre-computed EUR equivalent using ECB historical rates cached in DB.

**Tech Stack:** Next.js 14, TypeScript, Tailwind CSS, shadcn/ui, recharts, SWR, pg (node-postgres), Jest + Testing Library

---

## Chunk 1: Project Foundation

### Task 1: Initialize Next.js project

**Files:**
- Create: `package.json`, `next.config.js`, `tsconfig.json`, `tailwind.config.ts`, `.env.local`, `.gitignore`

- [ ] **Step 1: Scaffold project**
```bash
cd "/Users/artprok/Documents/money tracker"
npx create-next-app@14 . --typescript --tailwind --eslint --app --src-dir=no --import-alias="@/*" --no-git
```

- [ ] **Step 2: Install dependencies**
```bash
npm install pg swr recharts @google/generative-ai
npm install -D @types/pg jest @testing-library/react @testing-library/jest-dom jest-environment-jsdom ts-jest
```

- [ ] **Step 3: Install shadcn/ui**
```bash
npx shadcn@latest init
# Select: Default style, slate base color, yes CSS variables
npx shadcn@latest add button card input label select badge skeleton tabs dialog
```

- [ ] **Step 4: Create `.env.local`**
```bash
cat > .env.local << 'EOF'
DATABASE_URL=postgresql://postgres:[password]@[host]:5432/postgres
ENCRYPTION_KEY=0000000000000000000000000000000000000000000000000000000000000000
NEXT_PUBLIC_APP_URL=http://localhost:3000
EOF
```

- [ ] **Step 5: Configure `next.config.js`**
```js
/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: { serverActions: { allowedOrigins: ['localhost:3000'] } },
}
module.exports = nextConfig
```

- [ ] **Step 6: Configure Jest — create `jest.config.ts`**
```ts
import type { Config } from 'jest'
const config: Config = {
  testEnvironment: 'node',
  transform: { '^.+\\.tsx?$': ['ts-jest', { tsconfig: { jsx: 'react' } }] },
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/$1' },
  testPathPattern: '__tests__',
}
export default config
```

- [ ] **Step 7: Commit**
```bash
git init && git add -A
git commit -m "chore: initialize Next.js 14 project with dependencies"
```

---

### Task 2: TypeScript types

**Files:**
- Create: `types/index.ts`

- [ ] **Step 1: Write types**
```ts
// types/index.ts

export type Currency = 'EUR' | 'USD' | 'UAH' | string

export type CategoryKey =
  | 'food' | 'transport' | 'housing' | 'health' | 'entertainment'
  | 'shopping' | 'travel' | 'utilities' | 'subscriptions' | 'transfer'
  | 'other' | 'internal_conversion' | 'internal_savings' | 'refund'
  | string // custom categories

export type TransactionSource = 'wise' | 'manual' | 'activobank' | 'monobank'
export type TransactionStatus = 'completed' | 'refunded' | 'cancelled'
export type CategorizedBy = 'cache' | 'gemini' | 'user' | 'pending' | 'rule'

export interface Transaction {
  id: string
  wise_transaction_id: string | null
  source: TransactionSource
  profile_id: string | null
  merchant_name: string | null
  description: string | null
  amount: number                  // original currency, negative = expense
  currency: Currency
  amount_eur: number | null       // EUR equivalent at transaction date
  exchange_rate: number | null
  date: string                    // ISO string
  category: CategoryKey
  categorized_by: CategorizedBy
  type: string | null             // Wise transaction type
  affects_balance: boolean
  status: TransactionStatus
  refunded_by: string | null
  notes: string | null
  raw_data: Record<string, unknown> | null
  created_at: string
}

export interface Category {
  id: string
  key: CategoryKey
  label: string
  emoji: string
  color: string
  is_system: boolean
  sort_order: number
}

export interface Balance {
  id: string
  currency: Currency
  amount: number
  source: string
  updated_at: string
}

export interface Settings {
  id: string
  wise_profile_id: string | null
  base_currency: Currency
  last_sync_at: string | null
  // token fields never returned to client
}

export interface ExchangeRate {
  date: string
  from_currency: Currency
  to_currency: Currency
  rate: number
}

export interface AnalyticsData {
  byCategory: { category: CategoryKey; label: string; emoji: string; color: string; amount: number; count: number }[]
  byDay: { date: string; amount: number }[]
  byMonth: { month: string; amount: number }[]
  topMerchants: { name: string; amount: number; count: number }[]
  currentMonth: { total: number }
  previousMonth: { total: number }
  percentChange: number
}

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  totalPages: number
}
```

- [ ] **Step 2: Commit**
```bash
git add types/index.ts
git commit -m "chore: add TypeScript types"
```

---

### Task 3: Database connection

**Files:**
- Create: `lib/db.ts`
- Create: `__tests__/lib/db.test.ts`

- [ ] **Step 1: Write failing test**
```ts
// __tests__/lib/db.test.ts
import { query } from '@/lib/db'

describe('db', () => {
  it('executes a simple query', async () => {
    const result = await query('SELECT 1 AS value')
    expect(result.rows[0].value).toBe(1)
  })
})
```

- [ ] **Step 2: Run test — expect FAIL**
```bash
npx jest __tests__/lib/db.test.ts
```

- [ ] **Step 3: Implement `lib/db.ts`**
```ts
import { Pool } from 'pg'

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  max: 10,
  idleTimeoutMillis: 30000,
})

export async function query<T = Record<string, unknown>>(
  text: string,
  params?: unknown[]
): Promise<{ rows: T[]; rowCount: number }> {
  const client = await pool.connect()
  try {
    const result = await client.query(text, params)
    return { rows: result.rows, rowCount: result.rowCount ?? 0 }
  } finally {
    client.release()
  }
}

export default pool
```

- [ ] **Step 4: Run test — expect PASS**
```bash
npx jest __tests__/lib/db.test.ts
```

- [ ] **Step 5: Commit**
```bash
git add lib/db.ts __tests__/lib/db.test.ts
git commit -m "feat: add PostgreSQL connection pool"
```

---

### Task 4: Database migrations

**Files:**
- Create: `migrations/001_initial_schema.sql`
- Create: `migrations/002_seed_categories.sql`
- Create: `scripts/migrate.ts`

- [ ] **Step 1: Write `migrations/001_initial_schema.sql`**
```sql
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
```

- [ ] **Step 2: Write `migrations/002_seed_categories.sql`**
```sql
INSERT INTO categories (key, label, emoji, color, is_system, sort_order) VALUES
  ('food',          'Їжа',         '🍔', '#f59e0b', true, 1),
  ('transport',     'Транспорт',   '🚗', '#3b82f6', true, 2),
  ('housing',       'Житло',       '🏠', '#8b5cf6', true, 3),
  ('health',        'Здоров''я',   '💊', '#10b981', true, 4),
  ('entertainment', 'Розваги',     '🎬', '#ec4899', true, 5),
  ('shopping',      'Шопінг',      '🛒', '#f97316', true, 6),
  ('travel',        'Подорожі',    '✈️', '#06b6d4', true, 7),
  ('utilities',     'Комунальні',  '💡', '#84cc16', true, 8),
  ('subscriptions', 'Підписки',    '📱', '#a855f7', true, 9),
  ('transfer',      'Переказ',     '💸', '#64748b', true, 10),
  ('other',         'Інше',        '❓', '#6b7280', true, 11),
  ('internal_conversion', 'Конвертація', '🔄', '#334155', true, 99),
  ('internal_savings',    'Накопичення', '🏦', '#334155', true, 99),
  ('refund',              'Повернення',  '↩️', '#15803d', true, 99)
ON CONFLICT (key) DO NOTHING;
```

- [ ] **Step 3: Write `scripts/migrate.ts`**
```ts
import { readFileSync } from 'fs'
import { join } from 'path'
import pool from '../lib/db'

async function migrate() {
  const files = ['001_initial_schema.sql', '002_seed_categories.sql']
  for (const file of files) {
    console.log(`Running ${file}...`)
    const sql = readFileSync(join(__dirname, '../migrations', file), 'utf8')
    await pool.query(sql)
    console.log(`✓ ${file}`)
  }
  await pool.end()
}

migrate().catch(console.error)
```

- [ ] **Step 4: Add script to `package.json`**

In `package.json` scripts section, add:
```json
"migrate": "ts-node -r tsconfig-paths/register scripts/migrate.ts"
```

- [ ] **Step 5: Install ts-node**
```bash
npm install -D ts-node tsconfig-paths
```

- [ ] **Step 6: Run migrations against Supabase DB**
```bash
npm run migrate
```
Expected: `✓ 001_initial_schema.sql`, `✓ 002_seed_categories.sql`

- [ ] **Step 7: Commit**
```bash
git add migrations/ scripts/ package.json
git commit -m "feat: add database migrations and seed categories"
```

---

### Task 5: Utility functions

**Files:**
- Create: `lib/utils.ts`
- Create: `__tests__/lib/utils.test.ts`

- [ ] **Step 1: Write failing tests**
```ts
// __tests__/lib/utils.test.ts
import { formatCurrency, formatDate, normalizeMerchantName } from '@/lib/utils'

describe('formatCurrency', () => {
  it('formats EUR', () => expect(formatCurrency(8.5, 'EUR')).toBe('€ 8.50'))
  it('formats USD', () => expect(formatCurrency(200, 'USD')).toBe('$ 200.00'))
  it('formats UAH', () => expect(formatCurrency(1200.5, 'UAH')).toBe('₴ 1,200.50'))
  it('formats negative', () => expect(formatCurrency(-8.5, 'EUR')).toBe('-€ 8.50'))
})

describe('normalizeMerchantName', () => {
  it('lowercases and trims', () => expect(normalizeMerchantName('  McDonald\'s  ')).toBe('mcdonald\'s'))
  it('handles empty', () => expect(normalizeMerchantName('')).toBe(''))
})
```

- [ ] **Step 2: Run — expect FAIL**
```bash
npx jest __tests__/lib/utils.test.ts
```

- [ ] **Step 3: Implement `lib/utils.ts`**
```ts
export function formatCurrency(amount: number, currency: string): string {
  const abs = Math.abs(amount)
  const sign = amount < 0 ? '-' : ''
  const symbols: Record<string, string> = { EUR: '€', USD: '$', UAH: '₴' }
  const symbol = symbols[currency] ?? currency
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs)
  return `${sign}${symbol} ${formatted}`
}

export function formatDate(dateStr: string): string {
  return new Intl.DateTimeFormat('uk-UA', {
    day: '2-digit', month: 'short', year: 'numeric',
  }).format(new Date(dateStr))
}

export function formatDateShort(dateStr: string): string {
  return new Intl.DateTimeFormat('uk-UA', { day: '2-digit', month: 'short' }).format(new Date(dateStr))
}

export function normalizeMerchantName(name: string): string {
  return name.toLowerCase().trim()
}

export function startOfMonth(date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

export function endOfMonth(date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999)
}

export function toISODate(date: Date): string {
  return date.toISOString().split('T')[0]
}
```

- [ ] **Step 4: Run — expect PASS**
```bash
npx jest __tests__/lib/utils.test.ts
```

- [ ] **Step 5: Commit**
```bash
git add lib/utils.ts __tests__/lib/utils.test.ts
git commit -m "feat: add utility functions"
```

---

## Chunk 2: Security + Settings

### Task 6: Encryption utilities

**Files:**
- Create: `lib/crypto.ts`
- Create: `__tests__/lib/crypto.test.ts`

- [ ] **Step 1: Write failing tests**
```ts
// __tests__/lib/crypto.test.ts
process.env.ENCRYPTION_KEY = 'a'.repeat(64) // 32 bytes hex

import { encrypt, decrypt } from '@/lib/crypto'

describe('crypto', () => {
  it('round-trips a string', async () => {
    const original = 'T-my-wise-token-123'
    const encrypted = await encrypt(original)
    expect(encrypted).not.toBe(original)
    const decrypted = await decrypt(encrypted)
    expect(decrypted).toBe(original)
  })

  it('produces different ciphertext each time', async () => {
    const a = await encrypt('same')
    const b = await encrypt('same')
    expect(a).not.toBe(b)
  })

  it('throws on tampered data', async () => {
    const encrypted = await encrypt('hello')
    await expect(decrypt(encrypted + 'x')).rejects.toThrow()
  })
})
```

- [ ] **Step 2: Run — expect FAIL**
```bash
npx jest __tests__/lib/crypto.test.ts
```

- [ ] **Step 3: Implement `lib/crypto.ts`**
```ts
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto'

function getKey(): Buffer {
  const hex = process.env.ENCRYPTION_KEY
  if (!hex || hex.length !== 64) throw new Error('ENCRYPTION_KEY must be 64 hex chars (32 bytes)')
  return Buffer.from(hex, 'hex')
}

export async function encrypt(plaintext: string): Promise<string> {
  const key = getKey()
  const iv = randomBytes(12) // 96-bit IV for GCM
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  // Format: iv(12) + tag(16) + ciphertext — all base64
  return Buffer.concat([iv, tag, encrypted]).toString('base64')
}

export async function decrypt(ciphertext: string): Promise<string> {
  const key = getKey()
  const buf = Buffer.from(ciphertext, 'base64')
  const iv = buf.subarray(0, 12)
  const tag = buf.subarray(12, 28)
  const encrypted = buf.subarray(28)
  const decipher = createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(tag)
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()])
  return decrypted.toString('utf8')
}
```

- [ ] **Step 4: Run — expect PASS**
```bash
npx jest __tests__/lib/crypto.test.ts
```

- [ ] **Step 5: Commit**
```bash
git add lib/crypto.ts __tests__/lib/crypto.test.ts
git commit -m "feat: AES-256-GCM encryption for API tokens"
```

---

### Task 7: Settings API

**Files:**
- Create: `app/api/settings/route.ts`

- [ ] **Step 1: Implement GET + POST settings**
```ts
// app/api/settings/route.ts
import { NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { encrypt, decrypt } from '@/lib/crypto'

export async function GET() {
  const result = await query<{
    wise_profile_id: string | null
    base_currency: string
    last_sync_at: string | null
    wise_api_token: string | null
    gemini_api_key: string | null
  }>('SELECT wise_profile_id, base_currency, last_sync_at, wise_api_token, gemini_api_key FROM settings LIMIT 1')

  const row = result.rows[0]
  if (!row) return NextResponse.json({ hasWiseToken: false, hasGeminiKey: false, baseCurrency: 'EUR', lastSyncAt: null, profileId: null })

  return NextResponse.json({
    hasWiseToken: !!row.wise_api_token,
    hasGeminiKey: !!row.gemini_api_key,
    baseCurrency: row.base_currency,
    lastSyncAt: row.last_sync_at,
    profileId: row.wise_profile_id,
  })
}

export async function POST(req: Request) {
  const body = await req.json() as {
    wiseApiToken?: string
    geminiApiKey?: string
    webhookSecret?: string
    baseCurrency?: string
  }

  const updates: Record<string, string> = {}
  const values: unknown[] = []
  let idx = 1

  if (body.wiseApiToken) {
    updates.wise_api_token = `$${idx++}`
    values.push(await encrypt(body.wiseApiToken))
  }
  if (body.geminiApiKey) {
    updates.gemini_api_key = `$${idx++}`
    values.push(await encrypt(body.geminiApiKey))
  }
  if (body.webhookSecret) {
    updates.webhook_secret = `$${idx++}`
    values.push(await encrypt(body.webhookSecret))
  }
  if (body.baseCurrency) {
    updates.base_currency = `$${idx++}`
    values.push(body.baseCurrency)
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ success: true })
  }

  updates.updated_at = `$${idx++}`
  values.push(new Date().toISOString())

  const setClauses = Object.entries(updates).map(([k, v]) => `${k} = ${v}`).join(', ')
  await query(`UPDATE settings SET ${setClauses}`, values)

  // If new Wise token, fetch profile ID
  if (body.wiseApiToken) {
    await fetchAndSaveProfileId(body.wiseApiToken)
  }

  return NextResponse.json({ success: true })
}

async function fetchAndSaveProfileId(token: string) {
  try {
    const res = await fetch('https://api.transferwise.com/v1/profiles', {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!res.ok) return
    const profiles = await res.json() as Array<{ id: number; type: string }>
    const personal = profiles.find(p => p.type === 'personal')
    if (personal) {
      await query('UPDATE settings SET wise_profile_id = $1', [String(personal.id)])
    }
  } catch { /* ignore */ }
}

export async function getDecryptedSettings() {
  const result = await query<{
    wise_api_token: string | null
    wise_profile_id: string | null
    gemini_api_key: string | null
    webhook_secret: string | null
    base_currency: string
    last_sync_at: string | null
  }>('SELECT * FROM settings LIMIT 1')

  const row = result.rows[0]
  if (!row) return null

  return {
    wiseApiToken: row.wise_api_token ? await decrypt(row.wise_api_token) : null,
    wiseProfileId: row.wise_profile_id,
    geminiApiKey: row.gemini_api_key ? await decrypt(row.gemini_api_key) : null,
    webhookSecret: row.webhook_secret ? await decrypt(row.webhook_secret) : null,
    baseCurrency: row.base_currency,
    lastSyncAt: row.last_sync_at,
  }
}
```

- [ ] **Step 2: Commit**
```bash
git add app/api/settings/route.ts
git commit -m "feat: settings API with encrypted token storage"
```

---

## Chunk 3: Exchange Rates + Wise Integration

### Task 8: Exchange Rate service

**Files:**
- Create: `lib/exchangeRate.ts`
- Create: `__tests__/lib/exchangeRate.test.ts`

- [ ] **Step 1: Write failing tests**
```ts
// __tests__/lib/exchangeRate.test.ts
import { parseECBResponse, convertToEur } from '@/lib/exchangeRate'

describe('parseECBResponse', () => {
  it('extracts rate from ECB JSON response', () => {
    const mockResponse = {
      dataSets: [{ series: { '0:0:0:0:0': { observations: { '0': [1.0812] } } } }],
      structure: { dimensions: { observation: [{ values: [{ id: '2024-01-15' }] }] } },
    }
    const rate = parseECBResponse(mockResponse)
    expect(rate).toBeCloseTo(1.0812)
  })
})

describe('convertToEur', () => {
  it('returns amount unchanged for EUR', () => {
    expect(convertToEur(100, 'EUR', 1)).toBe(100)
  })

  it('converts USD to EUR', () => {
    expect(convertToEur(100, 'USD', 1.08)).toBeCloseTo(92.59, 1)
  })
})
```

- [ ] **Step 2: Run — expect FAIL**
```bash
npx jest __tests__/lib/exchangeRate.test.ts
```

- [ ] **Step 3: Implement `lib/exchangeRate.ts`**
```ts
import { query } from '@/lib/db'
import { toISODate } from '@/lib/utils'

export function parseECBResponse(data: Record<string, unknown>): number {
  const datasets = data.dataSets as Array<{ series: Record<string, { observations: Record<string, number[]> }> }>
  const series = Object.values(datasets[0].series)[0]
  const obs = Object.values(series.observations)[0]
  return obs[0]
}

export function convertToEur(amount: number, currency: string, rateToEur: number): number {
  if (currency === 'EUR') return amount
  // rate is currency/EUR (how many units of currency per 1 EUR)
  return amount / rateToEur
}

export async function getExchangeRate(fromCurrency: string, toCurrency: string, date: Date): Promise<number> {
  if (fromCurrency === toCurrency) return 1

  const dateStr = toISODate(date)

  // 1. DB cache
  const cached = await query<{ rate: string }>(
    'SELECT rate FROM exchange_rates WHERE date=$1 AND from_currency=$2 AND to_currency=$3',
    [dateStr, fromCurrency, toCurrency]
  )
  if (cached.rows[0]) return parseFloat(cached.rows[0].rate)

  // 2. ECB API — rates are expressed as units of foreign currency per 1 EUR
  const rate = await fetchECBRate(fromCurrency, dateStr)

  // Cache it
  await query(
    'INSERT INTO exchange_rates (date, from_currency, to_currency, rate) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING',
    [dateStr, fromCurrency, 'EUR', rate]
  )
  // Also cache reverse
  await query(
    'INSERT INTO exchange_rates (date, from_currency, to_currency, rate) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING',
    [dateStr, 'EUR', fromCurrency, 1 / rate]
  )

  return rate
}

async function fetchECBRate(currency: string, dateStr: string): Promise<number> {
  // ECB rate: how many units of `currency` per 1 EUR
  const url = `https://data-api.ecb.europa.eu/service/data/EXR/D.${currency}.EUR.SP00.A` +
    `?startPeriod=${dateStr}&endPeriod=${dateStr}&format=jsondata&detail=dataonly`

  const res = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`ECB API error: ${res.status}`)

  const data = await res.json()
  return parseECBResponse(data)
}

export async function convertTransactionToEur(
  amount: number,
  currency: string,
  date: Date
): Promise<{ amountEur: number; exchangeRate: number }> {
  if (currency === 'EUR') return { amountEur: amount, exchangeRate: 1 }
  const rate = await getExchangeRate(currency, 'EUR', date)
  return { amountEur: convertToEur(amount, currency, rate), exchangeRate: rate }
}
```

- [ ] **Step 4: Run — expect PASS**
```bash
npx jest __tests__/lib/exchangeRate.test.ts
```

- [ ] **Step 5: Commit**
```bash
git add lib/exchangeRate.ts __tests__/lib/exchangeRate.test.ts
git commit -m "feat: ECB exchange rate service with DB caching"
```

---

### Task 9: Wise transaction classifier

**Files:**
- Create: `lib/wiseClassifier.ts`
- Create: `__tests__/lib/wiseClassifier.test.ts`

- [ ] **Step 1: Write failing tests**
```ts
// __tests__/lib/wiseClassifier.test.ts
import { classifyWiseTransaction } from '@/lib/wiseClassifier'

const base = {
  id: 1, type: 'DEBIT', date: '2024-01-15T10:00:00Z',
  amount: { value: -8.5, currency: 'EUR' },
  details: { type: 'CARD', description: "McDonald's Frankfurt" },
}

describe('classifyWiseTransaction', () => {
  it('classifies POS purchase as normal', () => {
    const result = classifyWiseTransaction({ ...base, details: { type: 'CARD', description: "McDonald's" } })
    expect(result.affectsBalance).toBe(true)
    expect(result.internalType).toBeNull()
  })

  it('classifies conversion as internal', () => {
    const conv = { ...base, type: 'CREDIT', details: { type: 'CONVERSION', description: 'Converted USD to EUR' } }
    const result = classifyWiseTransaction(conv)
    expect(result.affectsBalance).toBe(false)
    expect(result.internalType).toBe('internal_conversion')
  })

  it('classifies jar transfer as internal savings', () => {
    const jar = { ...base, details: { type: 'MONEY_ADDED', description: 'Taxes jar', targetAccount: { type: 'JAR' } } }
    const result = classifyWiseTransaction(jar)
    expect(result.affectsBalance).toBe(false)
    expect(result.internalType).toBe('internal_savings')
  })

  it('classifies external transfer as affecting balance', () => {
    const ext = { ...base, details: { type: 'TRANSFER', description: 'To Monobank', targetAccount: { type: 'EXTERNAL' } } }
    const result = classifyWiseTransaction(ext)
    expect(result.affectsBalance).toBe(true)
    expect(result.internalType).toBeNull()
  })
})
```

- [ ] **Step 2: Run — expect FAIL**
```bash
npx jest __tests__/lib/wiseClassifier.test.ts
```

- [ ] **Step 3: Implement `lib/wiseClassifier.ts`**
```ts
export interface WiseRawTransaction {
  id: number
  type: string
  date: string
  amount: { value: number; currency: string }
  details: {
    type: string
    description?: string
    targetAccount?: { type: string }
    [key: string]: unknown
  }
  [key: string]: unknown
}

export interface ClassificationResult {
  affectsBalance: boolean
  internalType: 'internal_conversion' | 'internal_savings' | null
  category: string | null  // null = needs categorization
  merchantName: string
}

const INTERNAL_DETAIL_TYPES = new Set(['CONVERSION', 'CONVERSION_DEBIT', 'CONVERSION_CREDIT'])
const SAVINGS_DETAIL_TYPES = new Set(['MONEY_ADDED', 'JAR_CREDIT', 'JAR_DEBIT'])

export function classifyWiseTransaction(raw: WiseRawTransaction): ClassificationResult {
  const detailType = raw.details.type?.toUpperCase() ?? ''
  const targetAccountType = raw.details.targetAccount?.type?.toUpperCase()

  // Conversion between own currency accounts
  if (INTERNAL_DETAIL_TYPES.has(detailType)) {
    return {
      affectsBalance: false,
      internalType: 'internal_conversion',
      category: 'internal_conversion',
      merchantName: raw.details.description ?? 'Конвертація',
    }
  }

  // Transfer to savings jar
  if (SAVINGS_DETAIL_TYPES.has(detailType) || targetAccountType === 'JAR') {
    return {
      affectsBalance: false,
      internalType: 'internal_savings',
      category: 'internal_savings',
      merchantName: raw.details.description ?? 'Накопичення',
    }
  }

  // All other transfers (to external accounts) and purchases
  return {
    affectsBalance: true,
    internalType: null,
    category: null, // will be determined by categorization service
    merchantName: raw.details.description ?? 'Невідомо',
  }
}
```

- [ ] **Step 4: Run — expect PASS**
```bash
npx jest __tests__/lib/wiseClassifier.test.ts
```

- [ ] **Step 5: Commit**
```bash
git add lib/wiseClassifier.ts __tests__/lib/wiseClassifier.test.ts
git commit -m "feat: Wise transaction type classifier (conversion/savings/external)"
```

---

### Task 10: Wise API client

**Files:**
- Create: `lib/wise.ts`

- [ ] **Step 1: Implement `lib/wise.ts`**
```ts
// Wise Personal API client

const WISE_BASE = 'https://api.transferwise.com'

interface WiseProfile {
  id: number
  type: 'personal' | 'business'
}

interface WiseBalance {
  id: number
  currency: string
  amount: { value: number; currency: string }
}

async function wiseRequest<T>(token: string, path: string): Promise<T> {
  const res = await fetch(`${WISE_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Wise API ${res.status}: ${text}`)
  }
  return res.json()
}

export async function getProfiles(token: string): Promise<WiseProfile[]> {
  return wiseRequest<WiseProfile[]>(token, '/v1/profiles')
}

export async function getBalances(token: string, profileId: string): Promise<WiseBalance[]> {
  const accounts = await wiseRequest<Array<{ balances: WiseBalance[] }>>(
    token,
    `/v4/profiles/${profileId}/multi-currency-account`
  )
  return accounts.flatMap(a => a.balances ?? [])
}

export interface WiseTransfer {
  id: number
  type: string
  date: string
  amount: { value: number; currency: string }
  totalFees?: { value: number; currency: string }
  details: {
    type: string
    description?: string
    targetAccount?: { type: string }
    [key: string]: unknown
  }
  runningBalance?: { value: number; currency: string }
}

export async function getTransfers(
  token: string,
  profileId: string,
  options: { limit?: number; offset?: number } = {}
): Promise<WiseTransfer[]> {
  const params = new URLSearchParams({
    limit: String(options.limit ?? 100),
    offset: String(options.offset ?? 0),
  })
  return wiseRequest<WiseTransfer[]>(
    token,
    `/v3/profiles/${profileId}/transfers?${params}`
  )
}

export async function getAllTransfers(token: string, profileId: string): Promise<WiseTransfer[]> {
  const all: WiseTransfer[] = []
  let offset = 0
  const limit = 100

  while (true) {
    const batch = await getTransfers(token, profileId, { limit, offset })
    all.push(...batch)
    if (batch.length < limit) break
    offset += limit
    // Rate limit courtesy pause
    await new Promise(r => setTimeout(r, 300))
  }

  return all
}
```

- [ ] **Step 2: Commit**
```bash
git add lib/wise.ts
git commit -m "feat: Wise API client with pagination"
```

---

## Chunk 4: Categorization + Sync

### Task 11: Gemini categorization

**Files:**
- Create: `lib/gemini.ts`
- Create: `lib/categorize.ts`
- Create: `__tests__/lib/categorize.test.ts`

- [ ] **Step 1: Implement `lib/gemini.ts`**
```ts
import { GoogleGenerativeAI } from '@google/generative-ai'
import { CategoryKey } from '@/types'

const VALID_CATEGORIES = new Set<CategoryKey>([
  'food', 'transport', 'housing', 'health', 'entertainment',
  'shopping', 'travel', 'utilities', 'subscriptions', 'transfer', 'other',
])

export async function categorizeMerchant(
  apiKey: string,
  merchantName: string,
  amount: number,
  currency: string
): Promise<CategoryKey> {
  const genAI = new GoogleGenerativeAI(apiKey)
  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' })

  const prompt = `Categorize this merchant for personal expense tracking.
Merchant: "${merchantName.replace(/"/g, '')}", Amount: ${Math.abs(amount)} ${currency}
Categories (reply with ONLY one of these exact keys, nothing else):
food, transport, housing, health, entertainment, shopping, travel, utilities, subscriptions, transfer, other`

  const result = await model.generateContent(prompt)
  const text = result.response.text().trim().toLowerCase()

  return VALID_CATEGORIES.has(text as CategoryKey) ? (text as CategoryKey) : 'other'
}
```

- [ ] **Step 2: Write failing tests for `lib/categorize.ts`**
```ts
// __tests__/lib/categorize.test.ts
jest.mock('@/lib/db')
jest.mock('@/lib/gemini')

import { query } from '@/lib/db'
import { categorizeMerchant } from '@/lib/gemini'
import { categorizeTransaction, updateMerchantCategory } from '@/lib/categorize'

const mockQuery = query as jest.MockedFunction<typeof query>
const mockGemini = categorizeMerchant as jest.MockedFunction<typeof categorizeMerchant>

describe('categorizeTransaction', () => {
  beforeEach(() => jest.clearAllMocks())

  it('returns cached category when found', async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ category: 'food', manually_set: false }], rowCount: 1 })
    mockQuery.mockResolvedValueOnce({ rows: [], rowCount: 0 }) // use_count update

    const result = await categorizeTransaction('mcdonalds', -8.5, 'EUR', null)
    expect(result.category).toBe('food')
    expect(result.source).toBe('cache')
    expect(mockGemini).not.toHaveBeenCalled()
  })

  it('calls gemini when not cached', async () => {
    mockQuery.mockResolvedValueOnce({ rows: [], rowCount: 0 })  // cache miss
    mockQuery.mockResolvedValueOnce({ rows: [], rowCount: 0 })  // insert cache
    mockGemini.mockResolvedValueOnce('food')

    const result = await categorizeTransaction('subway', -5.0, 'EUR', 'gemini-key')
    expect(result.category).toBe('food')
    expect(result.source).toBe('gemini')
  })

  it('falls back to other when gemini unavailable', async () => {
    mockQuery.mockResolvedValueOnce({ rows: [], rowCount: 0 })
    mockGemini.mockRejectedValueOnce(new Error('API error'))

    const result = await categorizeTransaction('unknown', -10, 'EUR', 'key')
    expect(result.category).toBe('other')
    expect(result.source).toBe('fallback')
  })
})
```

- [ ] **Step 3: Run — expect FAIL**
```bash
npx jest __tests__/lib/categorize.test.ts
```

- [ ] **Step 4: Implement `lib/categorize.ts`**
```ts
import { query } from '@/lib/db'
import { categorizeMerchant } from '@/lib/gemini'
import { normalizeMerchantName } from '@/lib/utils'
import { CategoryKey } from '@/types'

export async function categorizeTransaction(
  merchantName: string,
  amount: number,
  currency: string,
  geminiApiKey: string | null
): Promise<{ category: CategoryKey; source: 'cache' | 'gemini' | 'fallback' }> {
  const key = normalizeMerchantName(merchantName)

  // 1. Cache lookup
  const cached = await query<{ category: string; manually_set: boolean }>(
    'SELECT category, manually_set FROM merchant_categories WHERE merchant_name=$1',
    [key]
  )
  if (cached.rows[0]) {
    await query('UPDATE merchant_categories SET use_count=use_count+1 WHERE merchant_name=$1', [key])
    return { category: cached.rows[0].category as CategoryKey, source: 'cache' }
  }

  // 2. Gemini
  if (geminiApiKey) {
    try {
      const category = await categorizeMerchant(geminiApiKey, merchantName, amount, currency)
      await query(
        'INSERT INTO merchant_categories (merchant_name, category) VALUES ($1,$2) ON CONFLICT (merchant_name) DO NOTHING',
        [key, category]
      )
      return { category, source: 'gemini' }
    } catch {
      // fall through to fallback
    }
  }

  return { category: 'other', source: 'fallback' }
}

export async function updateMerchantCategory(
  merchantName: string,
  category: CategoryKey
): Promise<number> {
  const key = normalizeMerchantName(merchantName)

  // Upsert merchant cache with manually_set=true
  await query(
    `INSERT INTO merchant_categories (merchant_name, category, manually_set, updated_at)
     VALUES ($1,$2,true,NOW())
     ON CONFLICT (merchant_name) DO UPDATE SET category=$2, manually_set=true, updated_at=NOW()`,
    [key, category]
  )

  // Update all existing transactions for this merchant
  const result = await query(
    `UPDATE transactions SET category=$1, categorized_by='user'
     WHERE merchant_name ILIKE $2`,
    [category, merchantName]
  )
  return result.rowCount
}
```

- [ ] **Step 5: Run — expect PASS**
```bash
npx jest __tests__/lib/categorize.test.ts
```

- [ ] **Step 6: Commit**
```bash
git add lib/gemini.ts lib/categorize.ts __tests__/lib/categorize.test.ts
git commit -m "feat: Gemini categorization with merchant cache"
```

---

### Task 12: Wise sync endpoint

**Files:**
- Create: `app/api/wise/sync/route.ts`

- [ ] **Step 1: Implement sync route**
```ts
// app/api/wise/sync/route.ts
import { NextResponse } from 'next/server'
import { getDecryptedSettings } from '@/app/api/settings/route'
import { getAllTransfers, getBalances } from '@/lib/wise'
import { classifyWiseTransaction } from '@/lib/wiseClassifier'
import { categorizeTransaction } from '@/lib/categorize'
import { convertTransactionToEur } from '@/lib/exchangeRate'
import { query } from '@/lib/db'

export async function POST() {
  const settings = await getDecryptedSettings()
  if (!settings?.wiseApiToken || !settings.wiseProfileId) {
    return NextResponse.json({ error: 'Wise not configured' }, { status: 400 })
  }

  const { wiseApiToken, wiseProfileId, geminiApiKey } = settings

  let synced = 0
  let skipped = 0
  let errors = 0

  try {
    // Sync transfers
    const transfers = await getAllTransfers(wiseApiToken, wiseProfileId)

    for (const transfer of transfers) {
      try {
        // Check if already exists
        const exists = await query(
          'SELECT id FROM transactions WHERE wise_transaction_id=$1',
          [String(transfer.id)]
        )
        if (exists.rows[0]) { skipped++; continue }

        const classification = classifyWiseTransaction(transfer)
        const txDate = new Date(transfer.date)

        let category = classification.category
        let categorizedBy: string = 'rule'

        if (classification.affectsBalance && !classification.internalType) {
          const result = await categorizeTransaction(
            classification.merchantName,
            transfer.amount.value,
            transfer.amount.currency,
            geminiApiKey
          )
          category = result.category
          categorizedBy = result.source
        }

        const { amountEur, exchangeRate } = await convertTransactionToEur(
          transfer.amount.value,
          transfer.amount.currency,
          txDate
        )

        await query(
          `INSERT INTO transactions
           (wise_transaction_id, source, profile_id, merchant_name, amount, currency,
            amount_eur, exchange_rate, date, category, categorized_by, type,
            affects_balance, raw_data)
           VALUES ($1,'wise',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
           ON CONFLICT (wise_transaction_id) DO NOTHING`,
          [
            String(transfer.id), wiseProfileId, classification.merchantName,
            transfer.amount.value, transfer.amount.currency,
            amountEur, exchangeRate, transfer.date,
            category, categorizedBy, transfer.type,
            classification.affectsBalance, JSON.stringify(transfer),
          ]
        )
        synced++
      } catch {
        errors++
      }
    }

    // Sync balances
    const balances = await getBalances(wiseApiToken, wiseProfileId)
    for (const balance of balances) {
      await query(
        `INSERT INTO balances (currency, amount, source, updated_at)
         VALUES ($1,$2,'wise',NOW())
         ON CONFLICT (currency) DO UPDATE SET amount=$2, updated_at=NOW()`,
        [balance.currency, balance.amount.value]
      )
    }

    await query('UPDATE settings SET last_sync_at=NOW()')

    return NextResponse.json({ synced, skipped, errors })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
```

- [ ] **Step 2: Commit**
```bash
git add app/api/wise/sync/route.ts
git commit -m "feat: Wise full sync endpoint with categorization and EUR conversion"
```

---

## Chunk 5: Webhooks + Refunds

### Task 13: Wise webhook handler

**Files:**
- Create: `app/api/webhooks/wise/route.ts`
- Create: `lib/refundDetector.ts`

- [ ] **Step 1: Implement refund detector**
```ts
// lib/refundDetector.ts
import { query } from '@/lib/db'

export async function detectAndLinkRefund(
  merchantName: string,
  amount: number,
  currency: string,
  date: Date
): Promise<string | null> {
  // If positive amount (refund), find original negative transaction
  if (amount <= 0) return null

  const sevenDaysAgo = new Date(date)
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

  const result = await query<{ id: string }>(
    `SELECT id FROM transactions
     WHERE merchant_name ILIKE $1
       AND currency=$2
       AND amount=-$3
       AND date BETWEEN $4 AND $5
       AND status='completed'
     ORDER BY date DESC LIMIT 1`,
    [merchantName, currency, amount, sevenDaysAgo.toISOString(), date.toISOString()]
  )

  if (result.rows[0]) {
    const originalId = result.rows[0].id
    await query(
      'UPDATE transactions SET status=\'refunded\', refunded_by=$1 WHERE id=$2',
      [originalId, originalId] // self-reference: original points to refund
    )
    return originalId
  }

  return null
}
```

- [ ] **Step 2: Implement webhook route**
```ts
// app/api/webhooks/wise/route.ts
import { NextResponse } from 'next/server'
import { createHmac } from 'crypto'
import { getDecryptedSettings } from '@/app/api/settings/route'
import { classifyWiseTransaction, WiseRawTransaction } from '@/lib/wiseClassifier'
import { categorizeTransaction } from '@/lib/categorize'
import { convertTransactionToEur } from '@/lib/exchangeRate'
import { detectAndLinkRefund } from '@/lib/refundDetector'
import { query } from '@/lib/db'

export async function POST(req: Request) {
  const body = await req.text()

  // Verify HMAC signature
  const signature = req.headers.get('X-Signature-SHA256')
  const settings = await getDecryptedSettings()

  if (settings?.webhookSecret && signature) {
    const expected = createHmac('sha256', settings.webhookSecret)
      .update(body)
      .digest('hex')
    if (signature !== expected) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }
  }

  const payload = JSON.parse(body)

  // Only process transfer events
  if (!payload.data?.resource?.type?.includes('transfer') && payload.event_type !== 'transfers#state-change') {
    return NextResponse.json({ ok: true })
  }

  const transfer = payload.data as WiseRawTransaction
  if (!transfer?.id) return NextResponse.json({ ok: true })

  // Process async-ly (don't block response)
  processWebhookTransfer(transfer, settings).catch(console.error)

  return NextResponse.json({ ok: true })
}

async function processWebhookTransfer(
  transfer: WiseRawTransaction,
  settings: Awaited<ReturnType<typeof getDecryptedSettings>>
) {
  if (!settings) return

  const exists = await query('SELECT id FROM transactions WHERE wise_transaction_id=$1', [String(transfer.id)])
  if (exists.rows[0]) return

  const classification = classifyWiseTransaction(transfer)
  const txDate = new Date(transfer.date)

  let category = classification.category ?? 'other'
  let categorizedBy = 'rule'

  if (classification.affectsBalance && !classification.internalType) {
    const result = await categorizeTransaction(
      classification.merchantName, transfer.amount.value, transfer.amount.currency, settings.geminiApiKey
    )
    category = result.category
    categorizedBy = result.source
  }

  const { amountEur, exchangeRate } = await convertTransactionToEur(
    transfer.amount.value, transfer.amount.currency, txDate
  )

  // Check for refund
  let status = 'completed'
  if (transfer.amount.value > 0) {
    const originalId = await detectAndLinkRefund(
      classification.merchantName, transfer.amount.value, transfer.amount.currency, txDate
    )
    if (originalId) {
      status = 'refund'
      category = 'refund'
    }
  }

  await query(
    `INSERT INTO transactions
     (wise_transaction_id, source, profile_id, merchant_name, amount, currency,
      amount_eur, exchange_rate, date, category, categorized_by, type, affects_balance, status, raw_data)
     VALUES ($1,'wise',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
     ON CONFLICT (wise_transaction_id) DO NOTHING`,
    [
      String(transfer.id), settings.wiseProfileId, classification.merchantName,
      transfer.amount.value, transfer.amount.currency, amountEur, exchangeRate,
      transfer.date, category, categorizedBy, transfer.type,
      classification.affectsBalance, status, JSON.stringify(transfer),
    ]
  )
}
```

- [ ] **Step 3: Commit**
```bash
git add app/api/webhooks/wise/route.ts lib/refundDetector.ts
git commit -m "feat: Wise webhook handler with HMAC verification and refund detection"
```

---

## Chunk 6: Transactions + Analytics API

### Task 14: Transactions API

**Files:**
- Create: `app/api/transactions/route.ts`
- Create: `app/api/transactions/[id]/route.ts`
- Create: `app/api/transactions/[id]/category/route.ts`

- [ ] **Step 1: Implement list + create**
```ts
// app/api/transactions/route.ts
import { NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { categorizeTransaction } from '@/lib/categorize'
import { convertTransactionToEur } from '@/lib/exchangeRate'
import { getDecryptedSettings } from '@/app/api/settings/route'
import { Transaction } from '@/types'

export async function GET(req: Request) {
  const url = new URL(req.url)
  const page = parseInt(url.searchParams.get('page') ?? '1')
  const limit = Math.min(parseInt(url.searchParams.get('limit') ?? '50'), 100)
  const offset = (page - 1) * limit

  const conditions: string[] = []
  const params: unknown[] = []
  let idx = 1

  const category = url.searchParams.get('category')
  if (category && category !== 'all') { conditions.push(`category=$${idx++}`); params.push(category) }

  const currency = url.searchParams.get('currency')
  if (currency && currency !== 'all') { conditions.push(`currency=$${idx++}`); params.push(currency) }

  const source = url.searchParams.get('source')
  if (source && source !== 'all') { conditions.push(`source=$${idx++}`); params.push(source) }

  const type = url.searchParams.get('type')
  if (type === 'expense') { conditions.push(`amount < 0`); conditions.push(`affects_balance=true`) }
  else if (type === 'income') { conditions.push(`amount > 0`) }

  const status = url.searchParams.get('status') ?? 'completed'
  if (status !== 'all') { conditions.push(`status=$${idx++}`); params.push(status) }

  const search = url.searchParams.get('search')
  if (search) {
    conditions.push(`(merchant_name ILIKE $${idx} OR description ILIKE $${idx})`)
    params.push(`%${search}%`); idx++
  }

  const dateFrom = url.searchParams.get('dateFrom')
  if (dateFrom) { conditions.push(`date >= $${idx++}`); params.push(dateFrom) }
  const dateTo = url.searchParams.get('dateTo')
  if (dateTo) { conditions.push(`date <= $${idx++}`); params.push(dateTo) }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

  const countResult = await query<{ count: string }>(`SELECT COUNT(*) FROM transactions ${where}`, params)
  const total = parseInt(countResult.rows[0].count)

  params.push(limit, offset)
  const dataResult = await query<Transaction>(
    `SELECT * FROM transactions ${where} ORDER BY date DESC LIMIT $${idx} OFFSET $${idx + 1}`,
    params
  )

  return NextResponse.json({
    data: dataResult.rows,
    total,
    page,
    totalPages: Math.ceil(total / limit),
  })
}

export async function POST(req: Request) {
  const body = await req.json() as {
    amount: number
    type: 'expense' | 'income'
    currency: string
    description: string
    category?: string
    notes?: string
    date?: string
  }

  const settings = await getDecryptedSettings()
  const signedAmount = body.type === 'expense' ? -Math.abs(body.amount) : Math.abs(body.amount)
  const txDate = body.date ? new Date(body.date) : new Date()

  let category = body.category ?? 'other'
  let categorizedBy = 'user'

  if (!body.category && body.description) {
    const result = await categorizeTransaction(body.description, signedAmount, body.currency, settings?.geminiApiKey ?? null)
    category = result.category
    categorizedBy = result.source
  }

  const { amountEur, exchangeRate } = await convertTransactionToEur(signedAmount, body.currency, txDate)

  const result = await query<Transaction>(
    `INSERT INTO transactions
     (source, merchant_name, description, amount, currency, amount_eur, exchange_rate,
      date, category, categorized_by, affects_balance, notes)
     VALUES ('manual',$1,$1,$2,$3,$4,$5,$6,$7,$8,true,$9)
     RETURNING *`,
    [body.description, signedAmount, body.currency, amountEur, exchangeRate,
     txDate.toISOString(), category, categorizedBy, body.notes ?? null]
  )

  return NextResponse.json(result.rows[0], { status: 201 })
}
```

- [ ] **Step 2: Implement patch + delete + category**
```ts
// app/api/transactions/[id]/route.ts
import { NextResponse } from 'next/server'
import { query } from '@/lib/db'

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const body = await req.json() as { notes?: string; description?: string; date?: string }
  const updates: Record<string, string> = {}
  const values: unknown[] = []
  let idx = 1

  if (body.notes !== undefined) { updates.notes = `$${idx++}`; values.push(body.notes) }
  if (body.description !== undefined) { updates.description = `$${idx++}`; values.push(body.description) }
  if (body.date !== undefined) { updates.date = `$${idx++}`; values.push(body.date) }

  if (Object.keys(updates).length === 0) return NextResponse.json({ ok: true })

  values.push(params.id)
  const setClauses = Object.entries(updates).map(([k, v]) => `${k}=${v}`).join(', ')
  await query(`UPDATE transactions SET ${setClauses} WHERE id=$${idx}`, values)

  return NextResponse.json({ ok: true })
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  // Only allow deleting manual transactions
  const result = await query(
    `DELETE FROM transactions WHERE id=$1 AND source='manual'`,
    [params.id]
  )
  if (result.rowCount === 0) {
    return NextResponse.json({ error: 'Not found or not a manual transaction' }, { status: 404 })
  }
  return NextResponse.json({ ok: true })
}
```

```ts
// app/api/transactions/[id]/category/route.ts
import { NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { updateMerchantCategory } from '@/lib/categorize'
import { CategoryKey } from '@/types'

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const { category } = await req.json() as { category: CategoryKey }

  const txResult = await query<{ merchant_name: string }>(
    'SELECT merchant_name FROM transactions WHERE id=$1', [params.id]
  )
  if (!txResult.rows[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const { merchant_name } = txResult.rows[0]
  const updated = await updateMerchantCategory(merchant_name, category)

  return NextResponse.json({ updated })
}
```

- [ ] **Step 3: Commit**
```bash
git add app/api/transactions/
git commit -m "feat: transactions CRUD API with filtering and category update"
```

---

### Task 15: Balances + Analytics API

**Files:**
- Create: `app/api/balances/route.ts`
- Create: `app/api/analytics/route.ts`
- Create: `app/api/categories/route.ts`

- [ ] **Step 1: Balances route**
```ts
// app/api/balances/route.ts
import { NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { Balance } from '@/types'

export async function GET() {
  const result = await query<Balance>('SELECT * FROM balances ORDER BY currency')
  return NextResponse.json({ balances: result.rows, lastUpdated: result.rows[0]?.updated_at ?? null })
}
```

- [ ] **Step 2: Analytics route**
```ts
// app/api/analytics/route.ts
import { NextResponse } from 'next/server'
import { query } from '@/lib/db'

export async function GET(req: Request) {
  const url = new URL(req.url)
  const month = url.searchParams.get('month') ?? new Date().toISOString().slice(0, 7) // YYYY-MM

  const [year, mon] = month.split('-').map(Number)
  const monthStart = new Date(year, mon - 1, 1).toISOString()
  const monthEnd = new Date(year, mon, 0, 23, 59, 59).toISOString()

  const prevMonthStart = new Date(year, mon - 2, 1).toISOString()
  const prevMonthEnd = new Date(year, mon - 1, 0, 23, 59, 59).toISOString()

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString()
  const sixMonthsAgo = new Date(year, mon - 7, 1).toISOString()

  // All queries in parallel
  const [byCategory, byDay, byMonth, topMerchants, currentMonth, previousMonth] = await Promise.all([
    query<{ category: string; label: string; emoji: string; color: string; amount: number; count: string }>(
      `SELECT t.category, c.label, c.emoji, c.color,
              SUM(ABS(t.amount_eur)) as amount, COUNT(*) as count
       FROM transactions t
       LEFT JOIN categories c ON c.key = t.category
       WHERE t.date BETWEEN $1 AND $2
         AND t.amount < 0 AND t.affects_balance=true AND t.status='completed'
       GROUP BY t.category, c.label, c.emoji, c.color
       ORDER BY amount DESC`,
      [monthStart, monthEnd]
    ),
    query<{ date: string; amount: number }>(
      `SELECT DATE(date) as date, SUM(ABS(amount_eur)) as amount
       FROM transactions
       WHERE date >= $1 AND amount < 0 AND affects_balance=true AND status='completed'
       GROUP BY DATE(date) ORDER BY date`,
      [thirtyDaysAgo]
    ),
    query<{ month: string; amount: number }>(
      `SELECT TO_CHAR(date, 'YYYY-MM') as month, SUM(ABS(amount_eur)) as amount
       FROM transactions
       WHERE date >= $1 AND amount < 0 AND affects_balance=true AND status='completed'
       GROUP BY TO_CHAR(date, 'YYYY-MM') ORDER BY month`,
      [sixMonthsAgo]
    ),
    query<{ name: string; amount: number; count: string }>(
      `SELECT merchant_name as name, SUM(ABS(amount_eur)) as amount, COUNT(*) as count
       FROM transactions
       WHERE date BETWEEN $1 AND $2
         AND amount < 0 AND affects_balance=true AND status='completed' AND merchant_name IS NOT NULL
       GROUP BY merchant_name ORDER BY amount DESC LIMIT 5`,
      [monthStart, monthEnd]
    ),
    query<{ total: number }>(
      `SELECT COALESCE(SUM(ABS(amount_eur)), 0) as total FROM transactions
       WHERE date BETWEEN $1 AND $2 AND amount < 0 AND affects_balance=true AND status='completed'`,
      [monthStart, monthEnd]
    ),
    query<{ total: number }>(
      `SELECT COALESCE(SUM(ABS(amount_eur)), 0) as total FROM transactions
       WHERE date BETWEEN $1 AND $2 AND amount < 0 AND affects_balance=true AND status='completed'`,
      [prevMonthStart, prevMonthEnd]
    ),
  ])

  const curr = currentMonth.rows[0]?.total ?? 0
  const prev = previousMonth.rows[0]?.total ?? 0
  const percentChange = prev > 0 ? ((curr - prev) / prev) * 100 : 0

  return NextResponse.json({
    byCategory: byCategory.rows,
    byDay: byDay.rows,
    byMonth: byMonth.rows,
    topMerchants: topMerchants.rows,
    currentMonth: { total: curr },
    previousMonth: { total: prev },
    percentChange: Math.round(percentChange * 10) / 10,
  })
}
```

- [ ] **Step 3: Categories route**
```ts
// app/api/categories/route.ts
import { NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { Category } from '@/types'

export async function GET() {
  const result = await query<Category>('SELECT * FROM categories ORDER BY sort_order, label')
  return NextResponse.json(result.rows)
}

export async function POST(req: Request) {
  const { key, label, emoji, color } = await req.json() as Pick<Category, 'key' | 'label' | 'emoji' | 'color'>
  const result = await query<Category>(
    `INSERT INTO categories (key, label, emoji, color, is_system)
     VALUES ($1,$2,$3,$4,false) RETURNING *`,
    [key, label, emoji, color]
  )
  return NextResponse.json(result.rows[0], { status: 201 })
}
```

- [ ] **Step 4: Commit**
```bash
git add app/api/balances/ app/api/analytics/ app/api/categories/
git commit -m "feat: balances, analytics, and categories API routes"
```

---

## Chunk 7: SWR Hooks + Layout

### Task 16: SWR data hooks

**Files:**
- Create: `hooks/useTransactions.ts`
- Create: `hooks/useBalances.ts`
- Create: `hooks/useAnalytics.ts`
- Create: `hooks/useCategories.ts`

- [ ] **Step 1: Implement all hooks**
```ts
// hooks/useTransactions.ts
import useSWR from 'swr'
import { PaginatedResponse, Transaction } from '@/types'

const fetcher = (url: string) => fetch(url).then(r => r.json())

export function useTransactions(params: Record<string, string | number> = {}) {
  const query = new URLSearchParams(params as Record<string, string>).toString()
  return useSWR<PaginatedResponse<Transaction>>(`/api/transactions?${query}`, fetcher)
}

export function useRecentTransactions(limit = 10) {
  return useSWR<PaginatedResponse<Transaction>>(`/api/transactions?limit=${limit}`, fetcher)
}
```

```ts
// hooks/useBalances.ts
import useSWR from 'swr'
import { Balance } from '@/types'

const fetcher = (url: string) => fetch(url).then(r => r.json())

export function useBalances() {
  return useSWR<{ balances: Balance[]; lastUpdated: string | null }>('/api/balances', fetcher, {
    refreshInterval: 5 * 60 * 1000, // refresh every 5 min
  })
}
```

```ts
// hooks/useAnalytics.ts
import useSWR from 'swr'
import { AnalyticsData } from '@/types'

const fetcher = (url: string) => fetch(url).then(r => r.json())

export function useAnalytics(month?: string) {
  const url = `/api/analytics${month ? `?month=${month}` : ''}`
  return useSWR<AnalyticsData>(url, fetcher)
}
```

```ts
// hooks/useCategories.ts
import useSWR from 'swr'
import { Category } from '@/types'

const fetcher = (url: string) => fetch(url).then(r => r.json())

export function useCategories() {
  return useSWR<Category[]>('/api/categories', fetcher)
}
```

- [ ] **Step 2: Commit**
```bash
git add hooks/
git commit -m "feat: SWR data hooks for all API endpoints"
```

---

### Task 17: App layout + navigation

**Files:**
- Modify: `app/layout.tsx`
- Create: `components/layout/BottomNav.tsx`
- Create: `components/layout/SyncButton.tsx`

- [ ] **Step 1: Create bottom nav**
```tsx
// components/layout/BottomNav.tsx
'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, List, BarChart2, Settings } from 'lucide-react'

const NAV = [
  { href: '/', label: 'Дашборд', icon: LayoutDashboard },
  { href: '/transactions', label: 'Транзакції', icon: List },
  { href: '/analytics', label: 'Аналітика', icon: BarChart2 },
  { href: '/settings', label: 'Налаштування', icon: Settings },
]

export function BottomNav() {
  const pathname = usePathname()
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-slate-900 border-t border-slate-800 flex z-50">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = pathname === href
        return (
          <Link key={href} href={href}
            className={`flex-1 flex flex-col items-center py-3 gap-1 text-xs transition-colors
              ${active ? 'text-cyan-400' : 'text-slate-400 hover:text-slate-200'}`}>
            <Icon size={20} />
            <span>{label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
```

- [ ] **Step 2: Update `app/layout.tsx`**
```tsx
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { BottomNav } from '@/components/layout/BottomNav'

const inter = Inter({ subsets: ['latin', 'cyrillic'] })

export const metadata: Metadata = {
  title: 'Money Tracker',
  description: 'Персональний фінансовий трекер',
  themeColor: '#0f172a',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk" className="dark">
      <body className={`${inter.className} bg-slate-900 text-slate-100 min-h-screen`}>
        <main className="pb-20 max-w-2xl mx-auto">
          {children}
        </main>
        <BottomNav />
      </body>
    </html>
  )
}
```

- [ ] **Step 3: Commit**
```bash
npm install lucide-react
git add app/layout.tsx components/layout/
git commit -m "feat: app layout with bottom navigation"
```

---

## Chunk 8: Dashboard UI

### Task 18: Dashboard components

**Files:**
- Create: `components/dashboard/BalanceCard.tsx`
- Create: `components/dashboard/MonthSummary.tsx`
- Create: `components/dashboard/SpendingChart.tsx`
- Create: `components/dashboard/RecentTransactions.tsx`
- Create: `components/dashboard/QuickAddFAB.tsx`
- Create: `app/page.tsx`

- [ ] **Step 1: BalanceCard**
```tsx
// components/dashboard/BalanceCard.tsx
import { Balance } from '@/types'
import { formatCurrency } from '@/lib/utils'

export function BalanceCard({ balance }: { balance: Balance }) {
  return (
    <div className="bg-slate-800 rounded-xl p-4 flex flex-col gap-1">
      <span className="text-xs text-slate-400 font-medium">{balance.currency}</span>
      <span className="text-xl font-bold text-slate-100">
        {formatCurrency(balance.amount, balance.currency)}
      </span>
    </div>
  )
}

export function BalanceCardSkeleton() {
  return (
    <div className="bg-slate-800 rounded-xl p-4 flex flex-col gap-1 animate-pulse">
      <div className="h-3 w-8 bg-slate-700 rounded" />
      <div className="h-6 w-24 bg-slate-700 rounded" />
    </div>
  )
}
```

- [ ] **Step 2: MonthSummary**
```tsx
// components/dashboard/MonthSummary.tsx
import { formatCurrency } from '@/lib/utils'

interface Props {
  current: number
  previous: number
  percentChange: number
}

export function MonthSummary({ current, previous, percentChange }: Props) {
  const isUp = percentChange > 0
  return (
    <div className="bg-slate-800 rounded-xl p-4">
      <p className="text-xs text-slate-400 mb-1">Витрати цього місяця</p>
      <p className="text-3xl font-bold text-red-400">{formatCurrency(current, 'EUR')}</p>
      <div className="flex items-center gap-2 mt-2">
        <span className="text-xs text-slate-400">Минулий місяць: {formatCurrency(previous, 'EUR')}</span>
        <span className={`text-xs font-medium ${isUp ? 'text-red-400' : 'text-emerald-400'}`}>
          {isUp ? '▲' : '▼'} {Math.abs(percentChange).toFixed(1)}%
        </span>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: SpendingChart**
```tsx
// components/dashboard/SpendingChart.tsx
'use client'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { formatDateShort, formatCurrency } from '@/lib/utils'

interface Props {
  data: { date: string; amount: number }[]
}

export function SpendingChart({ data }: Props) {
  return (
    <div className="bg-slate-800 rounded-xl p-4">
      <p className="text-xs text-slate-400 mb-3">Витрати за 30 днів (€)</p>
      <ResponsiveContainer width="100%" height={160}>
        <AreaChart data={data}>
          <defs>
            <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis dataKey="date" tickFormatter={d => formatDateShort(d)}
            tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis hide />
          <Tooltip
            contentStyle={{ background: '#1e293b', border: 'none', borderRadius: 8 }}
            labelStyle={{ color: '#94a3b8' }}
            formatter={(v: number) => [formatCurrency(v, 'EUR'), 'Витрати']}
          />
          <Area type="monotone" dataKey="amount" stroke="#22d3ee" fill="url(#fill)" strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
```

- [ ] **Step 4: RecentTransactions**
```tsx
// components/dashboard/RecentTransactions.tsx
import Link from 'next/link'
import { Transaction, Category } from '@/types'
import { formatCurrency, formatDateShort } from '@/lib/utils'

interface Props {
  transactions: Transaction[]
  categories: Category[]
}

export function RecentTransactions({ transactions, categories }: Props) {
  const catMap = Object.fromEntries(categories.map(c => [c.key, c]))

  return (
    <div className="bg-slate-800 rounded-xl overflow-hidden">
      <div className="flex justify-between items-center p-4 pb-2">
        <p className="text-sm font-medium text-slate-300">Останні транзакції</p>
        <Link href="/transactions" className="text-xs text-cyan-400">Всі →</Link>
      </div>
      <div className="divide-y divide-slate-700">
        {transactions.map(tx => {
          const cat = catMap[tx.category]
          const isInternal = !tx.affects_balance
          return (
            <div key={tx.id} className="flex items-center gap-3 px-4 py-3">
              <span className="text-xl w-8 text-center">{cat?.emoji ?? '❓'}</span>
              <div className="flex-1 min-w-0">
                <p className={`text-sm truncate ${isInternal ? 'text-slate-500 italic' : 'text-slate-100'}`}>
                  {tx.merchant_name ?? tx.description ?? 'Невідомо'}
                  {tx.source === 'manual' && <span className="ml-1 text-slate-500 text-xs">✎</span>}
                </p>
                <p className="text-xs text-slate-400">{formatDateShort(tx.date)}</p>
              </div>
              <div className="text-right">
                <p className={`text-sm font-medium ${tx.amount < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                  {formatCurrency(tx.amount, tx.currency)}
                </p>
                {tx.currency !== 'EUR' && tx.amount_eur && (
                  <p className="text-xs text-slate-500">≈ {formatCurrency(tx.amount_eur, 'EUR')}</p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
```

- [ ] **Step 5: QuickAddFAB + AddTransactionModal**
```tsx
// components/dashboard/QuickAddFAB.tsx
'use client'
import { useState } from 'react'
import { Plus } from 'lucide-react'
import { AddTransactionModal } from '@/components/transactions/AddTransactionModal'

export function QuickAddFAB() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}
        className="fixed bottom-20 right-4 w-14 h-14 bg-cyan-400 rounded-full flex items-center justify-center shadow-lg hover:bg-cyan-300 transition-colors z-40">
        <Plus size={24} className="text-slate-900" />
      </button>
      <AddTransactionModal open={open} onClose={() => setOpen(false)} />
    </>
  )
}
```

- [ ] **Step 6: Dashboard page**
```tsx
// app/page.tsx
'use client'
import { useBalances } from '@/hooks/useBalances'
import { useRecentTransactions } from '@/hooks/useTransactions'
import { useAnalytics } from '@/hooks/useAnalytics'
import { useCategories } from '@/hooks/useCategories'
import { BalanceCard, BalanceCardSkeleton } from '@/components/dashboard/BalanceCard'
import { MonthSummary } from '@/components/dashboard/MonthSummary'
import { SpendingChart } from '@/components/dashboard/SpendingChart'
import { RecentTransactions } from '@/components/dashboard/RecentTransactions'
import { QuickAddFAB } from '@/components/dashboard/QuickAddFAB'
import { SyncButton } from '@/components/layout/SyncButton'

export default function DashboardPage() {
  const { data: balancesData, isLoading: balancesLoading } = useBalances()
  const { data: txData } = useRecentTransactions(10)
  const { data: analytics } = useAnalytics()
  const { data: categories = [] } = useCategories()

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold text-slate-100">💰 Money Tracker</h1>
        <SyncButton />
      </div>

      {/* Balances */}
      <div className="grid grid-cols-3 gap-2">
        {balancesLoading
          ? [1,2,3].map(i => <BalanceCardSkeleton key={i} />)
          : balancesData?.balances.map(b => <BalanceCard key={b.currency} balance={b} />)
        }
      </div>

      {/* Month summary */}
      {analytics && (
        <MonthSummary
          current={analytics.currentMonth.total}
          previous={analytics.previousMonth.total}
          percentChange={analytics.percentChange}
        />
      )}

      {/* Spending chart */}
      {analytics?.byDay && analytics.byDay.length > 0 && (
        <SpendingChart data={analytics.byDay} />
      )}

      {/* Recent transactions */}
      {txData?.data && (
        <RecentTransactions transactions={txData.data} categories={categories} />
      )}

      <QuickAddFAB />
    </div>
  )
}
```

- [ ] **Step 7: Create SyncButton**
```tsx
// components/layout/SyncButton.tsx
'use client'
import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { mutate } from 'swr'

export function SyncButton() {
  const [loading, setLoading] = useState(false)
  const [lastResult, setLastResult] = useState<string | null>(null)

  async function sync() {
    setLoading(true)
    try {
      const res = await fetch('/api/wise/sync', { method: 'POST' })
      const data = await res.json()
      setLastResult(`+${data.synced}`)
      mutate(key => typeof key === 'string', undefined, { revalidate: true })
    } finally {
      setLoading(false)
      setTimeout(() => setLastResult(null), 3000)
    }
  }

  return (
    <button onClick={sync} disabled={loading}
      className="flex items-center gap-1 text-xs text-slate-400 hover:text-cyan-400 transition-colors">
      <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
      {lastResult ?? 'Sync'}
    </button>
  )
}
```

- [ ] **Step 8: Commit**
```bash
git add app/page.tsx components/dashboard/ components/layout/
git commit -m "feat: dashboard with balances, chart, recent transactions, and FAB"
```

---

## Chunk 9: Transactions + AddModal UI

### Task 19: Add Transaction Modal

**Files:**
- Create: `components/transactions/AddTransactionModal.tsx`
- Create: `components/transactions/CategoryPicker.tsx`

- [ ] **Step 1: CategoryPicker**
```tsx
// components/transactions/CategoryPicker.tsx
import { Category } from '@/types'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

interface Props {
  value: string
  onChange: (value: string) => void
  categories: Category[]
}

export function CategoryPicker({ value, onChange, categories }: Props) {
  const visible = categories.filter(c => !['internal_conversion', 'internal_savings', 'refund'].includes(c.key))
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="bg-slate-700 border-slate-600">
        <SelectValue placeholder="Категорія" />
      </SelectTrigger>
      <SelectContent className="bg-slate-800 border-slate-700">
        {visible.map(c => (
          <SelectItem key={c.key} value={c.key}>
            {c.emoji} {c.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
```

- [ ] **Step 2: AddTransactionModal**
```tsx
// components/transactions/AddTransactionModal.tsx
'use client'
import { useState } from 'react'
import { mutate } from 'swr'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { CategoryPicker } from './CategoryPicker'
import { useCategories } from '@/hooks/useCategories'

interface Props { open: boolean; onClose: () => void }

export function AddTransactionModal({ open, onClose }: Props) {
  const { data: categories = [] } = useCategories()
  const [form, setForm] = useState({
    amount: '', currency: 'EUR', description: '', category: '', notes: '', date: '', type: 'expense' as 'expense' | 'income',
  })
  const [loading, setLoading] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.amount || !form.description) return
    setLoading(true)
    try {
      await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: parseFloat(form.amount),
          currency: form.currency,
          description: form.description,
          category: form.category || undefined,
          notes: form.notes || undefined,
          date: form.date || undefined,
          type: form.type,
        }),
      })
      mutate(key => typeof key === 'string' && key.startsWith('/api/transactions'), undefined, { revalidate: true })
      onClose()
      setForm({ amount: '', currency: 'EUR', description: '', category: '', notes: '', date: '', type: 'expense' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-slate-800 border-slate-700 text-slate-100">
        <DialogHeader>
          <DialogTitle>Додати транзакцію</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="flex gap-2">
            <button type="button" onClick={() => setForm(f => ({ ...f, type: 'expense' }))}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors
                ${form.type === 'expense' ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-slate-700 text-slate-400'}`}>
              Витрата
            </button>
            <button type="button" onClick={() => setForm(f => ({ ...f, type: 'income' }))}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors
                ${form.type === 'income' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-slate-700 text-slate-400'}`}>
              Надходження
            </button>
          </div>

          <div className="flex gap-2">
            <div className="flex-1">
              <Label className="text-slate-400 text-xs">Сума</Label>
              <Input value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
                type="number" step="0.01" placeholder="0.00" required
                className="bg-slate-700 border-slate-600 text-lg font-medium" />
            </div>
            <div className="w-24">
              <Label className="text-slate-400 text-xs">Валюта</Label>
              <Select value={form.currency} onValueChange={v => setForm(f => ({ ...f, currency: v }))}>
                <SelectTrigger className="bg-slate-700 border-slate-600">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700">
                  {['EUR', 'USD', 'UAH', 'GBP', 'PLN'].map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label className="text-slate-400 text-xs">Опис / Мерчант</Label>
            <Input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder="McDonald's, готівка, оренда..." required
              className="bg-slate-700 border-slate-600" />
          </div>

          <div>
            <Label className="text-slate-400 text-xs">Категорія (або авто)</Label>
            <CategoryPicker value={form.category} onChange={v => setForm(f => ({ ...f, category: v }))} categories={categories} />
          </div>

          <div>
            <Label className="text-slate-400 text-xs">Дата (необов'язково)</Label>
            <Input value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
              type="date" className="bg-slate-700 border-slate-600" />
          </div>

          <div>
            <Label className="text-slate-400 text-xs">Нотатка (необов'язково)</Label>
            <Input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              placeholder="Обід з клієнтом, відшкодується..."
              className="bg-slate-700 border-slate-600" />
          </div>

          <Button type="submit" disabled={loading} className="w-full bg-cyan-500 hover:bg-cyan-400 text-slate-900 font-medium">
            {loading ? 'Збереження...' : 'Додати'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
```

- [ ] **Step 3: Commit**
```bash
git add components/transactions/
git commit -m "feat: Add transaction modal with category picker"
```

---

### Task 20: Transactions page

**Files:**
- Create: `app/transactions/page.tsx`
- Create: `components/transactions/TransactionRow.tsx`
- Create: `components/transactions/TransactionFilters.tsx`

- [ ] **Step 1: TransactionRow**
```tsx
// components/transactions/TransactionRow.tsx
'use client'
import { useState } from 'react'
import { Transaction, Category } from '@/types'
import { formatCurrency, formatDate } from '@/lib/utils'
import { CategoryPicker } from './CategoryPicker'
import { mutate } from 'swr'

interface Props {
  transaction: Transaction
  categories: Category[]
}

export function TransactionRow({ transaction: tx, categories }: Props) {
  const [editing, setEditing] = useState(false)
  const cat = categories.find(c => c.key === tx.category)
  const isInternal = !tx.affects_balance

  async function changeCategory(newCategory: string) {
    await fetch(`/api/transactions/${tx.id}/category`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category: newCategory }),
    })
    mutate(key => typeof key === 'string' && key.startsWith('/api/transactions'), undefined, { revalidate: true })
    setEditing(false)
  }

  return (
    <div className={`flex items-center gap-3 px-4 py-3 ${isInternal ? 'opacity-60' : ''}`}>
      <button onClick={() => setEditing(!editing)} className="text-xl w-8 text-center hover:scale-110 transition-transform">
        {cat?.emoji ?? '❓'}
      </button>
      <div className="flex-1 min-w-0">
        {editing ? (
          <CategoryPicker value={tx.category} onChange={changeCategory} categories={categories} />
        ) : (
          <>
            <p className="text-sm truncate text-slate-100">
              {tx.merchant_name ?? tx.description ?? 'Невідомо'}
              {tx.source === 'manual' && <span className="ml-1 text-slate-500 text-xs">✎</span>}
              {isInternal && <span className="ml-1 text-slate-500 text-xs">🔄</span>}
            </p>
            <p className="text-xs text-slate-400">{formatDate(tx.date)} · {cat?.label ?? tx.category}</p>
            {tx.notes && <p className="text-xs text-slate-500 italic truncate">{tx.notes}</p>}
          </>
        )}
      </div>
      <div className="text-right shrink-0">
        <p className={`text-sm font-medium ${tx.amount < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
          {formatCurrency(tx.amount, tx.currency)}
        </p>
        {tx.currency !== 'EUR' && tx.amount_eur && (
          <p className="text-xs text-slate-500">≈ {formatCurrency(tx.amount_eur, 'EUR')}</p>
        )}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Transactions page**
```tsx
// app/transactions/page.tsx
'use client'
import { useState } from 'react'
import { useTransactions } from '@/hooks/useTransactions'
import { useCategories } from '@/hooks/useCategories'
import { TransactionRow } from '@/components/transactions/TransactionRow'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AddTransactionModal } from '@/components/transactions/AddTransactionModal'
import { Plus } from 'lucide-react'

export default function TransactionsPage() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [page, setPage] = useState(1)
  const [addOpen, setAddOpen] = useState(false)
  const { data: categories = [] } = useCategories()
  const { data, isLoading } = useTransactions({ search, category, page, limit: 50 })

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold">Транзакції</h1>
        <button onClick={() => setAddOpen(true)} className="p-2 bg-cyan-400 rounded-full text-slate-900">
          <Plus size={18} />
        </button>
      </div>

      {/* Search */}
      <Input value={search} onChange={e => { setSearch(e.target.value); setPage(1) }}
        placeholder="Пошук мерчанта..." className="bg-slate-800 border-slate-700" />

      {/* Category filter */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
        <button onClick={() => setCategory('all')}
          className={`px-3 py-1 rounded-full text-xs whitespace-nowrap ${category === 'all' ? 'bg-cyan-400 text-slate-900' : 'bg-slate-800 text-slate-400'}`}>
          Всі
        </button>
        {categories.filter(c => !['internal_conversion', 'internal_savings', 'refund'].includes(c.key)).map(c => (
          <button key={c.key} onClick={() => setCategory(c.key)}
            className={`px-3 py-1 rounded-full text-xs whitespace-nowrap ${category === c.key ? 'bg-cyan-400 text-slate-900' : 'bg-slate-800 text-slate-400'}`}>
            {c.emoji} {c.label}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="bg-slate-800 rounded-xl divide-y divide-slate-700 overflow-hidden">
        {isLoading ? (
          Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3">
              <Skeleton className="w-8 h-8 rounded-full bg-slate-700" />
              <div className="flex-1 space-y-1">
                <Skeleton className="h-3 w-40 bg-slate-700" />
                <Skeleton className="h-2 w-24 bg-slate-700" />
              </div>
              <Skeleton className="h-3 w-16 bg-slate-700" />
            </div>
          ))
        ) : data?.data.map(tx => (
          <TransactionRow key={tx.id} transaction={tx} categories={categories} />
        ))}
      </div>

      {/* Pagination */}
      {data && data.totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setPage(p => p - 1)} disabled={page === 1}
            className="border-slate-700 text-slate-400">Попередня</Button>
          <span className="text-xs text-slate-400 self-center">{page} / {data.totalPages}</span>
          <Button variant="outline" size="sm" onClick={() => setPage(p => p + 1)} disabled={page === data.totalPages}
            className="border-slate-700 text-slate-400">Наступна</Button>
        </div>
      )}

      <AddTransactionModal open={addOpen} onClose={() => setAddOpen(false)} />
    </div>
  )
}
```

- [ ] **Step 3: Commit**
```bash
git add app/transactions/ components/transactions/TransactionRow.tsx
git commit -m "feat: transactions list with search, filters, and inline category editing"
```

---

## Chunk 10: Analytics + Settings UI

### Task 21: Analytics page

**Files:**
- Create: `app/analytics/page.tsx`
- Create: `components/analytics/CategoryPieChart.tsx`
- Create: `components/analytics/MonthlyBarChart.tsx`

- [ ] **Step 1: CategoryPieChart**
```tsx
// components/analytics/CategoryPieChart.tsx
'use client'
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { formatCurrency } from '@/lib/utils'

interface Props {
  data: { category: string; label: string; emoji: string; color: string; amount: number; count: number }[]
}

export function CategoryPieChart({ data }: Props) {
  return (
    <div className="bg-slate-800 rounded-xl p-4">
      <p className="text-sm font-medium text-slate-300 mb-3">Витрати по категоріях</p>
      <ResponsiveContainer width="100%" height={280}>
        <PieChart>
          <Pie data={data} dataKey="amount" nameKey="label" cx="50%" cy="50%" outerRadius={90} innerRadius={50}>
            {data.map((entry, i) => <Cell key={i} fill={entry.color} />)}
          </Pie>
          <Tooltip
            contentStyle={{ background: '#1e293b', border: 'none', borderRadius: 8 }}
            formatter={(v: number, name: string) => [formatCurrency(v, 'EUR'), name]}
          />
          <Legend formatter={(value) => <span className="text-xs text-slate-300">{value}</span>} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}
```

- [ ] **Step 2: MonthlyBarChart**
```tsx
// components/analytics/MonthlyBarChart.tsx
'use client'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { formatCurrency } from '@/lib/utils'

interface Props {
  data: { month: string; amount: number }[]
}

export function MonthlyBarChart({ data }: Props) {
  return (
    <div className="bg-slate-800 rounded-xl p-4">
      <p className="text-sm font-medium text-slate-300 mb-3">Порівняння по місяцях</p>
      <ResponsiveContainer width="100%" height={180}>
        <BarChart data={data}>
          <XAxis dataKey="month" tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis hide />
          <Tooltip
            contentStyle={{ background: '#1e293b', border: 'none', borderRadius: 8 }}
            formatter={(v: number) => [formatCurrency(v, 'EUR'), 'Витрати']}
          />
          <Bar dataKey="amount" fill="#22d3ee" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
```

- [ ] **Step 3: Analytics page**
```tsx
// app/analytics/page.tsx
'use client'
import { useAnalytics } from '@/hooks/useAnalytics'
import { CategoryPieChart } from '@/components/analytics/CategoryPieChart'
import { MonthlyBarChart } from '@/components/analytics/MonthlyBarChart'
import { formatCurrency } from '@/lib/utils'

export default function AnalyticsPage() {
  const { data, isLoading } = useAnalytics()

  if (isLoading) return <div className="p-4 text-slate-400 text-center pt-20">Завантаження...</div>
  if (!data) return null

  return (
    <div className="p-4 space-y-4">
      <h1 className="text-xl font-bold">Аналітика</h1>

      <CategoryPieChart data={data.byCategory} />
      <MonthlyBarChart data={data.byMonth} />

      {/* Top merchants */}
      <div className="bg-slate-800 rounded-xl p-4">
        <p className="text-sm font-medium text-slate-300 mb-3">Топ-5 мерчантів</p>
        <div className="space-y-2">
          {data.topMerchants.map((m, i) => (
            <div key={i} className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 w-4">{i + 1}</span>
                <span className="text-sm text-slate-200 truncate max-w-[180px]">{m.name}</span>
                <span className="text-xs text-slate-500">×{m.count}</span>
              </div>
              <span className="text-sm text-red-400 font-medium">{formatCurrency(m.amount, 'EUR')}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Commit**
```bash
git add app/analytics/ components/analytics/
git commit -m "feat: analytics page with pie chart, bar chart, and top merchants"
```

---

### Task 22: Settings page

**Files:**
- Create: `app/settings/page.tsx`

- [ ] **Step 1: Implement settings page**
```tsx
// app/settings/page.tsx
'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'

interface SettingsStatus {
  hasWiseToken: boolean
  hasGeminiKey: boolean
  baseCurrency: string
  lastSyncAt: string | null
  profileId: string | null
}

export default function SettingsPage() {
  const [status, setStatus] = useState<SettingsStatus | null>(null)
  const [wiseToken, setWiseToken] = useState('')
  const [geminiKey, setGeminiKey] = useState('')
  const [webhookSecret, setWebhookSecret] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    fetch('/api/settings').then(r => r.json()).then(setStatus)
  }, [])

  async function save() {
    setSaving(true)
    const body: Record<string, string> = {}
    if (wiseToken) body.wiseApiToken = wiseToken
    if (geminiKey) body.geminiApiKey = geminiKey
    if (webhookSecret) body.webhookSecret = webhookSecret

    await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

    const newStatus = await fetch('/api/settings').then(r => r.json())
    setStatus(newStatus)
    setWiseToken(''); setGeminiKey(''); setWebhookSecret('')
    setSaving(false); setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  async function runSync() {
    setSaving(true)
    const res = await fetch('/api/wise/sync', { method: 'POST' })
    const data = await res.json()
    alert(`Синхронізовано: ${data.synced} нових, пропущено: ${data.skipped}, помилок: ${data.errors}`)
    setSaving(false)
  }

  const webhookUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/webhooks/wise`

  return (
    <div className="p-4 space-y-6">
      <h1 className="text-xl font-bold">Налаштування</h1>

      {/* Wise */}
      <div className="bg-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex justify-between items-center">
          <h2 className="font-medium">Wise API</h2>
          <Badge variant={status?.hasWiseToken ? 'default' : 'secondary'} className={status?.hasWiseToken ? 'bg-emerald-500/20 text-emerald-400' : ''}>
            {status?.hasWiseToken ? '✓ Підключено' : 'Не підключено'}
          </Badge>
        </div>
        {status?.lastSyncAt && (
          <p className="text-xs text-slate-400">Остання синхронізація: {new Date(status.lastSyncAt).toLocaleString('uk-UA')}</p>
        )}
        <div>
          <Label className="text-xs text-slate-400">Wise Personal API Token</Label>
          <Input value={wiseToken} onChange={e => setWiseToken(e.target.value)}
            type="password" placeholder={status?.hasWiseToken ? '••••••••' : 'T-...'}
            className="bg-slate-700 border-slate-600 mt-1" />
        </div>
        <div>
          <Label className="text-xs text-slate-400">Webhook Secret (опціонально)</Label>
          <Input value={webhookSecret} onChange={e => setWebhookSecret(e.target.value)}
            type="password" placeholder={status?.hasWiseToken ? '••••••••' : 'Секрет від Wise webhooks'}
            className="bg-slate-700 border-slate-600 mt-1" />
          <p className="text-xs text-slate-500 mt-1">Webhook URL: <code className="text-cyan-400">{webhookUrl}</code></p>
        </div>
        {status?.hasWiseToken && (
          <Button onClick={runSync} disabled={saving} variant="outline" size="sm" className="border-slate-600 text-slate-300">
            🔄 Синхронізувати зараз
          </Button>
        )}
      </div>

      {/* Gemini */}
      <div className="bg-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex justify-between items-center">
          <h2 className="font-medium">Gemini API (категоризація)</h2>
          <Badge variant={status?.hasGeminiKey ? 'default' : 'secondary'} className={status?.hasGeminiKey ? 'bg-emerald-500/20 text-emerald-400' : ''}>
            {status?.hasGeminiKey ? '✓ Підключено' : 'Не підключено'}
          </Badge>
        </div>
        <div>
          <Label className="text-xs text-slate-400">Gemini API Key (безкоштовний tier)</Label>
          <Input value={geminiKey} onChange={e => setGeminiKey(e.target.value)}
            type="password" placeholder={status?.hasGeminiKey ? '••••••••' : 'AIza...'}
            className="bg-slate-700 border-slate-600 mt-1" />
          <p className="text-xs text-slate-500 mt-1">Отримати безкоштовно: aistudio.google.com</p>
        </div>
      </div>

      <Button onClick={save} disabled={saving || (!wiseToken && !geminiKey && !webhookSecret)}
        className="w-full bg-cyan-500 hover:bg-cyan-400 text-slate-900 font-medium">
        {saving ? 'Збереження...' : saved ? '✓ Збережено' : 'Зберегти'}
      </Button>
    </div>
  )
}
```

- [ ] **Step 2: Commit**
```bash
git add app/settings/
git commit -m "feat: settings page with token management and sync"
```

---

## Chunk 11: Deploy

### Task 23: Vercel deployment

**Files:**
- Modify: `next.config.js`

- [ ] **Step 1: Build locally and verify**
```bash
npm run build
```
Expected: `✓ Compiled successfully`

- [ ] **Step 2: Create Vercel project**
```bash
npx vercel
# Follow prompts: link to Vercel, deploy
```

- [ ] **Step 3: Set environment variables on Vercel**
```bash
npx vercel env add DATABASE_URL
npx vercel env add ENCRYPTION_KEY
npx vercel env add NEXT_PUBLIC_APP_URL
```

- [ ] **Step 4: Deploy to production**
```bash
npx vercel --prod
```

- [ ] **Step 5: Run migrations against production DB**

Set `DATABASE_URL` in `.env.local` to Supabase prod URL, then:
```bash
npm run migrate
```

- [ ] **Step 6: Verify end-to-end**
  1. Open production URL
  2. Go to Settings → enter Wise API token → save
  3. Click "Синхронізувати" → check for `synced: N`
  4. Open Dashboard → verify balances and transactions appear
  5. Add manual transaction via FAB → verify it appears in list
  6. Click transaction emoji → change category → verify it updates

- [ ] **Step 7: Configure Wise webhook**
  - In Wise: Settings → API tokens → Webhooks
  - Add webhook URL: `https://your-app.vercel.app/api/webhooks/wise`
  - Copy webhook secret → paste in app Settings

- [ ] **Step 8: Final commit + tag**
```bash
git add .
git commit -m "chore: production deployment configuration"
git tag v1.0.0
```

---

## Summary

| Chunk | Tasks | Key deliverable |
|-------|-------|-----------------|
| 1 | 1-5 | Project setup, DB schema, types, utilities |
| 2 | 6-7 | AES-256-GCM crypto, settings API |
| 3 | 8-10 | ECB exchange rates, Wise classifier, Wise API client |
| 4 | 11-12 | Gemini categorization, Wise sync endpoint |
| 5 | 13 | Webhooks with HMAC + refund detection |
| 6 | 14-15 | Transactions CRUD, analytics, categories API |
| 7 | 16-17 | SWR hooks, app layout + bottom nav |
| 8 | 18 | Dashboard UI (balances, chart, FAB) |
| 9 | 19-20 | Add modal, transactions list page |
| 10 | 21-22 | Analytics page, settings page |
| 11 | 23 | Vercel deploy, webhook setup |

**Total tests:** `db`, `utils`, `crypto`, `exchangeRate`, `wiseClassifier`, `categorize` — 6 test files covering all critical business logic.
