'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import { Card, Empty, Field, PageBody, inputCls, money, today, yearStart } from './ui'
import  supabase  from '@/config/supabaseClient'

const th = 'px-3 py-2 text-left text-[11px] font-medium text-gray-500'
const thr = 'px-3 py-2 text-right text-[11px] font-medium text-gray-500'

function useReport(name, args) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const key = JSON.stringify(args)
  useEffect(() => {
    let live = true
    ;(async () => {
      setLoading(true)
      const { data, error } = await supabase.rpc(name, args)
      if (!live) return
      if (error) { toast.error(error.message || 'Could not load the report'); setRows([]) } else setRows(data || [])
      setLoading(false)
    })()
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, key])
  return { rows, loading }
}

// Rows arrive in order with a section name; print a heading when the section changes.
function Statement({ rows, loading, empty }) {
  if (loading) return <Empty>Loading…</Empty>
  if (rows.length <= 1 && rows.every((r) => Number(r.amount) === 0)) return <Empty>{empty}</Empty>
  let last = null
  return (
    <table className="w-full text-xs">
      <tbody>
        {rows.map((r, i) => {
          const head = r.line_kind === 'line' && r.section !== last
          if (r.line_kind === 'line') last = r.section
          const strong = r.line_kind === 'total' || r.line_kind === 'subtotal'
          return (
            <FragmentRow key={i} head={head ? r.section : null}>
              <tr className={`${strong ? 'border-t font-medium' : ''} ${r.line_kind === 'check' ? 'text-[11px]' : ''}`}>
                <td className="px-3 py-1.5">{r.line_kind === 'line' ? <span className="pl-3">{r.code ? `${r.code} · ` : ''}{r.name}</span> : r.name}</td>
                <td className={`px-3 py-1.5 text-right tabular-nums ${r.line_kind === 'check' && Number(r.amount) !== 0 ? 'text-amber-600' : r.line_kind === 'check' ? 'text-emerald-600' : ''}`}>{money(r.amount)}</td>
              </tr>
            </FragmentRow>
          )
        })}
      </tbody>
    </table>
  )
}

// Shown when Accounting was not covered by the subscription on some days: those days are not in the books.
function GapNote() {
  const { branchId } = useParams()
  const [gaps, setGaps] = useState([])
  useEffect(() => {
    let live = true
    ;(async () => {
      const { data, error } = await supabase.rpc('acct_coverage_gaps', { p_branch: branchId })
      if (live && !error) setGaps(data || [])
    })()
    return () => { live = false }
  }, [branchId])
  if (!gaps.length) return null
  const fmt = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  return (
    <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
      Accounting not covered {gaps.map((g) => (g.gap_from === g.gap_to ? `on ${fmt(g.gap_from)}` : `from ${fmt(g.gap_from)} to ${fmt(g.gap_to)}`)).join(' and ')}. Documents dated then are not in these figures.
    </div>
  )
}

function FragmentRow({ head, children }) {
  return (
    <>
      {head && <tr><td colSpan={2} className="px-3 pb-1 pt-3 text-[11px] font-medium uppercase tracking-wide text-gray-400">{head}</td></tr>}
      {children}
    </>
  )
}

export function ProfitAndLoss() {
  const { branchId } = useParams()
  const [from, setFrom] = useState(yearStart())
  const [to, setTo] = useState(today())
  const { rows, loading } = useReport('acct_income_statement', { p_branch: branchId, p_from: from, p_to: to })
  return (
    <PageBody>
      <div className="flex gap-3">
        <Field label="From"><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
      </div>
      <GapNote />
      <Card><Statement rows={rows} loading={loading} empty="Nothing was posted to revenue or expenses in this period." /></Card>
      <p className="text-[11px] text-gray-500">Statement of profit or loss for the branch, in the branch currency. Revenue is net of sales discounts and returns.</p>
    </PageBody>
  )
}

export function FinancialPosition() {
  const { branchId } = useParams()
  const [asOf, setAsOf] = useState(today())
  const { rows, loading } = useReport('acct_balance_sheet', { p_branch: branchId, p_as_of: asOf })
  return (
    <PageBody>
      <Field label="As at"><input type="date" className={inputCls} value={asOf} onChange={(e) => setAsOf(e.target.value)} /></Field>
      <GapNote />
      <Card><Statement rows={rows} loading={loading} empty="Nothing has been posted yet." /></Card>
      <p className="text-[11px] text-gray-500">Statement of financial position. The year runs from 1 January. Until a year-end close exists, results of earlier years appear inside equity as one line.</p>
    </PageBody>
  )
}

export function CashFlows() {
  const { branchId } = useParams()
  const [from, setFrom] = useState(yearStart())
  const [to, setTo] = useState(today())
  const { rows, loading } = useReport('acct_cash_flow', { p_branch: branchId, p_from: from, p_to: to })
  let last = null
  return (
    <PageBody>
      <div className="flex gap-3">
        <Field label="From"><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
      </div>
      <GapNote />
      <Card>
        {loading ? <Empty>Loading…</Empty> : (
          <table className="w-full text-xs">
            <thead><tr className="border-b"><th className={th} /><th className={thr}>Received</th><th className={thr}>Paid out</th><th className={thr}>Net</th></tr></thead>
            <tbody>
              {rows.map((r, i) => {
                const head = r.line_kind === 'line' && r.section !== last
                if (r.line_kind === 'line') last = r.section
                return (
                  <FragmentCash key={i} head={head ? r.section : null}>
                    <tr className={r.line_kind === 'line' ? '' : 'border-t font-medium'}>
                      <td className="px-3 py-1.5">{r.line_kind === 'line' ? <span className="pl-3">{r.name}</span> : r.name}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{r.receipts == null ? '' : money(r.receipts)}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{r.payments == null ? '' : money(r.payments)}</td>
                      <td className={`px-3 py-1.5 text-right tabular-nums ${r.line_kind === 'check' ? (Number(r.net) === 0 ? 'text-emerald-600' : 'text-amber-600') : ''}`}>{money(r.net)}</td>
                    </tr>
                  </FragmentCash>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>
      <p className="text-[11px] text-gray-500">Direct method. Cash means cash on hand, petty cash, cash in transit, unallocated receipts and payments, and every bank account. Each entry that moves cash is placed by its largest other line; moves between cash accounts cancel out.</p>
    </PageBody>
  )
}

function FragmentCash({ head, children }) {
  return (
    <>
      {head && <tr><td colSpan={4} className="px-3 pb-1 pt-3 text-[11px] font-medium uppercase tracking-wide text-gray-400">{head}</td></tr>}
      {children}
    </>
  )
}