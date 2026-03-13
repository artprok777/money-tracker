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
