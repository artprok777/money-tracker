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
