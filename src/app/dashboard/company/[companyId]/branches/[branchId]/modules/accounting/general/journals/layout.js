import TabNav from '@/components/modules/sales/TabNav'

const TABS = [
  { label: 'All', value: 'all' },
  { label: 'Draft', value: 'draft' },
  { label: 'Posted', value: 'posted' },
  { label: 'Reversed', value: 'reversed' },
]

export default async function Layout({ children, params }) {
  const { companyId, branchId } = await params
  const basePath = `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/general/journals`

  return (
    <>
      <TabNav tabs={TABS} basePath={basePath} />
      {children}
    </>
  )
}
