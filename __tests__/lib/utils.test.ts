import { formatCurrency, formatDate, normalizeMerchantName } from '@/lib/utils'

describe('formatCurrency', () => {
  it('formats EUR', () => expect(formatCurrency(8.5, 'EUR')).toBe('€ 8.50'))
  it('formats USD', () => expect(formatCurrency(200, 'USD')).toBe('$ 200.00'))
  it('formats UAH', () => expect(formatCurrency(1200.5, 'UAH')).toBe('₴ 1,200.50'))
  it('formats negative', () => expect(formatCurrency(-8.5, 'EUR')).toBe('-€ 8.50'))
})

describe('normalizeMerchantName', () => {
  it('lowercases and trims', () => expect(normalizeMerchantName("  McDonald's  ")).toBe("mcdonald's"))
  it('handles empty', () => expect(normalizeMerchantName('')).toBe(''))
})
