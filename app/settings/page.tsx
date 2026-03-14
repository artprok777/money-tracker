'use client'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'

interface SettingsStatus {
  hasWiseToken: boolean
  hasGeminiKey: boolean
  baseCurrency: string
  lastSyncAt: string | null
  profileId: string | null
}

export default function SettingsPage() {
  const [status, setStatus] = useState<SettingsStatus | null>(null)
  const [wiseToken, setWiseToken] = useState('')
  const [geminiKey, setGeminiKey] = useState('')
  const [webhookSecret, setWebhookSecret] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    fetch('/api/settings').then(r => r.json()).then(setStatus)
  }, [])

  async function save() {
    setSaving(true)
    const body: Record<string, string> = {}
    if (wiseToken) body.wiseApiToken = wiseToken
    if (geminiKey) body.geminiApiKey = geminiKey
    if (webhookSecret) body.webhookSecret = webhookSecret

    await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

    const newStatus = await fetch('/api/settings').then(r => r.json())
    setStatus(newStatus)
    setWiseToken(''); setGeminiKey(''); setWebhookSecret('')
    setSaving(false); setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  async function runSync() {
    setSaving(true)
    const res = await fetch('/api/wise/sync', { method: 'POST' })
    const data = await res.json()
    alert(`Синхронізовано: ${data.synced} нових, пропущено: ${data.skipped}, помилок: ${data.errors}`)
    setSaving(false)
  }

  const webhookUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/webhooks/wise`

  return (
    <div className="p-4 space-y-6">
      <h1 className="text-xl font-bold">Налаштування</h1>

      {/* Wise */}
      <div className="bg-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex justify-between items-center">
          <h2 className="font-medium">Wise API</h2>
          <Badge variant={status?.hasWiseToken ? 'default' : 'secondary'} className={status?.hasWiseToken ? 'bg-emerald-500/20 text-emerald-400' : ''}>
            {status?.hasWiseToken ? '✓ Підключено' : 'Не підключено'}
          </Badge>
        </div>
        {status?.lastSyncAt && (
          <p className="text-xs text-slate-400">Остання синхронізація: {new Date(status.lastSyncAt).toLocaleString('uk-UA')}</p>
        )}
        <div>
          <Label className="text-xs text-slate-400">Wise Personal API Token</Label>
          <Input value={wiseToken} onChange={e => setWiseToken(e.target.value)}
            type="password" placeholder={status?.hasWiseToken ? '••••••••' : 'T-...'}
            className="bg-slate-700 border-slate-600 mt-1" />
        </div>
        <div>
          <Label className="text-xs text-slate-400">Webhook Secret (опціонально)</Label>
          <Input value={webhookSecret} onChange={e => setWebhookSecret(e.target.value)}
            type="password" placeholder={status?.hasWiseToken ? '••••••••' : 'Секрет від Wise webhooks'}
            className="bg-slate-700 border-slate-600 mt-1" />
          <p className="text-xs text-slate-500 mt-1">Webhook URL: <code className="text-cyan-400">{webhookUrl}</code></p>
        </div>
        {status?.hasWiseToken && (
          <Button onClick={runSync} disabled={saving} variant="outline" size="sm" className="border-slate-600 text-slate-300">
            🔄 Синхронізувати зараз
          </Button>
        )}
      </div>

      {/* Gemini */}
      <div className="bg-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex justify-between items-center">
          <h2 className="font-medium">Gemini API (категоризація)</h2>
          <Badge variant={status?.hasGeminiKey ? 'default' : 'secondary'} className={status?.hasGeminiKey ? 'bg-emerald-500/20 text-emerald-400' : ''}>
            {status?.hasGeminiKey ? '✓ Підключено' : 'Не підключено'}
          </Badge>
        </div>
        <div>
          <Label className="text-xs text-slate-400">Gemini API Key (безкоштовний tier)</Label>
          <Input value={geminiKey} onChange={e => setGeminiKey(e.target.value)}
            type="password" placeholder={status?.hasGeminiKey ? '••••••••' : 'AIza...'}
            className="bg-slate-700 border-slate-600 mt-1" />
          <p className="text-xs text-slate-500 mt-1">Отримати безкоштовно: aistudio.google.com</p>
        </div>
      </div>

      <Button onClick={save} disabled={saving || (!wiseToken && !geminiKey && !webhookSecret)}
        className="w-full bg-cyan-500 hover:bg-cyan-400 text-slate-900 font-medium">
        {saving ? 'Збереження...' : saved ? '✓ Збережено' : 'Зберегти'}
      </Button>
    </div>
  )
}
