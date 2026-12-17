import SectionShell from '@/components/modules/accounting/section-shell'
import { accountingRoots } from '@/components/modules/accounting/paths'

export default async function CashAndBankLayout({ children, params }) {
  const { companyId, branchId } = await params
  const roots = accountingRoots({ companyId, branchId })
  return (
    <SectionShell scope="branch" section="cash-and-bank" basePath={`${roots.branch}/cash-and-bank`}>
      {children}
    </SectionShell>
  )
}
