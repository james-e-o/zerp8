'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import ApprovalQueue from '@/components/modules/accounting/approval-queue'
import { Card, Empty, PageBody, inputCls, btnGhostCls, monthStart } from '@/components/modules/accounting/ui'

const STYLE = { open: 'bg-emerald-50 text-emerald-700', on_hold: 'bg-amber-50 text-amber-700', closed: 'bg-gray-100 text-gray-600' }
const LABEL = { open: 'Open', on_hold: 'On hold', closed: 'Closed' }

export default function PeriodsPage() {
  const { companyId, branchId } = useParams()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [reopen, setReopen] = useState(null) // { month, reason }
  const [tick, setTick] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase.from('acct_periods').select('period_start, period_end, status, status_reason')
      .eq('branch', branchId).order('period_start', { ascending: false }).limit(36)
    if (error) { toast.error(error.message || 'Could not load the periods'); setRows([]) } else {
      const list = data || []
      const m = monthStart()
      setRows(list.some((r) => r.period_start === m) ? list : [{ period_start: m, period_end: null, status: 'open', status_reason: null }, ...list])
    }
    setTick((t) => t + 1)
    setLoading(false)
  }, [branchId])
  useEffect(() => { load() }, [load])

  async function change(month, status, reason) {
    setBusy(true)
    const { data, error } = await supabase.rpc('acct_request_change', { p_company: companyId, p_branch: branchId, p_action: 'period_set', p_payload: { month, status, reason: reason || null }, p_note: null })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not change the period')
    const row = Array.isArray(data) ? data[0] : data
    toast.success(row?.outcome === 'pending' ? 'Request sent for approval' : `${month.slice(0, 7)} is now ${LABEL[status].toLowerCase()}`)
    setReopen(null)
    load()
  }

  return (
    <PageBody className="space-y-3 font-sans">
      <ApprovalQueue mode="branch" refreshKey={tick} onChanged={load} />
      <Card>
        {loading ? <Empty>Loading…</Empty> : rows.length === 0 ? <Empty>No periods yet. They appear once accounting is live.</Empty> : (
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400">
                <th className="px-3 py-2">Month</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Reason</th><th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.period_start} className="border-b border-gray-50 align-top">
                  <td className="px-3 py-2">{String(p.period_start).slice(0, 7)}</td>
                  <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STYLE[p.status]}`}>{LABEL[p.status]}</span></td>
                  <td className="px-3 py-2 text-gray-500">{p.status_reason || ''}</td>
                  <td className="px-3 py-2 text-right">
                    {reopen?.month === p.period_start ? (
                      <span className="flex justify-end gap-2">
                        <input className={`${inputCls} w-56`} placeholder="Reason for reopening" value={reopen.reason} onChange={(e) => setReopen({ ...reopen, reason: e.target.value })} />
                        <button className="text-core hover:underline" disabled={busy} onClick={() => change(p.period_start, 'open', reopen.reason)}>Reopen</button>
                        <button className={btnGhostCls} onClick={() => setReopen(null)}>Cancel</button>
                      </span>
                    ) : (
                      <span className="flex justify-end gap-3">
                        {p.status === 'open' && <button className="text-core hover:underline" disabled={busy} onClick={() => change(p.period_start, 'on_hold')}>Put on hold</button>}
                        {p.status !== 'closed' && <button className="text-core hover:underline" disabled={busy} onClick={() => change(p.period_start, 'closed')}>Close</button>}
                        {p.status === 'on_hold' && <button className="text-core hover:underline" disabled={busy} onClick={() => change(p.period_start, 'open')}>Reopen</button>}
                        {p.status === 'closed' && <button className="text-core hover:underline" disabled={busy} onClick={() => setReopen({ month: p.period_start, reason: '' })}>Reopen…</button>}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <p className="text-[11px] text-gray-400">
        Periods are calendar months. A month on hold is soft closed: normal posting stops, and approved corrections can still be made. Closing needs the earlier months closed first, and only the latest closed month can be reopened, with a reason. A month in a closed accounting year cannot be changed.
        Closing or reopening needs approval unless you can manage periods or the company has switched approval off (Go-live tab). Every change is recorded with who made it.
      </p>
    </PageBody>
  )
}
