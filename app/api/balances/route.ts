export const dynamic = 'force-dynamic'
import { NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { Balance } from '@/types'

export async function GET() {
  const result = await query<Balance>('SELECT * FROM balances ORDER BY currency')
  return NextResponse.json({ balances: result.rows, lastUpdated: result.rows[0]?.updated_at ?? null })
}
