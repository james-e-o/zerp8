'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { Card, btnCls, btnGhostCls, inputCls } from './ui'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

function describe(r) {
  const p = r.req_payload || {}
  if (r.req_action === 'change_year_start') return `Year to start in ${MONTHS[(p.month || 1) - 1]}`
  if (r.req_action === 'change_go_live') return `New go-live date ${p.go_live || ''}`
  if (r.req_action === 'period_set') return `${String(p.month || '').slice(0, 7)} to ${String(p.status || '').replace('_', ' ')}${p.reason ? `. Reason: ${p.reason}` : ''}`
  if (r.req_action === 'year_close') return `Year starting ${p.year_start || ''}`
  if (r.req_action === 'change_approval_rules') return `Closing needs approval: ${p.close === false ? 'no' : 'yes'}. Corrections need approval: ${p.correction === false ? 'no' : 'yes'}`
  return ''
}

// Pending change requests. Branch mode lists this branch's requests; company mode lists company-level ones.
export default function ApprovalQueue({ mode = 'branch', refreshKey = 0, onChanged }) {
  const { companyId, branchId } = useParams()
  const [rows, setRows] = useState([])
  const [busy, setBusy] = useState(false)
  const [notes, setNotes] = useState({})

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('acct_change_request_list', { p_company: companyId, p_branch: mode === 'branch' ? branchId : null })
    if (error) {
      if (error.code !== '42501') toast.error(error.message || 'Could not load the requests')
      setRows([])
      return
    }
    setRows(data || [])
  }, [companyId, branchId, mode])
  useEffect(() => { load() }, [load, refreshKey])

  async function decide(id, decision) {
    setBusy(true)
    const { data, error } = await supabase.rpc('acct_decide_change', { p_request: id, p_decision: decision, p_note: notes[id] || null })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not record your decision')
    toast.success(data === 'approved' ? 'Approved and applied' : 'Rejected')
    await load()
    onChanged?.()
  }

  async function cancel(id) {
    setBusy(true)
    const { error } = await supabase.rpc('acct_cancel_change', { p_request: id })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not cancel the request')
    toast.success('Request cancelled')
    await load()
    onChanged?.()
  }

  if (rows.length === 0) return null
  return (
    <Card>
      <p className="border-b border-gray-100 px-3 py-2 text-xs font-semibold text-slate-900">Waiting for approval</p>
      <table className="w-full text-xs">
        <tbody>
          {rows.map((r) => (
            <tr key={r.req_id} className="border-b border-gray-50 align-top">
              <td className="px-3 py-2"><b>{r.req_label}</b>{r.req_branch_name ? ` · ${r.req_branch_name}` : ''}<br /><span className="text-gray-500">{describe(r)}</span>{r.req_note && <span className="block text-gray-400">Note: {r.req_note}</span>}</td>
              <td className="px-3 py-2 text-gray-500">{r.req_by_name || 'A colleague'}<br />{String(r.req_at).slice(0, 10)}</td>
              <td className="px-3 py-2 text-right">
                {r.req_can_decide && (
                  <span className="flex justify-end gap-2">
                    <input className={`${inputCls} w-40`} placeholder="Note (optional)" value={notes[r.req_id] || ''} onChange={(e) => setNotes({ ...notes, [r.req_id]: e.target.value })} />
                    <button className={btnCls} disabled={busy} onClick={() => decide(r.req_id, 'approved')}>Approve</button>
                    <button className={btnGhostCls} disabled={busy} onClick={() => decide(r.req_id, 'rejected')}>Reject</button>
                  </span>
                )}
                {r.req_mine && <button className="text-gray-500 hover:underline" disabled={busy} onClick={() => cancel(r.req_id)}>Cancel my request</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}
