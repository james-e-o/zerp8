import TabNav from '@/components/modules/sales/TabNav'

const TABS = [
  { label: 'Bank accounts', value: 'accounts' },
  { label: 'Reconciliation', value: 'reconciliation' },
  { label: 'Unallocated', value: 'unallocated' },
  { label: 'Payment routing', value: 'routing' },
]

export default async function Layout({ children, params }) {
  const { companyId, branchId } = await params
  const basePath = `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/cash-and-bank`

  return (
    <>
      <TabNav tabs={TABS} basePath={basePath} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </>
  )
}
