import useSWR from 'swr'
import { Category } from '@/types'

const fetcher = (url: string) => fetch(url).then(r => r.json())

export function useCategories() {
  return useSWR<Category[]>('/api/categories', fetcher)
}
