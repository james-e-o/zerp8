'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import ApprovalQueue from '@/components/modules/accounting/approval-queue'
import { Card, Empty, Field, PageBody, btnCls, btnGhostCls, inputCls } from '@/components/modules/accounting/ui'

// This branch only. The accounting year and the approval rules are company settings.
export default function GoLivePage() {
  const { companyId, branchId } = useParams()
  const [row, setRow] = useState(null)
  const [year, setYear] = useState(null)
  const [date, setDate] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [tick, setTick] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    const [b, y] = await Promise.all([
      supabase.rpc('acct_go_live_status', { p_company: companyId }),
      supabase.rpc('acct_company_year', { p_company: companyId }),
    ])
    if (b.error) { toast.error(b.error.message || 'Could not load the go-live status'); setRow(null) } else setRow((b.data || []).find((r) => r.branch_id === branchId) || null)
    if (!y.error) setYear(Array.isArray(y.data) ? y.data[0] : y.data)
    setTick((t) => t + 1)
    setLoading(false)
  }, [companyId, branchId])
  useEffect(() => { load() }, [load])

  async function goLive() {
    if (!date) return toast.error('Choose the go-live date')
    if (!window.confirm(`Switch accounting on for this branch from ${date}?`)) return
    setBusy(true)
    const { error } = await supabase.rpc('acct_go_live', { p_branch: branchId, p_go_live: date, p_grace_days: 2 })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not switch accounting on')
    toast.success('Accounting is on for this branch. Enter its opening balances next')
    load()
  }

  async function changeDate() {
    if (!date) return toast.error('Choose the new go-live date')
    setBusy(true)
    const { data, error } = await supabase.rpc('acct_request_change', { p_company: companyId, p_branch: branchId, p_action: 'change_go_live', p_payload: { go_live: date }, p_note: null })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not change the go-live date')
    const r = Array.isArray(data) ? data[0] : data
    toast.success(r?.outcome === 'pending' ? 'Request sent for approval' : 'Go-live date changed')
    load()
  }

  if (loading) return <PageBody><Empty>Loading…</Empty></PageBody>
  return (
    <PageBody className="space-y-3 font-sans">
      <ApprovalQueue mode="branch" refreshKey={tick} onChanged={load} />
      <Card className="space-y-3 p-4">
        <h2 className="text-sm font-semibold text-slate-900">Go-live</h2>
        {!row ? <p className="text-xs text-gray-500">This branch was not found.</p> : row.is_live ? (
          <>
            <p className="text-xs text-gray-700">Accounting is on for this branch from <b>{row.go_live_date}</b>.</p>
            {!row.covered_to && <p className="text-[11px] text-amber-600">No subscription coverage yet, so documents are not reaching the ledger.</p>}
            <p className="text-xs text-gray-500">
              Opening balances: {row.opening_posted ? `posted (${row.opening_date})` : 'not entered. You can leave them empty.'}{' '}
              <Link className="text-core hover:underline" href={`/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/general/opening-balances`}>Open</Link>
            </p>
            {row.has_postings ? <p className="text-[11px] text-gray-400">Entries have been posted, so the go-live date is fixed.</p> : row.pending_request ? <p className="text-[11px] text-gray-400">A change is waiting for approval.</p> : (
              <div className="flex flex-wrap items-end gap-2">
                <Field label="New go-live date"><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
                <button className={btnGhostCls} disabled={busy || !date} onClick={changeDate}>Change go-live date</button>
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Go-live date"><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <button className={btnCls} disabled={busy} onClick={goLive}>Go live</button>
          </div>
        )}
        <p className="text-[11px] text-gray-400">
          Accounting year: {year?.current_year_name || 'not set'}. The accounting year and approval rules are set for the whole company under Company accounting, Settings.
          The go-live date can be changed until the first accounting entry is posted (reverse opening balances first). After that it is fixed.
        </p>
      </Card>
    </PageBody>
  )
}
