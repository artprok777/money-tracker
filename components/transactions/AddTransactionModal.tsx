'use client'
import { useState } from 'react'
import { mutate } from 'swr'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { CategoryPicker } from './CategoryPicker'
import { useCategories } from '@/hooks/useCategories'

interface Props { open: boolean; onClose: () => void }

export function AddTransactionModal({ open, onClose }: Props) {
  const { data: categories = [] } = useCategories()
  const [form, setForm] = useState({
    amount: '', currency: 'EUR', description: '', category: '', notes: '', date: '', type: 'expense' as 'expense' | 'income',
  })
  const [loading, setLoading] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.amount || !form.description) return
    setLoading(true)
    try {
      await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: parseFloat(form.amount),
          currency: form.currency,
          description: form.description,
          category: form.category || undefined,
          notes: form.notes || undefined,
          date: form.date || undefined,
          type: form.type,
        }),
      })
      mutate(key => typeof key === 'string' && key.startsWith('/api/transactions'), undefined, { revalidate: true })
      onClose()
      setForm({ amount: '', currency: 'EUR', description: '', category: '', notes: '', date: '', type: 'expense' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-slate-800 border-slate-700 text-slate-100">
        <DialogHeader>
          <DialogTitle>Додати транзакцію</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="flex gap-2">
            <button type="button" onClick={() => setForm(f => ({ ...f, type: 'expense' }))}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors
                ${form.type === 'expense' ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-slate-700 text-slate-400'}`}>
              Витрата
            </button>
            <button type="button" onClick={() => setForm(f => ({ ...f, type: 'income' }))}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors
                ${form.type === 'income' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-slate-700 text-slate-400'}`}>
              Надходження
            </button>
          </div>

          <div className="flex gap-2">
            <div className="flex-1">
              <Label className="text-slate-400 text-xs">Сума</Label>
              <Input value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
                type="number" step="0.01" placeholder="0.00" required
                className="bg-slate-700 border-slate-600 text-lg font-medium" />
            </div>
            <div className="w-24">
              <Label className="text-slate-400 text-xs">Валюта</Label>
              <Select value={form.currency} onValueChange={v => setForm(f => ({ ...f, currency: v ?? f.currency }))}>
                <SelectTrigger className="bg-slate-700 border-slate-600">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700">
                  {['EUR', 'USD', 'UAH', 'GBP', 'PLN'].map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label className="text-slate-400 text-xs">Опис / Мерчант</Label>
            <Input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder="McDonald's, готівка, оренда..." required
              className="bg-slate-700 border-slate-600" />
          </div>

          <div>
            <Label className="text-slate-400 text-xs">Категорія (або авто)</Label>
            <CategoryPicker value={form.category} onChange={v => setForm(f => ({ ...f, category: v }))} categories={categories} />
          </div>

          <div>
            <Label className="text-slate-400 text-xs">Дата (необов&apos;язково)</Label>
            <Input value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
              type="date" className="bg-slate-700 border-slate-600" />
          </div>

          <div>
            <Label className="text-slate-400 text-xs">Нотатка (необов&apos;язково)</Label>
            <Input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              placeholder="Обід з клієнтом, відшкодується..."
              className="bg-slate-700 border-slate-600" />
          </div>

          <Button type="submit" disabled={loading} className="w-full bg-cyan-500 hover:bg-cyan-400 text-slate-900 font-medium">
            {loading ? 'Збереження...' : 'Додати'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
