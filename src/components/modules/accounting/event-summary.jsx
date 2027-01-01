'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { Card, Empty, Field, PageBody, btnCls, inputCls, money, monthStart, today } from './ui'

export const TYPE_LABELS = {
  sales_invoice: 'Sales invoices', sales_invoice_void: 'Invoices cancelled', goods_received_free: 'Goods received free', sales_credit_note: 'Sales credit notes', sales_delivery: 'Deliveries', sales_return: 'Sales returns',
  customer_receipt: 'Customer receipts', customer_advance: 'Customer deposits', customer_refund: 'Customer refunds', pos_session: 'POS sessions',
  goods_receipt: 'Goods receipts', supplier_bill: 'Supplier bills', supplier_credit: 'Supplier credits', purchase_return: 'Purchase returns',
  supplier_payment: 'Supplier payments', supplier_advance: 'Supplier advances', supplier_refund: 'Supplier refunds',
  stock_adjustment: 'Stock adjustments', stock_transfer_dispatch: 'Transfers sent', stock_transfer_receipt: 'Transfers received',
  stock_transfer_confirmation: 'Transfers confirmed',
  customer_advance_application: 'Deposits applied to invoices', supplier_advance_application: 'Advances applied to bills',
  purchase_return_dispatch: 'Purchase returns sent', purchase_return_writeoff: 'Purchase returns written off',
}
export const typeLabel = (t) => TYPE_LABELS[t] || t

const STATUS_LABEL = { open: 'Open', on_hold: 'On hold', closed: 'Closed', to_close: 'Ready to close', in_progress: 'In progress' }

// Where the books stand: the current month, the last month closed, and this year. Read-only; changes are made under Settings.
function PeriodCard() {
  const { companyId, branchId } = useParams()
  const [info, setInfo] = useState(null)

  useEffect(() => {
    ;(async () => {
      const month = today().slice(0, 8) + '01'
      const live = await supabase.rpc('acct_go_live_status', { p_company: companyId })
      if (live.error) toast.error(live.error.message || 'Could not check whether accounting is live')
      const row = (live.data || []).find((b) => b.branch_id === branchId)
      // Not live: there are no periods and no year to show. Never invent a current month.
      if (!row?.is_live) { setInfo({ live: false }); return }

      const [cur, last, yrs] = await Promise.all([
        supabase.from('acct_periods').select('status').eq('branch', branchId).eq('period_start', month).maybeSingle(),
        supabase.from('acct_periods').select('period_start').eq('branch', branchId).eq('status', 'closed').order('period_start', { ascending: false }).limit(1).maybeSingle(),
        supabase.rpc('acct_year_list', { p_branch: branchId }),
      ])
      if (cur.error) toast.error(cur.error.message || 'Could not load the accounting period')
      if (last.error) toast.error(last.error.message || 'Could not load the last closed month')
      if (yrs.error) toast.error(yrs.error.message || 'Could not load the year status')
      const list = yrs.data || []
      const thisYear = list.find((r) => r.year_start <= today() && today() <= r.year_end)
      const needs = list.find((r) => r.year_status === 'to_close')
      setInfo({ live: true, month, status: cur.data?.status || null, last: last.data?.period_start || null, yearName: thisYear?.year_name || '', yearStatus: thisYear?.year_status || null, needs: needs?.year_name || null })
    })()
  }, [branchId, companyId])

  if (!info) return null
  const settings = `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/settings`

  if (!info.live) {
    return (
      <Card>
        <div className="flex items-center justify-between gap-3 px-3 py-3">
          <div>
            <h3 className="text-xs font-semibold text-slate-900">Accounting period</h3>
            <p className="mt-1 text-xs text-gray-500">Accounting is not live for this branch yet, so there are no periods and no accounting year to show.</p>
          </div>
          <Link className="shrink-0 text-xs text-core hover:underline" href={`${settings}/go-live`}>Go-live settings</Link>
        </div>
      </Card>
    )
  }

  return (
    <Card>
      <div className="flex items-center justify-between border-b border-gray-100 px-3 py-2">
        <h3 className="text-xs font-semibold text-slate-900">Accounting period</h3>
        <Link className="text-xs text-core hover:underline" href={`${settings}/periods`}>Manage periods</Link>
      </div>
      <div className="grid gap-3 p-3 sm:grid-cols-3">
        <div>
          <p className="text-[11px] text-gray-400">Current month ({info.month.slice(0, 7)})</p>
          <p className={`mt-1 text-sm font-semibold ${info.status === 'open' ? 'text-emerald-600' : info.status ? 'text-amber-600' : 'text-gray-500'}`}>{info.status ? STATUS_LABEL[info.status] : 'Nothing posted yet'}</p>
        </div>
        <div><p className="text-[11px] text-gray-400">Last month closed</p><p className="mt-1 text-sm font-semibold text-slate-900">{info.last ? info.last.slice(0, 7) : 'None yet'}</p></div>
        <div>
          <p className="text-[11px] text-gray-400">Accounting year {info.yearName}</p>
          <p className="mt-1 text-sm font-semibold text-slate-900">{info.yearStatus ? STATUS_LABEL[info.yearStatus] : '—'}</p>
          {info.needs && <Link className="text-[11px] text-amber-600 hover:underline" href={`${settings}/year-end`}>{info.needs} is ready to close</Link>}
        </div>
      </div>
    </Card>
  )
}

export default function EventSummary({ onOpenEvents }) {
  const { branchId } = useParams()
  const [from, setFrom] = useState(monthStart())
  const [to, setTo] = useState(today())
  const [rows, setRows] = useState([])
  const [missing, setMissing] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const [{ data, error }, { data: miss, error: me }] = await Promise.all([
      supabase.rpc('acct_event_summary', { p_branch: branchId, p_from: from, p_to: to }),
      supabase.rpc('acct_missing_documents', { p_branch: branchId, p_from: from, p_to: to }),
    ])
    if (error) { toast.error(error.message || 'Could not load the summary'); setRows([]) } else setRows(data || [])
    if (me) { toast.error(me.message || 'Could not check for missing events'); setMissing([]) } else setMissing(miss || [])
    setLoading(false)
  }, [branchId, from, to])
  useEffect(() => { load() }, [load])

  const t = rows.reduce((s, r) => ({ total: s.total + Number(r.total), posted: s.posted + Number(r.posted), pending: s.pending + Number(r.pending), failed: s.failed + Number(r.failed) }), { total: 0, posted: 0, pending: 0, failed: 0 })

  async function retryAll() {
    setBusy(true)
    const { data, error } = await supabase.rpc('acct_retry_events', { p_branch: branchId })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not retry')
    toast.success(`${data} event${data === 1 ? '' : 's'} posted`)
    load()
  }
  async function recordMissing() {
    setBusy(true)
    const { data, error } = await supabase.rpc('acct_emit_missing', { p_branch: branchId, p_from: from, p_to: to })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not record the missing events')
    const r = Array.isArray(data) ? data[0] : data
    if (r?.skipped) toast.warning(`${r.recorded} recorded, ${r.skipped} skipped (closed period or error)`)
    else toast.success(`${r?.recorded ?? 0} recorded`)
    load()
  }

  const Tile = ({ label, value, tone }) => (
    <Card className="p-4"><p className="text-[11px] text-gray-400">{label}</p><p className={`mt-1 text-lg font-semibold ${tone || 'text-slate-900'}`}>{value}</p></Card>
  )

  return (
    <PageBody className="space-y-3 font-sans">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="From"><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
      </div>

      <PeriodCard />

      {loading ? <Empty>Loading…</Empty> : (
        <>
          <div className="grid gap-3 sm:grid-cols-5">
            <Tile label="Events received" value={t.total} />
            <Tile label="Posted to the ledger" value={t.posted} tone="text-emerald-600" />
            <Tile label="Waiting (no rule yet)" value={t.pending} />
            <Tile label="Failed" value={t.failed} tone={t.failed ? 'text-red-600' : undefined} />
            <Tile label="Documents with no event" value={missing.length} tone={missing.length ? 'text-amber-600' : undefined} />
          </div>

          {(t.failed > 0 || t.pending > 0) && (
            <div className="flex items-center gap-3">
              <button className={btnCls} disabled={busy} onClick={retryAll}>{busy ? 'Working…' : 'Retry failed and waiting events'}</button>
              <button className="text-xs text-core hover:underline" onClick={onOpenEvents}>See them in All events</button>
            </div>
          )}

          <Card>
            <div className="border-b border-gray-100 px-3 py-2"><h3 className="text-xs font-semibold text-slate-900">By document type</h3></div>
            {rows.length === 0 ? <Empty>No events in this period.</Empty> : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400">
                    <th className="px-3 py-2">Document</th><th className="px-3 py-2 text-right">Events</th><th className="px-3 py-2 text-right">Posted</th>
                    <th className="px-3 py-2 text-right">Waiting</th><th className="px-3 py-2 text-right">Failed</th><th className="px-3 py-2">Latest</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.source_type} className="border-b border-gray-50">
                      <td className="px-3 py-2">{typeLabel(r.source_type)}</td>
                      <td className="px-3 py-2 text-right">{r.total}</td><td className="px-3 py-2 text-right">{r.posted}</td>
                      <td className="px-3 py-2 text-right">{r.pending}</td>
                      <td className={`px-3 py-2 text-right ${Number(r.failed) ? 'font-semibold text-red-600' : ''}`}>{r.failed}</td>
                      <td className="px-3 py-2">{r.last_event}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          {missing.length > 0 && (
            <Card>
              <div className="flex items-center justify-between border-b border-gray-100 px-3 py-2">
                <h3 className="text-xs font-semibold text-slate-900">Documents with no event</h3>
                <button className={btnCls} disabled={busy} onClick={recordMissing}>{busy ? 'Working…' : 'Record missing events'}</button>
              </div>
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400">
                    <th className="px-3 py-2">Document</th><th className="px-3 py-2">Number</th><th className="px-3 py-2">Date</th><th className="px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {missing.map((m) => (
                    <tr key={`${m.source_type}-${m.source_id}`} className="border-b border-gray-50">
                      <td className="px-3 py-2">{typeLabel(m.source_type)}</td><td className="px-3 py-2">{m.document_no || '—'}</td>
                      <td className="px-3 py-2">{m.document_date}</td><td className="px-3 py-2 text-right">{money(m.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </>
      )}
    </PageBody>
  )
}