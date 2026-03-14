export const dynamic = 'force-dynamic'
// app/api/transactions/route.ts
import { NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { categorizeTransaction } from '@/lib/categorize'
import { convertTransactionToEur } from '@/lib/exchangeRate'
import { getDecryptedSettings } from '@/lib/settings'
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
