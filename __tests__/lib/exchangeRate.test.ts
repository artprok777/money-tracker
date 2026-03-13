import { parseECBResponse, convertToEur } from '@/lib/exchangeRate'

describe('parseECBResponse', () => {
  it('extracts rate from ECB JSON response', () => {
    const mockResponse = {
      dataSets: [{ series: { '0:0:0:0:0': { observations: { '0': [1.0812] } } } }],
      structure: { dimensions: { observation: [{ values: [{ id: '2024-01-15' }] }] } },
    }
    const rate = parseECBResponse(mockResponse)
    expect(rate).toBeCloseTo(1.0812)
  })
})

describe('convertToEur', () => {
  it('returns amount unchanged for EUR', () => {
    expect(convertToEur(100, 'EUR', 1)).toBe(100)
  })

  it('converts USD to EUR', () => {
    expect(convertToEur(100, 'USD', 1.08)).toBeCloseTo(92.59, 1)
  })
})
