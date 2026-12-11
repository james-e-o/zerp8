import SectionShell from '@/components/modules/accounting/section-shell'
import { accountingRoots } from '@/components/modules/accounting/paths'

export default async function ReportsLayout({ children, params }) {
  const { companyId, branchId } = await params
  const roots = accountingRoots({ companyId, branchId })
  return (
    <SectionShell scope="branch" section="reports" basePath={`${roots.branch}/reports`}>
      {children}
    </SectionShell>
  )
}
