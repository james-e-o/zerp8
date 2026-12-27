import PageHeader from '@/components/PageHeader'
import TabNav from '@/components/modules/sales/TabNav'

const TABS = [
  { label: 'Overview', value: 'overview' },
  { label: 'Suppliers', value: 'suppliers' },
  { label: 'Bills', value: 'bills' },
  { label: 'Payments', value: 'payments' },
  { label: 'Supplier credits', value: 'credits' },
  { label: 'Supplier advances', value: 'advances' },
  { label: 'Aged payables', value: 'aged-payables' },
]

export default async function Layout({ children, params }) {
  const { companyId, branchId } = await params
  const basePath = `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/payables`

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader title="Payables" description="What this branch owes suppliers." />
      <TabNav tabs={TABS} basePath={basePath} defaultValue={TABS[0].value} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </div>
  )
}
