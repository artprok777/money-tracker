export const dynamic = 'force-dynamic'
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
