'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import ApprovalQueue from '@/components/modules/accounting/approval-queue'
import { Card, Empty, Field, PageBody, btnCls, btnGhostCls, inputCls } from '@/components/modules/accounting/ui'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function niceDate(iso) {
  return iso ? new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : ''
}

export default function GoLivePage() {
  const { companyId } = useParams()
  const [year, setYear] = useState(null)
  const [month, setMonth] = useState('')
  const [rules, setRules] = useState({ close: true, correction: true })
  const [branches, setBranches] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [dates, setDates] = useState({})
  const [tick, setTick] = useState(0)
  const [cancelFor, setCancelFor] = useState(null) // { branchId, name, p, confirm }
  const [goLiveFor, setGoLiveFor] = useState(null) // { branch, mode: 'today' | 'date', date, done }

  const load = useCallback(async () => {
    setLoading(true)
    const [y, b] = await Promise.all([
      supabase.rpc('acct_company_year', { p_company: companyId }),
      supabase.rpc('acct_go_live_status', { p_company: companyId }),
    ])
    if (y.error) toast.error(y.error.message || 'Could not load the accounting year')
    else {
      const row = Array.isArray(y.data) ? y.data[0] : y.data
      setYear(row || null)
      if (row) { setMonth(row.start_month ?? ''); setRules({ close: row.close_approval, correction: row.correction_approval }) }
    }
    if (b.error) { toast.error(b.error.message || 'Could not load the branches'); setBranches([]) } else setBranches(b.data || [])
    setTick((t) => t + 1)
    setLoading(false)
  }, [companyId])
  useEffect(() => { load() }, [load])

  async function request(action, branchId, payload, okText) {
    setBusy(true)
    const { data, error } = await supabase.rpc('acct_request_change', { p_company: companyId, p_branch: branchId, p_action: action, p_payload: payload, p_note: null })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not make the change')
    const row = Array.isArray(data) ? data[0] : data
    toast.success(row?.outcome === 'pending' ? 'Request sent for approval' : okText)
    setCancelFor(null)
    load()
    window.dispatchEvent(new Event('acct-status-changed'))
  }

  async function openCancel(b) {
    setBusy(true)
    const { data, error } = await supabase.rpc('acct_go_live_cancel_preview', { p_branch: b.branch_id })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not check this branch')
    const p = Array.isArray(data) ? data[0] : data
    setCancelFor({ branchId: b.branch_id, name: b.branch_name, p: p || {}, confirm: '' })
  }

  function openGoLive(b) {
    setGoLiveFor({ branch: b, mode: 'today', date: '', done: false })
  }

  async function confirmGoLive() {
    const { branch, mode, date } = goLiveFor
    const chosen = mode === 'today' ? localToday() : date
    if (year?.start_month == null) return toast.error('Set the accounting year first')
    if (!chosen) return toast.error('Choose the go-live date')
    setBusy(true)
    const { error } = await supabase.rpc('acct_go_live', { p_branch: branch.branch_id, p_go_live: chosen, p_grace_days: 2 })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not switch accounting on')
    toast.success('Accounting is on for this branch')
    setGoLiveFor({ ...goLiveFor, done: true, chosen })
    load()
    window.dispatchEvent(new Event('acct-status-changed'))
  }

  if (loading) return <PageBody><Empty>Loading…</Empty></PageBody>

  const yearSet = year?.start_month != null
  const yearLocked = Boolean(year?.year_closed) || (year?.live_branches ?? 0) > 0

  return (
    <PageBody className="space-y-3 font-sans">
      <ApprovalQueue mode="branch" refreshKey={tick} onChanged={load} />
      <ApprovalQueue mode="company" refreshKey={tick} onChanged={load} />

      <Card className="space-y-3 p-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Accounting year</h2>
          <p className="mt-0.5 text-xs text-gray-500">
            {yearSet
              ? `Current year: ${year?.current_year_name || '—'}. One year for the whole company, 12 months from the 1st of the month you choose. Periods are calendar months.`
              : 'Not set yet. Choose the month your accounting year starts. One year for the whole company, 12 months long. No branch can go live until it is set.'}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Year starts on the 1st of">
            <select className={`${inputCls} w-44`} value={month} disabled={yearLocked} onChange={(e) => setMonth(e.target.value === '' ? '' : Number(e.target.value))}>
              {!yearSet && <option value="">Choose a month</option>}
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
          </Field>
          {!yearLocked && (
            <button className={btnCls} disabled={busy || month === '' || month === year?.start_month}
              onClick={() => request('change_year_start', null, { month }, yearSet ? 'Accounting year changed' : 'Accounting year set')}>
              {yearSet ? 'Save' : 'Set accounting year'}
            </button>
          )}
          {yearSet && !yearLocked && (
            <button className={btnGhostCls} disabled={busy}
              onClick={() => { if (window.confirm('Cancel the accounting year? This needs the owner’s approval. Branches cannot go live until a year is set again.')) request('cancel_year', null, {}, 'Accounting year cancelled') }}>
              Cancel accounting year
            </button>
          )}
        </div>
        <p className="text-[11px] text-gray-400">
          {year?.year_closed ? 'The first accounting year is closed, so the year start can no longer be changed.'
            : year?.live_branches > 0 ? 'Locked while any branch is live. To change or cancel it, cancel go-live on every branch first.'
              : yearSet ? 'No branch is live, so you can change it now without approval. Cancelling the year needs the owner’s approval. It locks as soon as the first branch goes live.'
                : 'Setting the year needs no approval. It locks as soon as the first branch goes live.'}
        </p>
      </Card>

      <Card className="space-y-3 p-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Approval rules</h2>
          <p className="mt-0.5 text-xs text-gray-500">Applies to the whole company. Changing these rules itself needs approval from company accounting approvers (or the owner).</p>
        </div>
        <label className="flex items-center gap-2 text-xs text-gray-700">
          <input type="checkbox" checked={rules.close} onChange={(e) => setRules({ ...rules, close: e.target.checked })} /> Closing or changing an accounting period, and closing a year, needs approval
        </label>
        <label className="flex items-center gap-2 text-xs text-gray-700">
          <input type="checkbox" checked={rules.correction} onChange={(e) => setRules({ ...rules, correction: e.target.checked })} /> Correcting a journal needs approval
        </label>
        <div>
          <button className={btnCls} disabled={busy || (rules.close === year?.close_approval && rules.correction === year?.correction_approval)}
            onClick={() => request('change_approval_rules', null, { close: rules.close, correction: rules.correction }, 'Approval rules changed')}>Save rules</button>
        </div>
        <p className="text-[11px] text-gray-400">Both are on by default. People who can manage periods (admin finance by default) and the owner never need approval for period changes, and every change is recorded with who made and who approved it.</p>
      </Card>

      <Card>
        <p className="border-b border-gray-100 px-3 py-2 text-xs font-semibold text-slate-900">Branches</p>
        {branches.length === 0 ? <Empty>No branches.</Empty> : (
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400">
                <th className="px-3 py-2">Branch</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Opening balances</th><th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {branches.map((b) => (
                <tr key={b.branch_id} className="border-b border-gray-50 align-top">
                  <td className="px-3 py-2">{b.branch_name}<span className="ml-1 text-gray-400">{b.currency}</span></td>
                  <td className="px-3 py-2">
                    {b.is_live ? (
                      <>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">Live from {b.go_live_date}</span>
                        {!b.covered_to && <p className="mt-1 text-[11px] text-amber-600">No subscription coverage yet, so documents are not reaching the ledger.</p>}
                        {b.has_postings && <p className="mt-1 text-[11px] text-gray-400">Entries have been posted, so the go-live date is fixed. Cancelling go-live deletes them.</p>}
                      </>
                    ) : <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-600">Not live</span>}
                  </td>
                  <td className="px-3 py-2 text-gray-500">
                    {!b.is_live ? '' : b.opening_posted ? `Posted (${b.opening_date})` : 'Not entered. You can leave them empty.'}
                    {b.is_live && <Link className="ml-2 text-core hover:underline" href={`/dashboard/company/${companyId}/branches/${b.branch_id}/modules/accounting/general/opening-balances`}>Open</Link>}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {!b.is_live ? (
                      <button className={btnCls} disabled={busy || !yearSet} title={yearSet ? '' : 'Set the accounting year first'} onClick={() => openGoLive(b)}>Go live…</button>
                    ) : !b.has_postings && !b.pending_request ? (
                      <span className="flex justify-end gap-2">
                        <input type="date" className={inputCls} value={dates[b.branch_id] || ''} onChange={(e) => setDates({ ...dates, [b.branch_id]: e.target.value })} />
                        <button className={btnGhostCls} disabled={busy || !dates[b.branch_id]} onClick={() => request('change_go_live', b.branch_id, { go_live: dates[b.branch_id] }, 'Go-live date changed')}>Change go-live date</button>
                      </span>
                    ) : b.pending_request ? <span className="text-[11px] text-gray-400">Change waiting for approval</span> : null}
                    {b.is_live && (
                      <div className="mt-1 flex justify-end">
                        <button className="text-[11px] text-red-600 hover:underline" disabled={busy} onClick={() => openCancel(b)}>Cancel go-live…</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {goLiveFor && (() => {
        const b = goLiveFor.branch
        const covered = Boolean(b.covered_to)
        const chosen = goLiveFor.mode === 'today' ? localToday() : goLiveFor.date
        const openingHref = `/dashboard/company/${companyId}/branches/${b.branch_id}/modules/accounting/general/opening-balances`
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
            <div className="w-full max-w-md space-y-3 rounded-lg bg-white p-5 shadow-xl">
              {goLiveFor.done ? (
                <>
                  <h2 className="text-sm font-semibold text-slate-900">Accounting is on for {b.branch_name}</h2>
                  <p className="text-xs text-gray-600">It is live from {niceDate(goLiveFor.chosen)}. Documents from that date on now reach the books.</p>
                  <div className="rounded-md border border-gray-100 bg-gray-50 p-3 text-xs text-gray-700">
                    <p className="font-medium text-slate-900">Next: opening balances (optional)</p>
                    <p className="mt-1">If this branch already has stock, customers who owe you, suppliers you owe, or money in the bank, enter them now so the books start correct. You can leave them empty.</p>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button className={btnGhostCls} onClick={() => setGoLiveFor(null)}>Later</button>
                    <Link className={btnCls} href={openingHref}>Enter opening balances</Link>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="text-sm font-semibold text-slate-900">Go live: {b.branch_name}</h2>
                  <ul className="space-y-1 text-xs">
                    <li className="text-emerald-700">&#10003; Accounting year is set ({year?.current_year_name || 'set'})</li>
                    {covered
                      ? <li className="text-emerald-700">&#10003; Subscription covers this branch until {niceDate(b.covered_to)}</li>
                      : <li className="text-amber-700">&#9888; No subscription coverage found for this branch, so it cannot go live yet</li>}
                  </ul>

                  <div className="space-y-2 text-xs">
                    <p className="font-medium text-slate-900">When should accounting start?</p>
                    <label className="flex items-start gap-2">
                      <input type="radio" className="mt-0.5" checked={goLiveFor.mode === 'today'} onChange={() => setGoLiveFor({ ...goLiveFor, mode: 'today' })} />
                      <span>Go live today <span className="text-gray-500">({niceDate(localToday())})</span></span>
                    </label>
                    <label className="flex items-start gap-2">
                      <input type="radio" className="mt-0.5" checked={goLiveFor.mode === 'date'} onChange={() => setGoLiveFor({ ...goLiveFor, mode: 'date' })} />
                      <span>Choose a date</span>
                    </label>
                    {goLiveFor.mode === 'date' && (
                      <input type="date" className={`${inputCls} ml-5 w-44`} value={goLiveFor.date} onChange={(e) => setGoLiveFor({ ...goLiveFor, date: e.target.value })} />
                    )}
                  </div>

                  <p className="text-[11px] text-gray-500">
                    Documents dated before this date never reach the books. Pick an earlier date only if the branch was already trading and you want those months in the books. It cannot be earlier than the day your Accounting subscription started. You can change the date until the first entry is posted.
                  </p>

                  <div className="flex justify-end gap-2">
                    <button className={btnGhostCls} disabled={busy} onClick={() => setGoLiveFor(null)}>Cancel</button>
                    <button className={btnCls} disabled={busy || !covered || !chosen} onClick={confirmGoLive}>
                      {chosen ? `Go live from ${niceDate(chosen)}` : 'Go live'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )
      })()}

      {cancelFor && (() => {
        const p = cancelFor.p
        const hasEntries = !p.can_cancel_plainly
        return (
          <Card className="space-y-2 border-red-200 p-4">
            <h2 className="text-sm font-semibold text-red-700">Cancel go-live for {cancelFor.name}</h2>
            {hasEntries ? (
              <>
                <p className="text-xs text-gray-700">
                  This branch has accounting entries. Cancelling go-live <strong>deletes all of them</strong>: {Number(p.journals || 0)} journals, {Number(p.events || 0)} accounting events,
                  {' '}{Number(p.opening_entries || 0) > 0 ? 'the opening balances, ' : ''}{Number(p.assets || 0)} fixed assets in the register, {Number(p.statements || 0)} bank statements, and any income and expense entries,
                  tax settlements, issued statements and periods. Documents in Sales, Purchases and Inventory are not touched. This cannot be undone.
                </p>
                <Field label="Type DELETE to confirm">
                  <input className={`${inputCls} w-40`} value={cancelFor.confirm} onChange={(e) => setCancelFor({ ...cancelFor, confirm: e.target.value })} />
                </Field>
              </>
            ) : (
              <p className="text-xs text-gray-700">Nothing has been posted for this branch. Accounting will simply be switched off for it.</p>
            )}
            <p className="text-[11px] text-gray-400">Branch finance and branch head send this for approval by admin finance or admin management. They, and the owner, can do it directly.</p>
            <div className="flex gap-2">
              <button className={btnCls} disabled={busy || (hasEntries && cancelFor.confirm !== 'DELETE')}
                onClick={() => request('cancel_go_live', cancelFor.branchId, hasEntries ? { confirm: cancelFor.confirm } : {}, 'Go-live cancelled')}>
                {hasEntries ? 'Delete entries and cancel go-live' : 'Cancel go-live'}
              </button>
              <button className={btnGhostCls} onClick={() => setCancelFor(null)}>Keep it live</button>
            </div>
          </Card>
        )
      })()}

      <p className="text-[11px] text-gray-400">
        Each branch goes live on its own date and has its own opening balances, which may be left empty. The go-live date can be changed until the first accounting entry is posted (reverse the opening balances first). After that it is fixed.
      </p>
    </PageBody>
  )
}