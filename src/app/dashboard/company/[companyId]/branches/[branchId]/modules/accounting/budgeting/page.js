'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { Card, Empty, Field, PageBody, btnCls, inputCls, money } from '@/components/modules/accounting/ui'
import { budgetYears } from '@/components/modules/accounting/budget-years'

const STATUS = {
  draft: ['Draft', 'bg-gray-100 text-gray-600'],
  submitted: ['Waiting for approval', 'bg-amber-50 text-amber-700'],
  approved: ['Approved (active)', 'bg-emerald-50 text-emerald-700'],
  superseded: ['Replaced', 'bg-gray-100 text-gray-500'],
  rejected: ['Rejected', 'bg-red-50 text-red-600'],
}

export default function BudgetsPage() {
  const { companyId, branchId } = useParams()
  const router = useRouter()
  const [rows, setRows] = useState([])
  const [years, setYears] = useState(budgetYears(1))
  const [year, setYear] = useState('')
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const [b, y] = await Promise.all([
      supabase.rpc('acct_budget_list', { p_branch: branchId }),
      supabase.rpc('acct_company_year', { p_company: companyId }),
    ])
    if (b.error) { if (b.error.code !== '42501') toast.error(b.error.message || 'Could not load the budgets'); setRows([]) } else setRows(b.data || [])
    const row = Array.isArray(y.data) ? y.data[0] : y.data
    const list = budgetYears(row?.start_month || 1)
    setYears(list)
    setYear((cur) => cur || list[1].value)
    setLoading(false)
  }, [branchId, companyId])
  useEffect(() => { load() }, [load])

  async function create() {
    if (!year) return toast.error('Choose the accounting year')
    if (!name.trim()) return toast.error('Give the budget a name')
    setBusy(true)
    const { data, error } = await supabase.rpc('acct_budget_create', { p_branch: branchId, p_year_start: year, p_name: name.trim(), p_copy_from: null })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not create the budget')
    toast.success('Budget created')
    router.push(`/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/budgeting/${data}`)
  }

  const base = `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/budgeting`
  return (
    <PageBody className="space-y-3 font-sans">
      <Card className="space-y-3 p-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">New budget</h2>
          <p className="mt-0.5 text-xs text-gray-500">One budget per accounting year for this branch, in the branch currency. You enter amounts for each revenue and expense account by month.</p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Accounting year">
            <select className={`${inputCls} w-56`} value={year} onChange={(e) => setYear(e.target.value)}>
              {years.map((y) => <option key={y.value} value={y.value}>{y.label}</option>)}
            </select>
          </Field>
          <Field label="Name"><input className={`${inputCls} w-64`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Operating budget" /></Field>
          <button className={btnCls} disabled={busy} onClick={create}>{busy ? 'Working…' : 'Create'}</button>
        </div>
      </Card>

      <Card>
        {loading ? <Empty>Loading…</Empty> : rows.length === 0 ? <Empty>No budgets yet.</Empty> : (
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400">
                <th className="px-3 py-2">Budget</th><th>Year</th><th>Version</th><th>Status</th><th className="text-right">Revenue</th><th className="text-right">Expenses</th><th className="px-3 text-right">Planned profit</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const [label, cls] = STATUS[r.status] || [r.status, 'bg-gray-100 text-gray-600']
                return (
                  <tr key={r.budget_id} className="border-b border-gray-50">
                    <td className="px-3 py-2"><Link className="text-core hover:underline" href={`${base}/${r.budget_id}`}>{r.budget_name}</Link></td>
                    <td>{r.year_name}</td>
                    <td>v{r.version}</td>
                    <td><span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${cls}`}>{label}</span></td>
                    <td className="text-right tabular-nums">{money(r.revenue)}</td>
                    <td className="text-right tabular-nums">{money(r.expense)}</td>
                    <td className="px-3 text-right tabular-nums">{money(Number(r.revenue) - Number(r.expense))}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>
      <p className="text-[11px] text-gray-400">A budget is prepared as a draft, submitted, and becomes active once approved. An approved budget is never edited. To change it, start a revision. When the revision is approved it replaces the earlier one, which stays on record.</p>
    </PageBody>
  )
}
