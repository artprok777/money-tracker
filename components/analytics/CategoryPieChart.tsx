'use client'
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { formatCurrency } from '@/lib/utils'

interface Props {
  data: { category: string; label: string; emoji: string; color: string; amount: number; count: number }[]
}

export function CategoryPieChart({ data }: Props) {
  return (
    <div className="bg-slate-800 rounded-xl p-4">
      <p className="text-sm font-medium text-slate-300 mb-3">Витрати по категоріях</p>
      <ResponsiveContainer width="100%" height={280}>
        <PieChart>
          <Pie data={data} dataKey="amount" nameKey="label" cx="50%" cy="50%" outerRadius={90} innerRadius={50}>
            {data.map((entry, i) => <Cell key={i} fill={entry.color} />)}
          </Pie>
          <Tooltip
            contentStyle={{ background: '#1e293b', border: 'none', borderRadius: 8 }}
            formatter={(v, name) => [formatCurrency(Number(v), 'EUR'), String(name)]}
          />
          <Legend formatter={(value) => <span className="text-xs text-slate-300">{value}</span>} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}
