'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import { supabase } from '@/config/supabaseClient'
import { Card, Empty, Field, PageBody, btnCls, btnGhostCls, inputCls } from '@/components/modules/accounting/ui'

const STYLE = { open: 'bg-emerald-50 text-emerald-700', on_hold: 'bg-amber-50 text-amber-700', closed: 'bg-gray-100 text-gray-600' }

export default function PeriodsPage() {
  const { companyId } = useParams()
  const [branches, setBranches] = useState([])
  const [branchId, setBranchId] = useState('')
  const [periods, setPeriods] = useState([])
  const [loading, setLoading] = useState(true)
  const [reopen, setReopen] = useState(null) // { start, reason }
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    ;(async () => {
      const { data, error } = await supabase.from('branches').select('id, name').eq('company', companyId).order('name')
      if (error) return toast.error(error.message || 'Could not load branches')
      setBranches(data || [])
      if (data?.length) setBranchId(data[0].id)
      else setLoading(false)
    })()
  }, [companyId])

  const load = useCallback(async () => {
    if (!branchId) return
    setLoading(true)
    const { data, error } = await supabase
      .from('acct_periods').select('id, period_start, period_end, status, status_reason, changed_at')
      .eq('branch', branchId).order('period_start', { ascending: false })
    if (error) { toast.error(error.message || 'Could not load periods'); setPeriods([]) } else setPeriods(data || [])
    setLoading(false)
  }, [branchId])
  useEffect(() => { load() }, [load])

  async function setStatus(start, status, reason) {
    setBusy(true)
    const { error } = await supabase.rpc('acct_set_period_status', { p_branch: branchId, p_period_start: start, p_status: status, p_reason: reason || null })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not change the period')
    toast.success(status === 'closed' ? 'Period closed' : status === 'on_hold' ? 'Period put on hold' : 'Period reopened')
    setReopen(null)
    load()
  }

  const latestClosed = periods.find((p) => p.status === 'closed')?.period_start

  return (
    <PageBody className="space-y-3 font-sans">
      <Field label="Branch">
        <select className={`${inputCls} w-64`} value={branchId} onChange={(e) => setBranchId(e.target.value)}>
          {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </Field>
      <Card>
        {loading ? <Empty>Loading…</Empty> : periods.length === 0 ? <Empty>No periods yet. A month appears here once something is posted in it.</Empty> : (
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400">
                <th className="px-3 py-2">Period</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Last change</th><th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {periods.map((p) => (
                <tr key={p.id} className="border-b border-gray-50 align-top">
                  <td className="px-3 py-2">{p.period_start} to {p.period_end}</td>
                  <td className="px-3 py-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STYLE[p.status]}`}>{p.status === 'on_hold' ? 'on hold' : p.status}</span>
                    {p.status_reason && <p className="mt-1 text-[11px] text-gray-500">{p.status_reason}</p>}
                  </td>
                  <td className="px-3 py-2 text-gray-500">{String(p.changed_at).slice(0, 10)}</td>
                  <td className="px-3 py-2 text-right">
                    {reopen?.start === p.period_start ? (
                      <span className="flex justify-end gap-2">
                        <input className={`${inputCls} w-56`} placeholder="Reason for reopening" value={reopen.reason} onChange={(e) => setReopen({ ...reopen, reason: e.target.value })} />
                        <button className={btnCls} disabled={busy} onClick={() => setStatus(p.period_start, 'open', reopen.reason)}>Reopen</button>
                        <button className={btnGhostCls} onClick={() => setReopen(null)}>Cancel</button>
                      </span>
                    ) : (
                      <span className="flex justify-end gap-3">
                        {p.status === 'open' && <button className="text-core hover:underline" disabled={busy} onClick={() => setStatus(p.period_start, 'closed')}>Close</button>}
                        {p.status === 'open' && <button className="text-gray-500 hover:underline" disabled={busy} onClick={() => setStatus(p.period_start, 'on_hold')}>Hold</button>}
                        {p.status === 'on_hold' && <button className="text-core hover:underline" disabled={busy} onClick={() => setStatus(p.period_start, 'open')}>Release</button>}
                        {p.status === 'closed' && p.period_start === latestClosed && <button className="text-core hover:underline" onClick={() => setReopen({ start: p.period_start, reason: '' })}>Reopen…</button>}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <p className="text-[11px] text-gray-400">Periods close in order, oldest first. Only the latest closed period can be reopened, and a reason is kept. While a period is closed or on hold, sales and purchases dated in it cannot be saved.</p>
    </PageBody>
  )
}
