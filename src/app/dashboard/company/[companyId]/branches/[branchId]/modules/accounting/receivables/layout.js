import SectionShell from '@/components/modules/accounting/section-shell'
import { accountingRoots } from '@/components/modules/accounting/paths'

export default async function ReceivablesLayout({ children, params }) {
  const { companyId, branchId } = await params
  const roots = accountingRoots({ companyId, branchId })
  return (
    <SectionShell scope="branch" section="receivables" basePath={`${roots.branch}/receivables`}>
      {children}
    </SectionShell>
  )
}
