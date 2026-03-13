export interface WiseRawTransaction {
  id: number
  type: string
  date: string
  amount: { value: number; currency: string }
  details: {
    type: string
    description?: string
    targetAccount?: { type: string }
    [key: string]: unknown
  }
  [key: string]: unknown
}

export interface ClassificationResult {
  affectsBalance: boolean
  internalType: 'internal_conversion' | 'internal_savings' | null
  category: string | null  // null = needs categorization
  merchantName: string
}

const INTERNAL_DETAIL_TYPES = new Set(['CONVERSION', 'CONVERSION_DEBIT', 'CONVERSION_CREDIT'])
const SAVINGS_DETAIL_TYPES = new Set(['MONEY_ADDED', 'JAR_CREDIT', 'JAR_DEBIT'])

export function classifyWiseTransaction(raw: WiseRawTransaction): ClassificationResult {
  const detailType = raw.details.type?.toUpperCase() ?? ''
  const targetAccountType = raw.details.targetAccount?.type?.toUpperCase()

  // Conversion between own currency accounts
  if (INTERNAL_DETAIL_TYPES.has(detailType)) {
    return {
      affectsBalance: false,
      internalType: 'internal_conversion',
      category: 'internal_conversion',
      merchantName: raw.details.description ?? 'Конвертація',
    }
  }

  // Transfer to savings jar
  if (SAVINGS_DETAIL_TYPES.has(detailType) || targetAccountType === 'JAR') {
    return {
      affectsBalance: false,
      internalType: 'internal_savings',
      category: 'internal_savings',
      merchantName: raw.details.description ?? 'Накопичення',
    }
  }

  // All other transfers (to external accounts) and purchases
  return {
    affectsBalance: true,
    internalType: null,
    category: null, // will be determined by categorization service
    merchantName: raw.details.description ?? 'Невідомо',
  }
}
