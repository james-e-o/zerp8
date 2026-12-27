import TabNav from '@/components/modules/sales/TabNav'

const TABS = [
  { label: 'Asset register', value: 'register' },
  { label: 'Asset suppliers', value: 'suppliers' },
  { label: 'Depreciation', value: 'depreciation' },
]

export default async function Layout({ children, params }) {
  const { companyId, branchId } = await params
  const basePath = `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/assets`

  return (
    <>
      <TabNav tabs={TABS} basePath={basePath} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </>
  )
}
