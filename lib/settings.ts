import { query } from '@/lib/db'
import { decrypt } from '@/lib/crypto'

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
