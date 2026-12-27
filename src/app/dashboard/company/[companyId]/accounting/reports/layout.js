import TabNav from '@/components/modules/sales/TabNav'

const TABS = [
  { label: 'Combined statements', value: '' },
  { label: 'Inter-branch balances', value: 'inter-branch' },
]

export default async function Layout({ children, params }) {
  const { companyId } = await params
  const basePath = `/dashboard/company/${companyId}/accounting/reports`

  return (
    <>
      <TabNav tabs={TABS} basePath={basePath} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </>
  )
}
