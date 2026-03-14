'use client'
import { useAnalytics } from '@/hooks/useAnalytics'
import { CategoryPieChart } from '@/components/analytics/CategoryPieChart'
import { MonthlyBarChart } from '@/components/analytics/MonthlyBarChart'
import { formatCurrency } from '@/lib/utils'

export default function AnalyticsPage() {
  const { data, isLoading } = useAnalytics()

  if (isLoading) return <div className="p-4 text-slate-400 text-center pt-20">Завантаження...</div>
  if (!data) return null

  return (
    <div className="p-4 space-y-4">
      <h1 className="text-xl font-bold">Аналітика</h1>

      <CategoryPieChart data={data.byCategory} />
      <MonthlyBarChart data={data.byMonth} />

      <div className="bg-slate-800 rounded-xl p-4">
        <p className="text-sm font-medium text-slate-300 mb-3">Топ-5 мерчантів</p>
        <div className="space-y-2">
          {data.topMerchants.map((m, i) => (
            <div key={i} className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 w-4">{i + 1}</span>
                <span className="text-sm text-slate-200 truncate max-w-[180px]">{m.name}</span>
                <span className="text-xs text-slate-500">×{m.count}</span>
              </div>
              <span className="text-sm text-red-400 font-medium">{formatCurrency(m.amount, 'EUR')}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
