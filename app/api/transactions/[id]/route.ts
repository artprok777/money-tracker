export const dynamic = 'force-dynamic'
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
