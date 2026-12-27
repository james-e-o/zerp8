'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { Card, Empty, Field, PageBody, btnCls, inputCls, money, today, yearStart } from './ui'

const TYPES = [['asset', 'Asset'], ['liability', 'Liability'], ['equity', 'Equity'], ['revenue', 'Revenue'], ['expense', 'Expense']]

// Read-only chart of accounts with each account's balance in this branch. Changes are made under Settings.
export default function ChartView() {
  const { companyId, branchId } = useParams()
  const [rows, setRows] = useState([])
  const [bal, setBal] = useState({})
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')
  const [inactive, setInactive] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const { error: ee } = await supabase.rpc('acct_ensure_chart_for_me', { p_company: companyId })
    if (ee && !/does not exist|schema cache/i.test(ee.message || '')) toast.error(ee.message || 'Could not prepare the chart of accounts')
    const [{ data, error }, { data: tb, error: te }] = await Promise.all([
      supabase.from('acct_accounts').select('id, code, name, type, is_system, is_contra, is_bank, is_active').eq('company', companyId).order('code'),
      supabase.rpc('acct_trial_balance', { p_branch: branchId, p_from: yearStart(), p_to: today() }),
    ])
    if (error) { toast.error(error.message || 'Could not load the chart of accounts'); setRows([]) } else setRows(data || [])
    if (te) { toast.error(te.message || 'Could not load the balances'); setBal({}) } else setBal(Object.fromEntries((tb || []).map((r) => [r.account_id, Number(r.closing)])))
    setLoading(false)
  }, [companyId, branchId])
  useEffect(() => { load() }, [load])

  const shown = useMemo(() => rows.filter((r) =>
    (inactive || r.is_active) && (!type || r.type === type) && (!search || `${r.code} ${r.name}`.toLowerCase().includes(search.toLowerCase()))), [rows, type, search, inactive])

  // Closing balances are debit-positive; show liabilities, equity and revenue in their natural direction.
  const natural = (r) => { const c = bal[r.id] || 0; return r.type === 'asset' || r.type === 'expense' ? c : -c }

  return (
    <PageBody className="space-y-3 font-sans">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Search"><input className={inputCls} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Number or name" /></Field>
        <Field label="Type">
          <select className={inputCls} value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All</option>{TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
        <label className="flex items-center gap-2 pb-1.5 text-xs text-gray-600">
          <input type="checkbox" checked={inactive} onChange={(e) => setInactive(e.target.checked)} /> Show inactive
        </label>
        <Link className={`${btnCls} ml-auto`} href={`/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/settings/chart-of-accounts`}>Edit chart of accounts</Link>
      </div>
      <Card>
        {loading ? <Empty>Loading…</Empty> : shown.length === 0 ? <Empty>No accounts match.</Empty> : (
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400">
                <th className="px-3 py-2">Number</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">Type</th><th className="px-3 py-2">Notes</th><th className="px-3 py-2 text-right">Balance this year</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className={`border-b border-gray-50 ${r.is_active ? '' : 'text-gray-400'}`}>
                  <td className="px-3 py-2 font-medium">{r.code}</td>
                  <td className="px-3 py-2">{r.name}</td>
                  <td className="px-3 py-2 capitalize">{r.type}</td>
                  <td className="px-3 py-2 text-[11px] text-gray-500">{[r.is_system && 'Control account', r.is_contra && 'Contra', r.is_bank && 'Bank', !r.is_active && 'Inactive'].filter(Boolean).join(' · ')}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{bal[r.id] ? money(natural(r)) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <p className="text-[11px] text-gray-400">Balances are for this branch, from the start of the year to today. The chart itself is shared by every branch of the company.</p>
    </PageBody>
  )
}
