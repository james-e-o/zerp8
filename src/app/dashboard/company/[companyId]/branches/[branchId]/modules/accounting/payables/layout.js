import SectionShell from '@/components/modules/accounting/section-shell'
import { accountingRoots } from '@/components/modules/accounting/paths'

export default async function PayablesLayout({ children, params }) {
  const { companyId, branchId } = await params
  const roots = accountingRoots({ companyId, branchId })
  return (
    <SectionShell scope="branch" section="payables" basePath={`${roots.branch}/payables`}>
      {children}
    </SectionShell>
  )
}
