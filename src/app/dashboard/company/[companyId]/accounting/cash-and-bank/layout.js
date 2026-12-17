import SectionShell from '@/components/modules/accounting/section-shell'
import { accountingRoots } from '@/components/modules/accounting/paths'

export default async function CashAndBankLayout({ children, params }) {
  const { companyId } = await params
  const roots = accountingRoots({ companyId })
  return (
    <SectionShell scope="company" section="cash-and-bank" basePath={`${roots.company}/cash-and-bank`}>
      {children}
    </SectionShell>
  )
}
