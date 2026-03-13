// __tests__/lib/crypto.test.ts
process.env.ENCRYPTION_KEY = 'a'.repeat(64) // 32 bytes hex

import { encrypt, decrypt } from '@/lib/crypto'

describe('crypto', () => {
  it('round-trips a string', async () => {
    const original = 'T-my-wise-token-123'
    const encrypted = await encrypt(original)
    expect(encrypted).not.toBe(original)
    const decrypted = await decrypt(encrypted)
    expect(decrypted).toBe(original)
  })

  it('produces different ciphertext each time', async () => {
    const a = await encrypt('same')
    const b = await encrypt('same')
    expect(a).not.toBe(b)
  })

  it('throws on tampered data', async () => {
    const encrypted = await encrypt('hello')
    await expect(decrypt(encrypted + 'x')).rejects.toThrow()
  })
})
