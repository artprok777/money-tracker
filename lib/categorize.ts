import { query } from '@/lib/db'
import { categorizeMerchant } from '@/lib/gemini'
import { normalizeMerchantName } from '@/lib/utils'
import { CategoryKey } from '@/types'

export async function categorizeTransaction(
  merchantName: string,
  amount: number,
  currency: string,
  geminiApiKey: string | null
): Promise<{ category: CategoryKey; source: 'cache' | 'gemini' | 'fallback' }> {
  const key = normalizeMerchantName(merchantName)

  // 1. Cache lookup
  const cached = await query<{ category: string; manually_set: boolean }>(
    'SELECT category, manually_set FROM merchant_categories WHERE merchant_name=$1',
    [key]
  )
  if (cached.rows[0]) {
    await query('UPDATE merchant_categories SET use_count=use_count+1 WHERE merchant_name=$1', [key])
    return { category: cached.rows[0].category as CategoryKey, source: 'cache' }
  }

  // 2. Gemini
  if (geminiApiKey) {
    try {
      const category = await categorizeMerchant(geminiApiKey, merchantName, amount, currency)
      await query(
        'INSERT INTO merchant_categories (merchant_name, category) VALUES ($1,$2) ON CONFLICT (merchant_name) DO NOTHING',
        [key, category]
      )
      return { category, source: 'gemini' }
    } catch {
      // fall through to fallback
    }
  }

  return { category: 'other', source: 'fallback' }
}

export async function updateMerchantCategory(
  merchantName: string,
  category: CategoryKey
): Promise<number> {
  const key = normalizeMerchantName(merchantName)

  // Upsert merchant cache with manually_set=true
  await query(
    `INSERT INTO merchant_categories (merchant_name, category, manually_set, updated_at)
     VALUES ($1,$2,true,NOW())
     ON CONFLICT (merchant_name) DO UPDATE SET category=$2, manually_set=true, updated_at=NOW()`,
    [key, category]
  )

  // Update all existing transactions for this merchant
  const result = await query(
    `UPDATE transactions SET category=$1, categorized_by='user'
     WHERE merchant_name ILIKE $2`,
    [category, merchantName]
  )
  return result.rowCount
}
