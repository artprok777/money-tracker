import { GoogleGenerativeAI } from '@google/generative-ai'
import { CategoryKey } from '@/types'

const VALID_CATEGORIES = new Set<CategoryKey>([
  'food', 'transport', 'housing', 'health', 'entertainment',
  'shopping', 'travel', 'utilities', 'subscriptions', 'transfer', 'other',
])

export async function categorizeMerchant(
  apiKey: string,
  merchantName: string,
  amount: number,
  currency: string
): Promise<CategoryKey> {
  const genAI = new GoogleGenerativeAI(apiKey)
  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' })

  const prompt = `Categorize this merchant for personal expense tracking.
Merchant: "${merchantName.replace(/"/g, '')}", Amount: ${Math.abs(amount)} ${currency}
Categories (reply with ONLY one of these exact keys, nothing else):
food, transport, housing, health, entertainment, shopping, travel, utilities, subscriptions, transfer, other`

  const result = await model.generateContent(prompt)
  const text = result.response.text().trim().toLowerCase()

  return VALID_CATEGORIES.has(text as CategoryKey) ? (text as CategoryKey) : 'other'
}
