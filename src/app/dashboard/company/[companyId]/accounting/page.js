'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import ApprovalQueue from '@/components/modules/accounting/approval-queue'
import { Card, Empty, PageBody, today } from '@/components/modules/accounting/ui'

export default function CompanyAccountingOverview() {
  const { companyId } = useParams()
  const [year, setYear] = useState(null)
  const [branches, setBranches] = useState([])
  const [months, setMonths] = useState([])
  const [inter, setInter] = useState(null)
  const [loading, setLoading] = useState(true)
  const [tick, setTick] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    const [y, b, m, i] = await Promise.all([
      supabase.rpc('acct_company_year', { p_company: companyId }),
      supabase.rpc('acct_go_live_status', { p_company: companyId }),
      supabase.rpc('acct_company_periods', { p_company: companyId }),
      supabase.rpc('acct_interbranch_balances', { p_company: companyId, p_as_of: today() }),
    ])
    if (y.error && y.error.code !== '42501') toast.error(y.error.message || 'Could not load the accounting year')
    setYear(Array.isArray(y.data) ? y.data[0] : y.data || null)
    if (b.error && b.error.code !== '42501') toast.error(b.error.message || 'Could not load the branches')
    setBranches(b.data || [])
    setMonths((m.data || []).slice(0, 3))
    // the inter-branch check needs a reporting rate for every branch; a missing rate is shown on the Exchange rates tab
    setInter(i.error ? null : (i.data || []).find((r) => !r.branch_id) || null)
    setTick((t) => t + 1)
    setLoading(false)
  }, [companyId])
  useEffect(() => { load() }, [load])

  const base = `/dashboard/company/${companyId}/accounting`
  const live = branches.filter((b) => b.is_live)
  const notLive = branches.length - live.length
  return (
    <PageBody className="space-y-3 font-sans">
      <ApprovalQueue mode="company" refreshKey={tick} onChanged={load} />
      {loading ? <Card><Empty>Loading…</Empty></Card> : (
        <>
          <div className="grid gap-3 md:grid-cols-3">
            <Card className="p-4">
              <p className="text-[11px] uppercase tracking-wide text-gray-400">Accounting year</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">{year?.current_year_name || 'Not set'}</p>
              <p className="mt-1 text-[11px] text-gray-500">{year?.year_closed ? 'First year closed, start fixed.' : 'Start can change until the first year closes.'}</p>
              <Link className="mt-2 inline-block text-xs text-core hover:underline" href={`${base}/settings`}>Settings</Link>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] uppercase tracking-wide text-gray-400">Branches live</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">{live.length} of {branches.length}</p>
              <p className="mt-1 text-[11px] text-gray-500">{notLive > 0 ? `${notLive} not live yet.` : 'All branches are live.'}</p>
              <Link className="mt-2 inline-block text-xs text-core hover:underline" href={`${base}/settings`}>Go-live</Link>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] uppercase tracking-wide text-gray-400">Inter-branch balances</p>
              <p className={`mt-1 text-sm font-semibold ${inter && Number(inter.net) !== 0 ? 'text-red-600' : 'text-slate-900'}`}>{inter ? (Number(inter.net) === 0 ? 'Agree' : 'Do not agree') : 'Not available'}</p>
              <p className="mt-1 text-[11px] text-gray-500">{inter && Number(inter.net) !== 0 ? 'Check transfers between branches.' : 'Checked as at today.'}</p>
              <Link className="mt-2 inline-block text-xs text-core hover:underline" href={`${base}/reports/inter-branch`}>Details</Link>
            </Card>
          </div>

          <Card>
            <p className="border-b border-gray-100 px-3 py-2 text-xs font-semibold text-slate-900">Month status across branches</p>
            {months.length === 0 ? <Empty>No months yet.</Empty> : (
              <table className="w-full text-xs">
                <thead><tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400"><th className="px-3 py-1.5">Month</th><th>Branches closed</th><th>Status</th></tr></thead>
                <tbody>
                  {months.map((m) => (
                    <tr key={m.month_start} className="border-b border-gray-50">
                      <td className="px-3 py-1.5">{String(m.month_start).slice(0, 7)}</td>
                      <td>{m.branches_closed} of {m.branches_total}</td>
                      <td className="capitalize">{String(m.month_status || '').replace('_', ' ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="px-3 py-2 text-[11px] text-gray-400">Each branch closes its own months. This view is read-only. Branches are not forced to close together.</p>
          </Card>

          <Card>
            <p className="border-b border-gray-100 px-3 py-2 text-xs font-semibold text-slate-900">Branches</p>
            {branches.length === 0 ? <Empty>No branches.</Empty> : (
              <table className="w-full text-xs">
                <tbody>
                  {branches.map((b) => (
                    <tr key={b.branch_id} className="border-b border-gray-50">
                      <td className="px-3 py-1.5">{b.branch_name} <span className="text-gray-400">{b.currency}</span></td>
                      <td>{b.is_live ? `Live from ${b.go_live_date}` : 'Not live'}</td>
                      <td className="px-3 text-right"><Link className="text-core hover:underline" href={`/dashboard/company/${companyId}/branches/${b.branch_id}/modules/accounting`}>Open branch accounting</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </>
      )}
    </PageBody>
  )
}
