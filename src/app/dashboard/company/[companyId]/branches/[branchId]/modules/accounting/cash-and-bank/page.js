import { redirect } from 'next/navigation'

export default async function Page({ params }) {
  const { companyId, branchId } = await params
  redirect(`/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/cash-and-bank/accounts`)
}
