import useSWR from 'swr'
import { AnalyticsData } from '@/types'

const fetcher = (url: string) => fetch(url).then(r => r.json())

export function useAnalytics(month?: string) {
  const url = `/api/analytics${month ? `?month=${month}` : ''}`
  return useSWR<AnalyticsData>(url, fetcher)
}
