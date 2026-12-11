import SectionShell from '@/components/modules/accounting/section-shell'
import { accountingRoots } from '@/components/modules/accounting/paths'

export default async function BudgetingLayout({ children, params }) {
  const { companyId } = await params
  const roots = accountingRoots({ companyId })
  return (
    <SectionShell scope="company" section="budgeting" basePath={`${roots.company}/budgeting`}>
      {children}
    </SectionShell>
  )
}
