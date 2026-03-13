// __tests__/lib/wiseClassifier.test.ts
import { classifyWiseTransaction } from '@/lib/wiseClassifier'

const base = {
  id: 1, type: 'DEBIT', date: '2024-01-15T10:00:00Z',
  amount: { value: -8.5, currency: 'EUR' },
  details: { type: 'CARD', description: "McDonald's Frankfurt" },
}

describe('classifyWiseTransaction', () => {
  it('classifies POS purchase as normal', () => {
    const result = classifyWiseTransaction({ ...base, details: { type: 'CARD', description: "McDonald's" } })
    expect(result.affectsBalance).toBe(true)
    expect(result.internalType).toBeNull()
  })

  it('classifies conversion as internal', () => {
    const conv = { ...base, type: 'CREDIT', details: { type: 'CONVERSION', description: 'Converted USD to EUR' } }
    const result = classifyWiseTransaction(conv)
    expect(result.affectsBalance).toBe(false)
    expect(result.internalType).toBe('internal_conversion')
  })

  it('classifies jar transfer as internal savings', () => {
    const jar = { ...base, details: { type: 'MONEY_ADDED', description: 'Taxes jar', targetAccount: { type: 'JAR' } } }
    const result = classifyWiseTransaction(jar)
    expect(result.affectsBalance).toBe(false)
    expect(result.internalType).toBe('internal_savings')
  })

  it('classifies external transfer as affecting balance', () => {
    const ext = { ...base, details: { type: 'TRANSFER', description: 'To Monobank', targetAccount: { type: 'EXTERNAL' } } }
    const result = classifyWiseTransaction(ext)
    expect(result.affectsBalance).toBe(true)
    expect(result.internalType).toBeNull()
  })
})
