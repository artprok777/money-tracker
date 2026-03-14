'use client'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { formatCurrency } from '@/lib/utils'

interface Props {
  data: { month: string; amount: number }[]
}

export function MonthlyBarChart({ data }: Props) {
  return (
    <div className="bg-slate-800 rounded-xl p-4">
      <p className="text-sm font-medium text-slate-300 mb-3">Порівняння по місяцях</p>
      <ResponsiveContainer width="100%" height={180}>
        <BarChart data={data}>
          <XAxis dataKey="month" tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis hide />
          <Tooltip
            contentStyle={{ background: '#1e293b', border: 'none', borderRadius: 8 }}
            formatter={(v: number) => [formatCurrency(v, 'EUR'), 'Витрати']}
          />
          <Bar dataKey="amount" fill="#22d3ee" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
