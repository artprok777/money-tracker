export const dynamic = 'force-dynamic'
import { NextResponse } from 'next/server'
import { createHmac } from 'crypto'
import { getDecryptedSettings } from '@/lib/settings'
import { classifyWiseTransaction, WiseRawTransaction } from '@/lib/wiseClassifier'
import { categorizeTransaction } from '@/lib/categorize'
import { convertTransactionToEur } from '@/lib/exchangeRate'
import { detectAndLinkRefund } from '@/lib/refundDetector'
import { query } from '@/lib/db'

export async function POST(req: Request) {
  const body = await req.text()

  // Verify HMAC signature
  const signature = req.headers.get('X-Signature-SHA256')
  const settings = await getDecryptedSettings()

  if (settings?.webhookSecret && signature) {
    const expected = createHmac('sha256', settings.webhookSecret)
      .update(body)
      .digest('hex')
    if (signature !== expected) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }
  }

  const payload = JSON.parse(body)

  // Only process transfer events
  if (!payload.data?.resource?.type?.includes('transfer') && payload.event_type !== 'transfers#state-change') {
    return NextResponse.json({ ok: true })
  }

  const transfer = payload.data as WiseRawTransaction
  if (!transfer?.id) return NextResponse.json({ ok: true })

  // Process async-ly (don't block response)
  processWebhookTransfer(transfer, settings).catch(console.error)

  return NextResponse.json({ ok: true })
}

async function processWebhookTransfer(
  transfer: WiseRawTransaction,
  settings: Awaited<ReturnType<typeof getDecryptedSettings>>
) {
  if (!settings) return

  const exists = await query('SELECT id FROM transactions WHERE wise_transaction_id=$1', [String(transfer.id)])
  if (exists.rows[0]) return

  const classification = classifyWiseTransaction(transfer)
  const txDate = new Date(transfer.date)

  let category = classification.category ?? 'other'
  let categorizedBy = 'rule'

  if (classification.affectsBalance && !classification.internalType) {
    const result = await categorizeTransaction(
      classification.merchantName, transfer.amount.value, transfer.amount.currency, settings.geminiApiKey
    )
    category = result.category
    categorizedBy = result.source
  }

  const { amountEur, exchangeRate } = await convertTransactionToEur(
    transfer.amount.value, transfer.amount.currency, txDate
  )

  // Check for refund
  let status = 'completed'
  if (transfer.amount.value > 0) {
    const originalId = await detectAndLinkRefund(
      classification.merchantName, transfer.amount.value, transfer.amount.currency, txDate
    )
    if (originalId) {
      status = 'refund'
      category = 'refund'
    }
  }

  await query(
    `INSERT INTO transactions
     (wise_transaction_id, source, profile_id, merchant_name, amount, currency,
      amount_eur, exchange_rate, date, category, categorized_by, type, affects_balance, status, raw_data)
     VALUES ($1,'wise',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
     ON CONFLICT (wise_transaction_id) DO NOTHING`,
    [
      String(transfer.id), settings.wiseProfileId, classification.merchantName,
      transfer.amount.value, transfer.amount.currency, amountEur, exchangeRate,
      transfer.date, category, categorizedBy, transfer.type,
      classification.affectsBalance, status, JSON.stringify(transfer),
    ]
  )
}
