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
