// __tests__/lib/categorize.test.ts
jest.mock('@/lib/db')
jest.mock('@/lib/gemini')

import { query } from '@/lib/db'
import { categorizeMerchant } from '@/lib/gemini'
import { categorizeTransaction, updateMerchantCategory } from '@/lib/categorize'

const mockQuery = query as jest.MockedFunction<typeof query>
const mockGemini = categorizeMerchant as jest.MockedFunction<typeof categorizeMerchant>

describe('categorizeTransaction', () => {
  beforeEach(() => jest.clearAllMocks())

  it('returns cached category when found', async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ category: 'food', manually_set: false }], rowCount: 1 })
    mockQuery.mockResolvedValueOnce({ rows: [], rowCount: 0 }) // use_count update

    const result = await categorizeTransaction('mcdonalds', -8.5, 'EUR', null)
    expect(result.category).toBe('food')
    expect(result.source).toBe('cache')
    expect(mockGemini).not.toHaveBeenCalled()
  })

  it('calls gemini when not cached', async () => {
    mockQuery.mockResolvedValueOnce({ rows: [], rowCount: 0 })  // cache miss
    mockQuery.mockResolvedValueOnce({ rows: [], rowCount: 0 })  // insert cache
    mockGemini.mockResolvedValueOnce('food')

    const result = await categorizeTransaction('subway', -5.0, 'EUR', 'gemini-key')
    expect(result.category).toBe('food')
    expect(result.source).toBe('gemini')
  })

  it('falls back to other when gemini unavailable', async () => {
    mockQuery.mockResolvedValueOnce({ rows: [], rowCount: 0 })
    mockGemini.mockRejectedValueOnce(new Error('API error'))

    const result = await categorizeTransaction('unknown', -10, 'EUR', 'key')
    expect(result.category).toBe('other')
    expect(result.source).toBe('fallback')
  })
})
