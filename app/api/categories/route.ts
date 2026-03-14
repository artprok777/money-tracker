export const dynamic = 'force-dynamic'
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
