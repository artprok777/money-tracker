// Wise Personal API client

const WISE_BASE = 'https://api.transferwise.com'

interface WiseProfile {
  id: number
  type: 'personal' | 'business'
}

interface WiseBalance {
  id: number
  currency: string
  amount: { value: number; currency: string }
}

async function wiseRequest<T>(token: string, path: string): Promise<T> {
  const res = await fetch(`${WISE_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Wise API ${res.status}: ${text}`)
  }
  return res.json()
}

export async function getProfiles(token: string): Promise<WiseProfile[]> {
  return wiseRequest<WiseProfile[]>(token, '/v1/profiles')
}

export async function getBalances(token: string, profileId: string): Promise<WiseBalance[]> {
  const accounts = await wiseRequest<Array<{ balances: WiseBalance[] }>>(
    token,
    `/v4/profiles/${profileId}/multi-currency-account`
  )
  return accounts.flatMap(a => a.balances ?? [])
}

export interface WiseTransfer {
  id: number
  type: string
  date: string
  amount: { value: number; currency: string }
  totalFees?: { value: number; currency: string }
  details: {
    type: string
    description?: string
    targetAccount?: { type: string }
    [key: string]: unknown
  }
  runningBalance?: { value: number; currency: string }
  [key: string]: unknown
}

export async function getTransfers(
  token: string,
  profileId: string,
  options: { limit?: number; offset?: number } = {}
): Promise<WiseTransfer[]> {
  const params = new URLSearchParams({
    limit: String(options.limit ?? 100),
    offset: String(options.offset ?? 0),
  })
  return wiseRequest<WiseTransfer[]>(
    token,
    `/v3/profiles/${profileId}/transfers?${params}`
  )
}

export async function getAllTransfers(token: string, profileId: string): Promise<WiseTransfer[]> {
  const all: WiseTransfer[] = []
  let offset = 0
  const limit = 100

  while (true) {
    const batch = await getTransfers(token, profileId, { limit, offset })
    all.push(...batch)
    if (batch.length < limit) break
    offset += limit
    // Rate limit courtesy pause
    await new Promise(r => setTimeout(r, 300))
  }

  return all
}
