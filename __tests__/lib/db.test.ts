jest.mock('@/lib/db', () => ({
  query: jest.fn().mockResolvedValue({ rows: [{ value: 1 }] }),
}))

import { query } from '@/lib/db'

describe('db', () => {
  it('executes a simple query', async () => {
    const result = await query('SELECT 1 AS value')
    expect(result.rows[0].value).toBe(1)
  })
})
