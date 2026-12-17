import SectionShell from '@/components/modules/accounting/section-shell'
import { accountingRoots } from '@/components/modules/accounting/paths'

export default async function IncomeExpensesLayout({ children, params }) {
  const { companyId } = await params
  const roots = accountingRoots({ companyId })
  return (
    <SectionShell scope="company" section="income-expenses" basePath={`${roots.company}/income-expenses`}>
      {children}
    </SectionShell>
  )
}
