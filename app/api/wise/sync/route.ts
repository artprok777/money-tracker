export const dynamic = 'force-dynamic'
// app/api/wise/sync/route.ts
import { NextResponse } from 'next/server'
import { getDecryptedSettings } from '@/lib/settings'
import { getAllTransfers, getBalances } from '@/lib/wise'
import { classifyWiseTransaction } from '@/lib/wiseClassifier'
import { categorizeTransaction } from '@/lib/categorize'
import { convertTransactionToEur } from '@/lib/exchangeRate'
import { query } from '@/lib/db'

export async function POST() {
  const settings = await getDecryptedSettings()
  if (!settings?.wiseApiToken || !settings.wiseProfileId) {
    return NextResponse.json({ error: 'Wise not configured' }, { status: 400 })
  }

  const { wiseApiToken, wiseProfileId, geminiApiKey } = settings

  let synced = 0
  let skipped = 0
  let errors = 0

  try {
    // Sync transfers
    const transfers = await getAllTransfers(wiseApiToken, wiseProfileId)

    for (const transfer of transfers) {
      try {
        // Check if already exists
        const exists = await query(
          'SELECT id FROM transactions WHERE wise_transaction_id=$1',
          [String(transfer.id)]
        )
        if (exists.rows[0]) { skipped++; continue }

        const classification = classifyWiseTransaction(transfer)
        const txDate = new Date(transfer.date)

        let category = classification.category
        let categorizedBy: string = 'rule'

        if (classification.affectsBalance && !classification.internalType) {
          const result = await categorizeTransaction(
            classification.merchantName,
            transfer.amount.value,
            transfer.amount.currency,
            geminiApiKey
          )
          category = result.category
          categorizedBy = result.source
        }

        const { amountEur, exchangeRate } = await convertTransactionToEur(
          transfer.amount.value,
          transfer.amount.currency,
          txDate
        )

        await query(
          `INSERT INTO transactions
           (wise_transaction_id, source, profile_id, merchant_name, amount, currency,
            amount_eur, exchange_rate, date, category, categorized_by, type,
            affects_balance, raw_data)
           VALUES ($1,'wise',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
           ON CONFLICT (wise_transaction_id) DO NOTHING`,
          [
            String(transfer.id), wiseProfileId, classification.merchantName,
            transfer.amount.value, transfer.amount.currency,
            amountEur, exchangeRate, transfer.date,
            category, categorizedBy, transfer.type,
            classification.affectsBalance, JSON.stringify(transfer),
          ]
        )
        synced++
      } catch {
        errors++
      }
    }

    // Sync balances
    const balances = await getBalances(wiseApiToken, wiseProfileId)
    for (const balance of balances) {
      await query(
        `INSERT INTO balances (currency, amount, source, updated_at)
         VALUES ($1,$2,'wise',NOW())
         ON CONFLICT (currency) DO UPDATE SET amount=$2, updated_at=NOW()`,
        [balance.currency, balance.amount.value]
      )
    }

    await query('UPDATE settings SET last_sync_at=NOW()')

    return NextResponse.json({ synced, skipped, errors })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
