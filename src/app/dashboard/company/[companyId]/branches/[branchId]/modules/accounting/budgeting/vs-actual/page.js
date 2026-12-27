'use client'

import { Fragment, useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { Card, Empty, Field, PageBody, btnCls, inputCls, money, today } from '@/components/modules/accounting/ui'
import { budgetYears } from '@/components/modules/accounting/budget-years'

export default function BudgetVsActualPage() {
  const { companyId, branchId } = useParams()
  const [years, setYears] = useState(budgetYears(1))
  const [year, setYear] = useState('')
  const [to, setTo] = useState(today())
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    supabase.rpc('acct_company_year', { p_company: companyId }).then(({ data }) => {
      const row = Array.isArray(data) ? data[0] : data
      const list = budgetYears(row?.start_month || 1)
      setYears(list); setYear(list[1].value); setReady(true)
    })
  }, [companyId])

  const load = useCallback(async () => {
    if (!year) return
    setLoading(true)
    const { data, error } = await supabase.rpc('acct_budget_vs_actual', { p_branch: branchId, p_year_start: year, p_to: to })
    if (error) { if (error.code !== '42501') toast.error(error.message || 'Could not build the comparison'); setRows([]) } else setRows(data || [])
    setLoading(false)
  }, [branchId, year, to])
  useEffect(() => { if (ready) load() }, [ready, load])

  const tot = (type, k) => rows.filter((r) => r.account_type === type).reduce((s, r) => s + Number(r[k] || 0), 0)
  const pct = (b, v) => (Number(b) ? `${((Number(v) / Number(b)) * 100).toFixed(1)}%` : '')
  return (
    <PageBody className="space-y-3 font-sans">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Accounting year">
          <select className={`${inputCls} w-56`} value={year} onChange={(e) => setYear(e.target.value)}>{years.map((y) => <option key={y.value} value={y.value}>{y.label}</option>)}</select>
        </Field>
        <Field label="Up to the end of the month of"><input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <button className={btnCls} onClick={load} disabled={loading}>{loading ? 'Loading…' : 'Refresh'}</button>
      </div>
      <Card>
        {rows.length === 0 ? <Empty>{loading ? 'Loading…' : 'Nothing to compare. The year needs an approved budget.'}</Empty> : (
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400">
                <th className="px-3 py-2">Account</th><th className="text-right">Budget to date</th><th className="text-right">Actual to date</th><th className="text-right">Variance</th><th className="text-right">%</th><th className="px-3 text-right">Budget for the year</th>
              </tr>
            </thead>
            <tbody>
              {['revenue', 'expense'].map((type) => (
                <Fragment key={type}>
                  <tr key={`h-${type}`} className="bg-gray-50/40"><td colSpan={6} className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-gray-500">{type === 'revenue' ? 'Revenue' : 'Expenses'}</td></tr>
                  {rows.filter((r) => r.account_type === type).map((r) => (
                    <tr key={r.account_code} className="border-b border-gray-50">
                      <td className="px-3 py-1.5">{r.account_code} {r.account_name}</td>
                      <td className="text-right tabular-nums">{money(r.budget_to_date)}</td><td className="text-right tabular-nums">{money(r.actual_to_date)}</td>
                      <td className={`text-right tabular-nums ${Number(r.variance) < 0 ? 'text-red-600' : 'text-emerald-700'}`}>{money(r.variance)}</td>
                      <td className="text-right text-gray-500">{pct(r.budget_to_date, r.variance)}</td>
                      <td className="px-3 text-right tabular-nums">{money(r.budget_year)}</td>
                    </tr>
                  ))}
                  <tr key={`t-${type}`} className="border-b border-gray-100 font-semibold">
                    <td className="px-3 py-1.5">Total {type === 'revenue' ? 'revenue' : 'expenses'}</td>
                    <td className="text-right tabular-nums">{money(tot(type, 'budget_to_date'))}</td><td className="text-right tabular-nums">{money(tot(type, 'actual_to_date'))}</td>
                    <td className="text-right tabular-nums">{money(tot(type, 'variance'))}</td><td /><td className="px-3 text-right tabular-nums">{money(tot(type, 'budget_year'))}</td>
                  </tr>
                </Fragment>
              ))}
              <tr className="bg-gray-50/60 font-semibold">
                <td className="px-3 py-2">Profit (loss)</td>
                <td className="text-right tabular-nums">{money(tot('revenue', 'budget_to_date') - tot('expense', 'budget_to_date'))}</td>
                <td className="text-right tabular-nums">{money(tot('revenue', 'actual_to_date') - tot('expense', 'actual_to_date'))}</td>
                <td className="text-right tabular-nums">{money(tot('revenue', 'variance') + tot('expense', 'variance'))}</td><td />
                <td className="px-3 text-right tabular-nums">{money(tot('revenue', 'budget_year') - tot('expense', 'budget_year'))}</td>
              </tr>
            </tbody>
          </table>
        )}
      </Card>
      <p className="text-[11px] text-gray-400">Compared with the approved budget. A positive variance is favourable: revenue above plan or spending below plan. Actuals come from posted journals only, so unposted documents are not counted.</p>
    </PageBody>
  )
}
