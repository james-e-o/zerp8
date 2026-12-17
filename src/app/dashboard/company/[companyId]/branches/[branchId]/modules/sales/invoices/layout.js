'use client'

import Link from 'next/link'
import { useParams, usePathname } from 'next/navigation'
import PageHeader from '@/components/PageHeader'

const DOC_TABS = [
  { label: 'Sales invoices', value: 'sales-invoices' },
  { label: 'Proforma', value: 'proforma-invoices' },
  { label: 'Credit notes', value: 'credit-notes' },
]

export default function InvoicesLayout({ children }) {
  const { companyId, branchId } = useParams()
  const pathname = usePathname() || ''
  const basePath = `/dashboard/company/${companyId}/branches/${branchId}/modules/sales/invoices`

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader
        title={
          <div className="flex gap-4 border-b border-border">
            {DOC_TABS.map((tab) => {
              const href = `${basePath}/${tab.value}`
              const active = pathname === href || pathname.startsWith(`${href}/`)
              return (
                <Link
                  key={tab.value}
                  href={href}
                  className={`-mb-px border-b-2 px-0 py-2 text-sm tracking-normal font-bold transition-colors ${active ? 'border-core text-core' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
                >
                  {tab.label}
                </Link>
              )
            })}
          </div>
        }
        action={
          <div className="flex items-center gap-2">
            <Link href={`${basePath}/proforma-invoices/new`} className="rounded-md border border-border px-4 items-center flex h-6 font-medium text-foreground text-xs transition-colors hover:bg-muted">
              New proforma
            </Link>
            <Link href={`${basePath}/sales-invoices/new`} className="rounded-md bg-core px-4 items-center text-xs flex h-6 font-medium text-white transition-colors hover:bg-core/90">
              New sales invoice
            </Link>
          </div>
        }
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </div>
  )
}
