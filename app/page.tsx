'use client'
import { useBalances } from '@/hooks/useBalances'
import { useRecentTransactions } from '@/hooks/useTransactions'
import { useAnalytics } from '@/hooks/useAnalytics'
import { useCategories } from '@/hooks/useCategories'
import { BalanceCard, BalanceCardSkeleton } from '@/components/dashboard/BalanceCard'
import { MonthSummary } from '@/components/dashboard/MonthSummary'
import { SpendingChart } from '@/components/dashboard/SpendingChart'
import { RecentTransactions } from '@/components/dashboard/RecentTransactions'
import { QuickAddFAB } from '@/components/dashboard/QuickAddFAB'
import { SyncButton } from '@/components/layout/SyncButton'

export default function DashboardPage() {
  const { data: balancesData, isLoading: balancesLoading } = useBalances()
  const { data: txData } = useRecentTransactions(10)
  const { data: analytics } = useAnalytics()
  const { data: categories = [] } = useCategories()

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold text-slate-100">💰 Money Tracker</h1>
        <SyncButton />
      </div>

      <div className="grid grid-cols-3 gap-2">
        {balancesLoading
          ? [1,2,3].map(i => <BalanceCardSkeleton key={i} />)
          : balancesData?.balances.map(b => <BalanceCard key={b.currency} balance={b} />)
        }
      </div>

      {analytics && (
        <MonthSummary
          current={analytics.currentMonth.total}
          previous={analytics.previousMonth.total}
          percentChange={analytics.percentChange}
        />
      )}

      {analytics?.byDay && analytics.byDay.length > 0 && (
        <SpendingChart data={analytics.byDay} />
      )}

      {txData?.data && (
        <RecentTransactions transactions={txData.data} categories={categories} />
      )}

      <QuickAddFAB />
    </div>
  )
}
