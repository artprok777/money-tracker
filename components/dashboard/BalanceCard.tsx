import { Balance } from '@/types'
import { formatCurrency } from '@/lib/utils'

export function BalanceCard({ balance }: { balance: Balance }) {
  return (
    <div className="bg-slate-800 rounded-xl p-4 flex flex-col gap-1">
      <span className="text-xs text-slate-400 font-medium">{balance.currency}</span>
      <span className="text-xl font-bold text-slate-100">
        {formatCurrency(balance.amount, balance.currency)}
      </span>
    </div>
  )
}

export function BalanceCardSkeleton() {
  return (
    <div className="bg-slate-800 rounded-xl p-4 flex flex-col gap-1 animate-pulse">
      <div className="h-3 w-8 bg-slate-700 rounded" />
      <div className="h-6 w-24 bg-slate-700 rounded" />
    </div>
  )
}
