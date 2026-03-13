import useSWR from 'swr'
import { PaginatedResponse, Transaction } from '@/types'

const fetcher = (url: string) => fetch(url).then(r => r.json())

export function useTransactions(params: Record<string, string | number> = {}) {
  const query = new URLSearchParams(params as Record<string, string>).toString()
  return useSWR<PaginatedResponse<Transaction>>(`/api/transactions?${query}`, fetcher)
}

export function useRecentTransactions(limit = 10) {
  return useSWR<PaginatedResponse<Transaction>>(`/api/transactions?limit=${limit}`, fetcher)
}
