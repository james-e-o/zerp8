import TabNav from '@/components/modules/sales/TabNav'

const TABS = [
  { label: 'General', value: '' },
  { label: 'Exchange rates', value: 'exchange-rates' },
]

export default async function Layout({ children, params }) {
  const { companyId } = await params
  const basePath = `/dashboard/company/${companyId}/accounting/settings`

  return (
    <>
      <TabNav tabs={TABS} basePath={basePath} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </>
  )
}
