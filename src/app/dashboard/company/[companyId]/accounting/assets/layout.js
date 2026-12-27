'use client'

import { useParams } from 'next/navigation'
import PageHeader from '@/components/PageHeader'
import TabNav from '@/components/modules/sales/TabNav'

const TABS = [
  { label: 'Register', value: 'register' },
  { label: 'Categories', value: 'categories' },
  { label: 'Depreciation', value: 'depreciation' },
  { label: 'Disposals', value: 'disposals' },
]

export default function AssetsLayout({ children }) {
  const { companyId } = useParams()
  const basePath = `/dashboard/company/${companyId}/accounting/assets`

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader title="Fixed Assets" description="The company asset register and depreciation." />
      <TabNav tabs={TABS} basePath={basePath} defaultValue={TABS[0].value} />
      <div className="min-h-0 flex-1 overflow-y-auto p-3">{children}</div>
    </div>
  )
}
