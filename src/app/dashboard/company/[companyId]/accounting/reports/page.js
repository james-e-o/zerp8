import { redirect } from 'next/navigation'
import { accountingRoots } from '@/components/modules/accounting/paths'

export default async function Page({ params }) {
  const { companyId } = await params
  redirect(`${accountingRoots({ companyId }).company}/reports/income-statement`)
}
