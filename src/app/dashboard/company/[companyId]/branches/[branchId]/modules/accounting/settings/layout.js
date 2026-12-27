import TabNav from '@/components/modules/sales/TabNav'

const TABS = [
  { label: 'General', value: '' },
  { label: 'Go-live', value: 'go-live' },
  { label: 'Chart of accounts', value: 'chart-of-accounts' },
  { label: 'Periods', value: 'periods' },
  { label: 'Year-end close', value: 'year-end' },
]

export default async function Layout({ children, params }) {
  const { companyId, branchId } = await params
  const basePath = `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/settings`

  return (
    <>
      <TabNav tabs={TABS} basePath={basePath} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </>
  )
}
