import TabNav from '@/components/modules/sales/TabNav'

const TABS = [
  { label: 'Budgets', value: '' },
  { label: 'Budget vs actual', value: 'vs-actual' },
]

export default async function Layout({ children, params }) {
  const { companyId, branchId } = await params
  const basePath = `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/budgeting`

  return (
    <>
      <TabNav tabs={TABS} basePath={basePath} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </>
  )
}
