import { query } from '@/lib/db'

export async function detectAndLinkRefund(
  merchantName: string,
  amount: number,
  currency: string,
  date: Date
): Promise<string | null> {
  // If positive amount (refund), find original negative transaction
  if (amount <= 0) return null

  const sevenDaysAgo = new Date(date)
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

  const result = await query<{ id: string }>(
    `SELECT id FROM transactions
     WHERE merchant_name ILIKE $1
       AND currency=$2
       AND amount=-$3
       AND date BETWEEN $4 AND $5
       AND status='completed'
     ORDER BY date DESC LIMIT 1`,
    [merchantName, currency, amount, sevenDaysAgo.toISOString(), date.toISOString()]
  )

  if (result.rows[0]) {
    const originalId = result.rows[0].id
    await query(
      "UPDATE transactions SET status='refunded', refunded_by=$1 WHERE id=$2",
      [originalId, originalId]
    )
    return originalId
  }

  return null
}
