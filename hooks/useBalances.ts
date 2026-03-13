import useSWR from 'swr'
import { Balance } from '@/types'

const fetcher = (url: string) => fetch(url).then(r => r.json())

export function useBalances() {
  return useSWR<{ balances: Balance[]; lastUpdated: string | null }>('/api/balances', fetcher, {
    refreshInterval: 5 * 60 * 1000,
  })
}
