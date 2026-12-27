import TabNav from '@/components/modules/sales/TabNav'

const TABS = [
  { label: 'Profit or loss', value: 'profit-and-loss' },
  { label: 'Financial position', value: 'financial-position' },
  { label: 'Cash flows', value: 'cash-flows' },
]

export default async function Layout({ children, params }) {
  const { companyId, branchId } = await params
  const basePath = `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/reports`

  return (
    <>
      <TabNav tabs={TABS} basePath={basePath} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </>
  )
}
