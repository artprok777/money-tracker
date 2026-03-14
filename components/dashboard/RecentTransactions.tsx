import Link from 'next/link'
import { Transaction, Category } from '@/types'
import { formatCurrency, formatDateShort } from '@/lib/utils'

interface Props {
  transactions: Transaction[]
  categories: Category[]
}

export function RecentTransactions({ transactions, categories }: Props) {
  const catMap = Object.fromEntries(categories.map(c => [c.key, c]))

  return (
    <div className="bg-slate-800 rounded-xl overflow-hidden">
      <div className="flex justify-between items-center p-4 pb-2">
        <p className="text-sm font-medium text-slate-300">Останні транзакції</p>
        <Link href="/transactions" className="text-xs text-cyan-400">Всі →</Link>
      </div>
      <div className="divide-y divide-slate-700">
        {transactions.map(tx => {
          const cat = catMap[tx.category]
          const isInternal = !tx.affects_balance
          return (
            <div key={tx.id} className="flex items-center gap-3 px-4 py-3">
              <span className="text-xl w-8 text-center">{cat?.emoji ?? '❓'}</span>
              <div className="flex-1 min-w-0">
                <p className={`text-sm truncate ${isInternal ? 'text-slate-500 italic' : 'text-slate-100'}`}>
                  {tx.merchant_name ?? tx.description ?? 'Невідомо'}
                  {tx.source === 'manual' && <span className="ml-1 text-slate-500 text-xs">✎</span>}
                </p>
                <p className="text-xs text-slate-400">{formatDateShort(tx.date)}</p>
              </div>
              <div className="text-right">
                <p className={`text-sm font-medium ${tx.amount < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                  {formatCurrency(tx.amount, tx.currency)}
                </p>
                {tx.currency !== 'EUR' && tx.amount_eur && (
                  <p className="text-xs text-slate-500">≈ {formatCurrency(tx.amount_eur, 'EUR')}</p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
