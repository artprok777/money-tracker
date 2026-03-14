export const dynamic = 'force-dynamic'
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
