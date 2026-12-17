import Link from 'next/link'
import PageHeader from '@/components/PageHeader'
import TabNav from '@/components/modules/sales/TabNav'

const TABS = [
  { label: 'All', value: 'all' },
  { label: 'Running', value: 'running' },
  { label: 'Scheduled', value: 'scheduled' },
  { label: 'Ended or off', value: 'ended' },
]

export default async function PromotionsLayout({ children, params }) {
  const { companyId, branchId } = await params
  const basePath = `/dashboard/company/${companyId}/branches/${branchId}/modules/sales/promotions`

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader
        title="Promotions"
        description="Seasonal discounts such as Black Friday, Easter or Christmas. A promotion applies to a whole pro forma or invoice, never line by line."
        action={
          <Link
            href={`${basePath}/new`}
            className="rounded-md bg-core px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-core/90"
          >
            New promotion
          </Link>
        }
      />
      <TabNav tabs={TABS} basePath={basePath} />
      {children}
    </div>
  )
}
