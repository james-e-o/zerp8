'use client'

import { useParams } from 'next/navigation'
import PageHeader from '@/components/PageHeader'
import TabNav from '@/components/modules/sales/TabNav'

const TABS = [
  { label: 'Accounts', value: 'accounts' },
  { label: 'Transfers', value: 'transfers' },
  { label: 'Reconciliation', value: 'reconciliation' },
  { label: 'Cash position', value: 'cash-position' },
]

export default function CashAndBankLayout({ children }) {
  const { companyId } = useParams()
  const basePath = `/dashboard/company/${companyId}/accounting/cash-and-bank`

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader title="Cash and Bank" description="Central treasury and company bank accounts." />
      <TabNav tabs={TABS} basePath={basePath} defaultValue={TABS[0].value} />
      <div className="min-h-0 flex-1 overflow-y-auto p-3">{children}</div>
    </div>
  )
}
