import TabNav from '@/components/modules/sales/TabNav'

const TABS = [
  { label: 'Expenses', value: 'expenses' },
  { label: 'Income', value: 'income' },
]

export default async function Layout({ children, params }) {
  const { companyId, branchId } = await params
  const basePath = `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/income-expenses`

  return (
    <>
      <TabNav tabs={TABS} basePath={basePath} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </>
  )
}
