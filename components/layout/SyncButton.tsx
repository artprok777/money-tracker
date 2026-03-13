'use client'
import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { mutate } from 'swr'

export function SyncButton() {
  const [loading, setLoading] = useState(false)
  const [lastResult, setLastResult] = useState<string | null>(null)

  async function sync() {
    setLoading(true)
    try {
      const res = await fetch('/api/wise/sync', { method: 'POST' })
      const data = await res.json()
      setLastResult(`+${data.synced}`)
      mutate(key => typeof key === 'string', undefined, { revalidate: true })
    } finally {
      setLoading(false)
      setTimeout(() => setLastResult(null), 3000)
    }
  }

  return (
    <button onClick={sync} disabled={loading}
      className="flex items-center gap-1 text-xs text-slate-400 hover:text-cyan-400 transition-colors">
      <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
      {lastResult ?? 'Sync'}
    </button>
  )
}
