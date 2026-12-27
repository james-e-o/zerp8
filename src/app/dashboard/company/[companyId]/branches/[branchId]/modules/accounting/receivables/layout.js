import PageHeader from '@/components/PageHeader'
import TabNav from '@/components/modules/sales/TabNav'

const TABS = [
  { label: 'Overview', value: 'overview' },
  { label: 'Customers', value: 'customers' },
  { label: 'Invoices', value: 'invoices' },
  { label: 'Receipts', value: 'receipts' },
  { label: 'Credit notes', value: 'credit-notes' },
  { label: 'Customer deposits', value: 'deposits' },
  { label: 'Aged receivables', value: 'aged-receivables' },
]

export default async function Layout({ children, params }) {
  const { companyId, branchId } = await params
  const basePath = `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/receivables`

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader title="Receivables" description="What customers owe this branch." />
      <TabNav tabs={TABS} basePath={basePath} defaultValue={TABS[0].value} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </div>
  )
}
