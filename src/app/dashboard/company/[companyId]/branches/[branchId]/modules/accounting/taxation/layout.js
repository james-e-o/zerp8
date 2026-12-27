import TabNav from '@/components/modules/sales/TabNav'

const TABS = [
  { label: 'Tax position', value: 'position' },
  { label: 'Settlements', value: 'settlements' },
]

export default async function Layout({ children, params }) {
  const { companyId, branchId } = await params
  const basePath = `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/taxation`

  return (
    <>
      <TabNav tabs={TABS} basePath={basePath} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </>
  )
}
