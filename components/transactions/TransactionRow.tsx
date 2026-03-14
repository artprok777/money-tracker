'use client'
import { useState } from 'react'
import { Transaction, Category } from '@/types'
import { formatCurrency, formatDate } from '@/lib/utils'
import { CategoryPicker } from './CategoryPicker'
import { mutate } from 'swr'

interface Props {
  transaction: Transaction
  categories: Category[]
}

export function TransactionRow({ transaction: tx, categories }: Props) {
  const [editing, setEditing] = useState(false)
  const cat = categories.find(c => c.key === tx.category)
  const isInternal = !tx.affects_balance

  async function changeCategory(newCategory: string) {
    await fetch(`/api/transactions/${tx.id}/category`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category: newCategory }),
    })
    mutate(key => typeof key === 'string' && key.startsWith('/api/transactions'), undefined, { revalidate: true })
    setEditing(false)
  }

  return (
    <div className={`flex items-center gap-3 px-4 py-3 ${isInternal ? 'opacity-60' : ''}`}>
      <button onClick={() => setEditing(!editing)} className="text-xl w-8 text-center hover:scale-110 transition-transform">
        {cat?.emoji ?? '❓'}
      </button>
      <div className="flex-1 min-w-0">
        {editing ? (
          <CategoryPicker value={tx.category} onChange={changeCategory} categories={categories} />
        ) : (
          <>
            <p className="text-sm truncate text-slate-100">
              {tx.merchant_name ?? tx.description ?? 'Невідомо'}
              {tx.source === 'manual' && <span className="ml-1 text-slate-500 text-xs">✎</span>}
              {isInternal && <span className="ml-1 text-slate-500 text-xs">🔄</span>}
            </p>
            <p className="text-xs text-slate-400">{formatDate(tx.date)} · {cat?.label ?? tx.category}</p>
            {tx.notes && <p className="text-xs text-slate-500 italic truncate">{tx.notes}</p>}
          </>
        )}
      </div>
      <div className="text-right shrink-0">
        <p className={`text-sm font-medium ${tx.amount < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
          {formatCurrency(tx.amount, tx.currency)}
        </p>
        {tx.currency !== 'EUR' && tx.amount_eur && (
          <p className="text-xs text-slate-500">≈ {formatCurrency(tx.amount_eur, 'EUR')}</p>
        )}
      </div>
    </div>
  )
}
