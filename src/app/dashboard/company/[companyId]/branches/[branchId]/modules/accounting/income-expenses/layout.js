import SectionShell from '@/components/modules/accounting/section-shell'
import { accountingRoots } from '@/components/modules/accounting/paths'

export default async function IncomeExpensesLayout({ children, params }) {
  const { companyId, branchId } = await params
  const roots = accountingRoots({ companyId, branchId })
  return (
    <SectionShell scope="branch" section="income-expenses" basePath={`${roots.branch}/income-expenses`}>
      {children}
    </SectionShell>
  )
}
