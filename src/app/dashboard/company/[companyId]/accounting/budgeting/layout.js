'use client'

import Link from 'next/link'
import { useParams, usePathname } from 'next/navigation'
import PageHeader from '@/components/PageHeader'
import TabNav from '@/components/modules/sales/TabNav'

const TABS = [
  { label: 'Budgets', value: 'budgets', action: { label: 'New budget', href: 'new' } },
  { label: 'Vs actual', value: 'vs-actual' },
]

export default function BudgetingLayout({ children }) {
  const { companyId } = useParams()
  const pathname = usePathname() || ''
  const basePath = `/dashboard/company/${companyId}/accounting/budgeting`
  const active = TABS.find(
    (tab) => pathname === `${basePath}/${tab.value}` || pathname.startsWith(`${basePath}/${tab.value}/`)
  ) || TABS[0]

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader
        title="Budgeting"
        description="Company budgets and allocations."
        action={
          active.action && pathname === `${basePath}/${active.value}` ? (
            <Link
              href={`${basePath}/${active.value}/${active.action.href}`}
              className="rounded-md bg-core px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-core/90"
            >
              {active.action.label}
            </Link>
          ) : null
        }
      />
      <TabNav tabs={TABS} basePath={basePath} defaultValue={TABS[0].value} />
      <div className="min-h-0 flex-1 overflow-y-auto p-3">{children}</div>
    </div>
  )
}
