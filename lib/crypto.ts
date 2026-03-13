import { createCipheriv, createDecipheriv, randomBytes } from 'crypto'

function getKey(): Buffer {
  const hex = process.env.ENCRYPTION_KEY
  if (!hex || hex.length !== 64) throw new Error('ENCRYPTION_KEY must be 64 hex chars (32 bytes)')
  return Buffer.from(hex, 'hex')
}

export async function encrypt(plaintext: string): Promise<string> {
  const key = getKey()
  const iv = randomBytes(12) // 96-bit IV for GCM
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  // Format: iv(12) + tag(16) + ciphertext — all base64
  return Buffer.concat([iv, tag, encrypted]).toString('base64')
}

export async function decrypt(ciphertext: string): Promise<string> {
  const key = getKey()
  // Validate base64 format - must be valid base64 characters only
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(ciphertext)) {
    throw new Error('Invalid base64 format')
  }
  // Base64 length must be multiple of 4
  if (ciphertext.length % 4 !== 0) {
    throw new Error('Invalid base64: length must be multiple of 4')
  }
  let buf: Buffer
  try {
    buf = Buffer.from(ciphertext, 'base64')
  } catch {
    throw new Error('Invalid base64 input')
  }
  if (buf.length < 28) throw new Error('Invalid ciphertext: too short')
  const iv = buf.subarray(0, 12)
  const tag = buf.subarray(12, 28)
  const encrypted = buf.subarray(28)
  const decipher = createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(tag)
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()])
  return decrypted.toString('utf8')
}
