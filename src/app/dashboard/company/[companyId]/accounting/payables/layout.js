'use client'

import { useParams } from 'next/navigation'
import PageHeader from '@/components/PageHeader'
import TabNav from '@/components/modules/sales/TabNav'

const TABS = [
  { label: 'Overview', value: 'overview' },
  { label: 'Bills', value: 'bills' },
  { label: 'Payments', value: 'payments' },
  { label: 'Aging', value: 'aging' },
]

export default function PayablesLayout({ children }) {
  const { companyId } = useParams()
  const basePath = `/dashboard/company/${companyId}/accounting/payables`

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader title="Payables" description="What the company owes suppliers, across branches." />
      <TabNav tabs={TABS} basePath={basePath} defaultValue={TABS[0].value} />
      <div className="min-h-0 flex-1 overflow-y-auto p-3">{children}</div>
    </div>
  )
}
