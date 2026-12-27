'use client'

import { useParams } from 'next/navigation'
import PageHeader from '@/components/PageHeader'
import TabNav from '@/components/modules/sales/TabNav'

const TABS = [
  { label: 'Summary', value: 'summary' },
  { label: 'Categories', value: 'categories' },
]

export default function IncomeExpensesLayout({ children }) {
  const { companyId } = useParams()
  const basePath = `/dashboard/company/${companyId}/accounting/income-expenses`

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader title="Income and Expenses" description="Consolidated view of branch income and expenses." />
      <TabNav tabs={TABS} basePath={basePath} defaultValue={TABS[0].value} />
      <div className="min-h-0 flex-1 overflow-y-auto p-3">{children}</div>
    </div>
  )
}
