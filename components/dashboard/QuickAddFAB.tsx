'use client'
import { useState } from 'react'
import { Plus } from 'lucide-react'
import { AddTransactionModal } from '@/components/transactions/AddTransactionModal'

export function QuickAddFAB() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}
        className="fixed bottom-20 right-4 w-14 h-14 bg-cyan-400 rounded-full flex items-center justify-center shadow-lg hover:bg-cyan-300 transition-colors z-40">
        <Plus size={24} className="text-slate-900" />
      </button>
      <AddTransactionModal open={open} onClose={() => setOpen(false)} />
    </>
  )
}
