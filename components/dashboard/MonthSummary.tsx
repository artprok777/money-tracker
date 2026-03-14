import { formatCurrency } from '@/lib/utils'

interface Props {
  current: number
  previous: number
  percentChange: number
}

export function MonthSummary({ current, previous, percentChange }: Props) {
  const isUp = percentChange > 0
  return (
    <div className="bg-slate-800 rounded-xl p-4">
      <p className="text-xs text-slate-400 mb-1">Витрати цього місяця</p>
      <p className="text-3xl font-bold text-red-400">{formatCurrency(current, 'EUR')}</p>
      <div className="flex items-center gap-2 mt-2">
        <span className="text-xs text-slate-400">Минулий місяць: {formatCurrency(previous, 'EUR')}</span>
        <span className={`text-xs font-medium ${isUp ? 'text-red-400' : 'text-emerald-400'}`}>
          {isUp ? '▲' : '▼'} {Math.abs(percentChange).toFixed(1)}%
        </span>
      </div>
    </div>
  )
}
