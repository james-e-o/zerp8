'use client'

import { useParams } from 'next/navigation'
import PageHeader from '@/components/PageHeader'
import TabNav from '@/components/modules/sales/TabNav'

const TABS = [
  { label: 'Tax codes', value: 'tax-codes' },
  { label: 'Registrations', value: 'registrations' },
  { label: 'Returns', value: 'returns' },
  { label: 'Tax ledger', value: 'tax-ledger' },
]

export default function TaxationLayout({ children }) {
  const { companyId } = useParams()
  const basePath = `/dashboard/company/${companyId}/accounting/taxation`

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader title="Taxation" description="Tax registrations, returns and the tax ledger." />
      <TabNav tabs={TABS} basePath={basePath} defaultValue={TABS[0].value} />
      <div className="min-h-0 flex-1 overflow-y-auto p-3">{children}</div>
    </div>
  )
}
