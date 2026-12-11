import { redirect } from 'next/navigation'
import { accountingRoots } from '@/components/modules/accounting/paths'

export default async function Page({ params }) {
  const { companyId, branchId } = await params
  redirect(`${accountingRoots({ companyId, branchId }).branch}/reports/income-statement`)
}
