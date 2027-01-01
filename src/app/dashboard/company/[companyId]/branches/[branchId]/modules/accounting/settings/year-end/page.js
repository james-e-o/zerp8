'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import ApprovalQueue from '@/components/modules/accounting/approval-queue'
import PostClosingCard from '@/components/modules/accounting/post-closing-card'
import AdjustedTrialBalance from '@/components/modules/accounting/adjusted-trial-balance'
import IssuedStatements from '@/components/modules/accounting/issued-statements'
import { Card, Empty, Field, PageBody, btnCls, inputCls, money } from '@/components/modules/accounting/ui'

const STATUS = { closed: 'Closed', to_close: 'Ready to close', in_progress: 'In progress' }

export default function YearEndPage() {
  const { companyId, branchId } = useParams()
  const [years, setYears] = useState([])
  const [start, setStart] = useState('')
  const [checks, setChecks] = useState([])
  const [lines, setLines] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [tick, setTick] = useState(0)

  const loadYears = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase.rpc('acct_year_list', { p_branch: branchId })
    if (error) { toast.error(error.message || 'Could not load the years'); setYears([]); setStart('') } else {
      setYears(data || [])
      setStart((s) => ((data || []).some((r) => r.year_start === s) ? s : (data || []).find((r) => r.year_status === 'to_close')?.year_start || data?.[0]?.year_start || ''))
    }
    setTick((t) => t + 1)
    setLoading(false)
  }, [branchId])
  useEffect(() => { loadYears() }, [loadYears])

  const loadDetail = useCallback(async () => {
    if (!start) { setChecks([]); setLines([]); return }
    const [c, l] = await Promise.all([
      supabase.rpc('acct_year_checks', { p_branch: branchId, p_start: start }),
      supabase.rpc('acct_year_lines', { p_branch: branchId, p_start: start }),
    ])
    if (c.error) toast.error(c.error.message || 'Could not run the year-end checks')
    if (l.error) toast.error(l.error.message || 'Could not load the closing lines')
    setChecks(c.data || [])
    setLines(l.data || [])
  }, [branchId, start])
  useEffect(() => { loadDetail() }, [loadDetail])

  const current = years.find((y) => y.year_start === start)
  const closed = current?.year_status === 'closed'
  const ready = checks.length > 0 && checks.every((c) => c.ok)
  const revenue = lines.filter((l) => l.account_type === 'revenue').reduce((s, l) => s + Number(l.amount), 0)
  const expense = lines.filter((l) => l.account_type === 'expense').reduce((s, l) => s + Number(l.amount), 0)

  async function closeYear() {
    if (!window.confirm(`Close the year ${current?.year_name}? This is final: the year is locked, every revenue and expense account is taken to zero, and its last month is closed.`)) return
    setBusy(true)
    const { data, error } = await supabase.rpc('acct_request_change', { p_company: companyId, p_branch: branchId, p_action: 'year_close', p_payload: { year_start: start }, p_note: null })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not close the year')
    const row = Array.isArray(data) ? data[0] : data
    toast.success(row?.outcome === 'pending' ? 'Request sent for approval' : 'Year closed')
    loadYears()
    loadDetail()
  }

  return (
    <PageBody className="space-y-3 font-sans">
      <ApprovalQueue mode="branch" refreshKey={tick} onChanged={() => { loadYears(); loadDetail() }} />
      {years.filter((y) => y.year_status === 'to_close').length > 0 && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {years.filter((y) => y.year_status === 'to_close').length === 1
            ? `The accounting year ${years.find((y) => y.year_status === 'to_close').year_name} has ended and is not closed yet.`
            : `${years.filter((y) => y.year_status === 'to_close').length} accounting years have ended and are not closed yet. Close the oldest first.`}
          {' '}Close its months, then close the year. You can keep posting in the new year meanwhile.
        </div>
      )}
      {loading ? <Card><Empty>Loading…</Empty></Card> : years.length === 0 ? <Card><Empty>Accounting is not live for this branch yet, so there is no year to close.</Empty></Card> : (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Accounting year">
              <select className={`${inputCls} w-64`} value={start} onChange={(e) => setStart(e.target.value)}>
                {years.map((y) => <option key={y.year_start} value={y.year_start}>{y.year_name}</option>)}
              </select>
            </Field>
          </div>
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-3 py-2">
              <p className="text-xs font-semibold text-slate-900">
                {current?.year_name}{' '}
                <span className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${closed ? 'bg-gray-100 text-gray-600' : current?.year_status === 'to_close' ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>{STATUS[current?.year_status]}</span>
              </p>
              <span className="text-xs text-gray-500">{closed ? 'Profit' : 'Profit so far'} (loss): <b className="text-slate-900">{money(current?.net_profit)}</b></span>
            </div>
            {closed ? (
              <p className="px-3 py-3 text-xs text-gray-600">Closed {String(current.closed_at).slice(0, 10)}. Closing journal {current.journal_no || 'none (nothing to close)'}. The profit is in Retained earnings (3100). A closed year is final: later corrections are made as post-closing adjustments.</p>
            ) : (
              <table className="w-full text-xs">
                <tbody>
                  {checks.map((c) => (
                    <tr key={c.ord} className="border-b border-gray-50">
                      <td className="w-6 px-3 py-2">{c.ok ? <span className="text-emerald-600">✓</span> : <span className="text-red-500">✗</span>}</td>
                      <td className="px-1 py-2">{c.label}{c.detail && <span className="ml-2 text-red-600">{c.detail}</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          {!closed && (
            <Card>
              <p className="border-b border-gray-100 px-3 py-2 text-xs font-semibold text-slate-900">What the closing journal will do</p>
              {lines.length === 0 ? <Empty>No revenue or expense in this year. Closing will only close its last month.</Empty> : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400">
                      <th className="px-3 py-2">Account</th><th className="px-3 py-2 text-right">Result for the year</th><th className="px-3 py-2">Closing entry</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((l) => (
                      <tr key={l.code} className="border-b border-gray-50">
                        <td className="px-3 py-1.5">{l.code} {l.name}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{money(l.amount)}</td>
                        <td className="px-3 py-1.5 text-gray-500">{(l.account_type === 'revenue') === (Number(l.amount) >= 0) ? 'Debit' : 'Credit'} {money(Math.abs(l.amount))}</td>
                      </tr>
                    ))}
                    <tr className="font-semibold">
                      <td className="px-3 py-2">Net profit (loss) to Retained earnings (3100)</td>
                      <td className="px-3 py-2 text-right tabular-nums">{money(revenue - expense)}</td>
                      <td className="px-3 py-2 text-gray-500">{revenue - expense >= 0 ? 'Credit' : 'Debit'} {money(Math.abs(revenue - expense))}</td>
                    </tr>
                  </tbody>
                </table>
              )}
              <div className="flex items-center justify-end gap-3 px-3 py-3">
                {current?.pending_request && <span className="text-[11px] text-gray-400">Waiting for approval</span>}
                <button className={btnCls} disabled={!ready || busy || !!current?.pending_request} onClick={closeYear}>{busy ? 'Working…' : 'Close the year'}</button>
              </div>
            </Card>
          )}
          <AdjustedTrialBalance yearStart={start} refreshKey={tick} />
          {closed && <PostClosingCard defaultDate={current.year_end} onDone={loadDetail} />}
          {closed && <IssuedStatements defaultFrom={current.year_start} defaultTo={current.year_end} />}
          <p className="text-[11px] text-gray-400">Closing the year posts one closing journal on its last day, takes every revenue and expense account to zero, moves the profit to Retained earnings and closes the last month. A closed year cannot be reopened. Closing needs approval unless you can manage periods or the company has switched approval off. Years close in order.</p>
        </>
      )}
    </PageBody>
  )
}