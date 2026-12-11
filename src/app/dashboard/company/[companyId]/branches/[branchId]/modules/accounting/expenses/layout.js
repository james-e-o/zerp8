import SectionShell from '@/components/modules/accounting/section-shell'
import { accountingRoots } from '@/components/modules/accounting/paths'

export default async function ExpensesLayout({ children, params }) {
  const { companyId, branchId } = await params
  const roots = accountingRoots({ companyId, branchId })
  return (
    <SectionShell scope="branch" section="expenses" basePath={`${roots.branch}/expenses`}>
      {children}
    </SectionShell>
  )
}
