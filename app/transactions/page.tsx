'use client'
import { useState } from 'react'
import { useTransactions } from '@/hooks/useTransactions'
import { useCategories } from '@/hooks/useCategories'
import { TransactionRow } from '@/components/transactions/TransactionRow'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AddTransactionModal } from '@/components/transactions/AddTransactionModal'
import { Plus } from 'lucide-react'

export default function TransactionsPage() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [page, setPage] = useState(1)
  const [addOpen, setAddOpen] = useState(false)
  const { data: categories = [] } = useCategories()
  const { data, isLoading } = useTransactions({ search, category, page, limit: 50 })

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold">Транзакції</h1>
        <button onClick={() => setAddOpen(true)} className="p-2 bg-cyan-400 rounded-full text-slate-900">
          <Plus size={18} />
        </button>
      </div>

      <Input value={search} onChange={e => { setSearch(e.target.value); setPage(1) }}
        placeholder="Пошук мерчанта..." className="bg-slate-800 border-slate-700" />

      <div className="flex gap-2 overflow-x-auto pb-1">
        <button onClick={() => setCategory('all')}
          className={`px-3 py-1 rounded-full text-xs whitespace-nowrap ${category === 'all' ? 'bg-cyan-400 text-slate-900' : 'bg-slate-800 text-slate-400'}`}>
          Всі
        </button>
        {categories.filter(c => !['internal_conversion', 'internal_savings', 'refund'].includes(c.key)).map(c => (
          <button key={c.key} onClick={() => setCategory(c.key)}
            className={`px-3 py-1 rounded-full text-xs whitespace-nowrap ${category === c.key ? 'bg-cyan-400 text-slate-900' : 'bg-slate-800 text-slate-400'}`}>
            {c.emoji} {c.label}
          </button>
        ))}
      </div>

      <div className="bg-slate-800 rounded-xl divide-y divide-slate-700 overflow-hidden">
        {isLoading ? (
          Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3">
              <Skeleton className="w-8 h-8 rounded-full bg-slate-700" />
              <div className="flex-1 space-y-1">
                <Skeleton className="h-3 w-40 bg-slate-700" />
                <Skeleton className="h-2 w-24 bg-slate-700" />
              </div>
              <Skeleton className="h-3 w-16 bg-slate-700" />
            </div>
          ))
        ) : data?.data.map(tx => (
          <TransactionRow key={tx.id} transaction={tx} categories={categories} />
        ))}
      </div>

      {data && data.totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setPage(p => p - 1)} disabled={page === 1}
            className="border-slate-700 text-slate-400">Попередня</Button>
          <span className="text-xs text-slate-400 self-center">{page} / {data.totalPages}</span>
          <Button variant="outline" size="sm" onClick={() => setPage(p => p + 1)} disabled={page === data.totalPages}
            className="border-slate-700 text-slate-400">Наступна</Button>
        </div>
      )}

      <AddTransactionModal open={addOpen} onClose={() => setAddOpen(false)} />
    </div>
  )
}
