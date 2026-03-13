'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, List, BarChart2, Settings } from 'lucide-react'

const NAV = [
  { href: '/', label: 'Дашборд', icon: LayoutDashboard },
  { href: '/transactions', label: 'Транзакції', icon: List },
  { href: '/analytics', label: 'Аналітика', icon: BarChart2 },
  { href: '/settings', label: 'Налаштування', icon: Settings },
]

export function BottomNav() {
  const pathname = usePathname()
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-slate-900 border-t border-slate-800 flex z-50">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = pathname === href
        return (
          <Link key={href} href={href}
            className={`flex-1 flex flex-col items-center py-3 gap-1 text-xs transition-colors
              ${active ? 'text-cyan-400' : 'text-slate-400 hover:text-slate-200'}`}>
            <Icon size={20} />
            <span>{label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
