'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { Card, Empty, PageBody, btnCls, btnGhostCls, inputCls, money } from '@/components/modules/accounting/ui'
import { budgetMonths } from '@/components/modules/accounting/budget-years'

const num = (v) => Number(v) || 0

export default function BudgetEditorPage() {
  const { companyId, branchId, budgetId } = useParams()
  const router = useRouter()
  const [head, setHead] = useState(null)
  const [rows, setRows] = useState([]) // { code, name, type, m: string[12] }
  const [accounts, setAccounts] = useState([])
  const [log, setLog] = useState([])
  const [pick, setPick] = useState('')
  const [spread, setSpread] = useState(null) // { code, annual, method, pct: string[12] }
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)

  const months = useMemo(() => (head ? budgetMonths(head.year_start) : []), [head])

  const load = useCallback(async () => {
    setLoading(true)
    const h = await supabase.rpc('acct_budget_header', { p_budget: budgetId })
    if (h.error) { if (h.error.code !== '42501') toast.error(h.error.message || 'Could not open the budget'); setLoading(false); return }
    const header = Array.isArray(h.data) ? h.data[0] : h.data
    setHead(header)
    const [l, g, a] = await Promise.all([
      supabase.rpc('acct_budget_line_list', { p_budget: budgetId }),
      supabase.rpc('acct_budget_log_list', { p_budget: budgetId }),
      header.can_edit ? supabase.rpc('acct_budget_accounts', { p_branch: branchId }) : Promise.resolve({ data: [] }),
    ])
    if (l.error) toast.error(l.error.message || 'Could not load the amounts')
    const ms = budgetMonths(header.year_start)
    const byCode = new Map()
    for (const r of l.data || []) {
      if (!byCode.has(r.account_code)) byCode.set(r.account_code, { code: r.account_code, name: r.account_name, type: r.account_type, m: Array(12).fill('') })
      const i = ms.findIndex((x) => x.value === String(r.month_start).slice(0, 10))
      if (i >= 0) byCode.get(r.account_code).m[i] = String(r.amount)
    }
    setRows([...byCode.values()])
    setLog(g.data || [])
    setAccounts(a.data || [])
    setDirty(false)
    setLoading(false)
  }, [budgetId, branchId])
  useEffect(() => { load() }, [load])

  const editable = !!head?.can_edit
  const setCell = (code, i, v) => { setRows((rs) => rs.map((r) => (r.code === code ? { ...r, m: r.m.map((x, j) => (j === i ? v : x)) } : r))); setDirty(true) }
  const rowTotal = (r) => r.m.reduce((s, x) => s + num(x), 0)
  const sum = (type, i) => rows.filter((r) => r.type === type).reduce((s, r) => s + (i == null ? rowTotal(r) : num(r.m[i])), 0)

  function addAccount() {
    const a = accounts.find((x) => x.account_code === pick)
    if (!a) return toast.error('Choose an account to add')
    if (rows.some((r) => r.code === a.account_code)) return toast.error('That account is already in the budget')
    setRows((rs) => [...rs, { code: a.account_code, name: a.account_name, type: a.account_type, m: Array(12).fill('') }].sort((x, y) => x.code.localeCompare(y.code)))
    setPick(''); setDirty(true)
  }
  const removeRow = (code) => { setRows((rs) => rs.filter((r) => r.code !== code)); setDirty(true) }

  function applySpread() {
    const annual = num(spread.annual)
    if (annual <= 0) return toast.error('Enter the yearly amount')
    let parts
    if (spread.method === 'equal') {
      const each = Math.floor((annual / 12) * 100) / 100
      parts = Array(12).fill(each)
      parts[11] = Math.round((annual - each * 11) * 100) / 100
    } else {
      const total = spread.pct.reduce((s, p) => s + num(p), 0)
      if (Math.abs(total - 100) > 0.001) return toast.error(`The percentages add up to ${total}. They must add up to 100`)
      parts = spread.pct.map((p) => Math.round(((annual * num(p)) / 100) * 100) / 100)
      parts[11] = Math.round((annual - parts.slice(0, 11).reduce((s, x) => s + x, 0)) * 100) / 100
    }
    setRows((rs) => rs.map((r) => (r.code === spread.code ? { ...r, m: parts.map(String) } : r)))
    setSpread(null); setDirty(true)
  }

  async function save(quiet) {
    const lines = rows.flatMap((r) => r.m.map((v, i) => ({ account_code: r.code, month: months[i].value, amount: num(v) })).filter((l) => l.amount !== 0))
    setBusy(true)
    const { error } = await supabase.rpc('acct_budget_save_lines', { p_budget: budgetId, p_lines: lines })
    setBusy(false)
    if (error) { toast.error(error.message || 'Could not save the budget'); return false }
    if (!quiet) toast.success('Budget saved')
    setDirty(false)
    return true
  }

  async function submit() {
    if (dirty && !(await save(true))) return
    setBusy(true)
    const { data, error } = await supabase.rpc('acct_budget_submit', { p_budget: budgetId, p_note: note || null })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not submit the budget')
    toast.success(data === 'approved' ? 'Budget approved' : 'Budget sent for approval')
    setNote(''); load()
  }

  async function decide(decision) {
    setBusy(true)
    const { error } = await supabase.rpc('acct_budget_decide', { p_budget: budgetId, p_decision: decision, p_note: note || null })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not record your decision')
    toast.success(decision === 'approved' ? 'Budget approved' : 'Budget rejected')
    setNote(''); load()
  }

  async function withdraw() {
    setBusy(true)
    const { error } = await supabase.rpc('acct_budget_withdraw', { p_budget: budgetId })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not withdraw the budget')
    toast.success('Budget withdrawn. You can edit it again')
    load()
  }

  async function revise() {
    setBusy(true)
    const { data, error } = await supabase.rpc('acct_budget_create', { p_branch: branchId, p_year_start: head.year_start, p_name: head.budget_name, p_copy_from: budgetId })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not start a revision')
    toast.success('Revision started')
    router.push(`/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/budgeting/${data}`)
  }

  if (loading) return <PageBody><Empty>Loading…</Empty></PageBody>
  if (!head) return <PageBody><Empty>Budget not available.</Empty></PageBody>

  const available = accounts.filter((a) => !rows.some((r) => r.code === a.account_code))
  const profit = sum('revenue') - sum('expense')
  return (
    <PageBody className="space-y-3 font-sans">
      <Card className="space-y-1 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">{head.budget_name} <span className="font-normal text-gray-500">v{head.version} · {head.year_name} · {head.currency}</span></h2>
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-gray-600">{head.status}</span>
        </div>
        {head.status === 'rejected' && head.decision_note && <p className="text-xs text-red-600">Rejected: {head.decision_note}</p>}
        {head.status === 'submitted' && <p className="text-xs text-gray-500">Waiting for approval.</p>}
      </Card>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-xs">
            <thead>
              <tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400">
                <th className="px-3 py-2">Account</th>
                {months.map((m) => <th key={m.value} className="px-1 text-right">{m.label}</th>)}
                <th className="px-3 text-right">Year</th><th />
              </tr>
            </thead>
            <tbody>
              {['revenue', 'expense'].map((type) => (
                <FragmentRows key={type} type={type} rows={rows.filter((r) => r.type === type)} editable={editable} setCell={setCell} rowTotal={rowTotal} removeRow={removeRow} onSpread={(code) => setSpread({ code, annual: '', method: 'equal', pct: Array(12).fill('') })} sum={sum} />
              ))}
              <tr className="bg-gray-50/60 font-semibold">
                <td className="px-3 py-2">Planned profit (loss)</td>
                {months.map((m, i) => <td key={m.value} className="px-1 text-right tabular-nums">{money(sum('revenue', i) - sum('expense', i))}</td>)}
                <td className="px-3 text-right tabular-nums">{money(profit)}</td><td />
              </tr>
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <Empty>No accounts yet. Add revenue and expense accounts below.</Empty>}
      </Card>

      {editable && (
        <Card className="space-y-3 p-4">
          <div className="flex flex-wrap items-end gap-2">
            <select className={`${inputCls} w-72`} value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value="">Add an account…</option>
              {available.map((a) => <option key={a.account_code} value={a.account_code}>{a.account_code} {a.account_name} ({a.account_type})</option>)}
            </select>
            <button className={btnGhostCls} onClick={addAccount}>Add</button>
          </div>
          {spread && (
            <div className="space-y-2 rounded-md border border-gray-100 p-3">
              <p className="text-xs font-semibold text-slate-900">Spread the yearly amount for {spread.code}</p>
              <div className="flex flex-wrap items-end gap-2">
                <input className={`${inputCls} w-40`} type="number" min="0" step="0.01" placeholder="Yearly amount" value={spread.annual} onChange={(e) => setSpread({ ...spread, annual: e.target.value })} />
                <select className={`${inputCls} w-48`} value={spread.method} onChange={(e) => setSpread({ ...spread, method: e.target.value })}>
                  <option value="equal">Equal each month</option>
                  <option value="percent">By percentage</option>
                </select>
                <button className={btnCls} onClick={applySpread}>Apply</button>
                <button className={btnGhostCls} onClick={() => setSpread(null)}>Cancel</button>
              </div>
              {spread.method === 'percent' && (
                <div className="flex flex-wrap gap-1.5">
                  {months.map((m, i) => (
                    <label key={m.value} className="text-[10px] text-gray-500">{m.label}
                      <input className={`${inputCls} block w-16`} type="number" min="0" step="0.01" value={spread.pct[i]} onChange={(e) => setSpread({ ...spread, pct: spread.pct.map((p, j) => (j === i ? e.target.value : p)) })} />
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <input className={`${inputCls} w-72`} placeholder="Note for the approver (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
            <button className={btnGhostCls} disabled={busy || !dirty} onClick={() => save(false)}>Save</button>
            <button className={btnCls} disabled={busy} onClick={submit}>{head.needs_approval ? 'Submit for approval' : 'Submit'}</button>
          </div>
        </Card>
      )}

      {head.can_decide && (
        <Card className="space-y-2 p-4">
          <p className="text-xs font-semibold text-slate-900">Decision</p>
          <input className={`${inputCls} w-96`} placeholder="Note (required if rejecting)" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex gap-2">
            <button className={btnCls} disabled={busy} onClick={() => decide('approved')}>Approve</button>
            <button className={btnGhostCls} disabled={busy} onClick={() => decide('rejected')}>Reject</button>
          </div>
        </Card>
      )}

      <div className="flex gap-3 text-xs">
        {head.status === 'submitted' && <button className="text-core hover:underline" disabled={busy} onClick={withdraw}>Withdraw submission</button>}
        {head.can_revise && <button className="text-core hover:underline" disabled={busy} onClick={revise}>Start a revision</button>}
      </div>

      {log.length > 0 && (
        <Card>
          <p className="border-b border-gray-100 px-3 py-2 text-xs font-semibold text-slate-900">History</p>
          <table className="w-full text-xs">
            <tbody>
              {log.map((g, i) => (
                <tr key={i} className="border-b border-gray-50">
                  <td className="px-3 py-1.5 capitalize">{g.action}</td><td>{g.by_name || ''}</td><td className="text-gray-500">{g.note || ''}</td><td className="px-3 text-right text-gray-400">{String(g.at).slice(0, 16).replace('T', ' ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </PageBody>
  )
}

function FragmentRows({ type, rows, editable, setCell, rowTotal, removeRow, onSpread, sum }) {
  if (rows.length === 0) return null
  return (
    <>
      <tr className="bg-gray-50/40"><td className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-gray-500" colSpan={15}>{type === 'revenue' ? 'Revenue' : 'Expenses'}</td></tr>
      {rows.map((r) => (
        <tr key={r.code} className="border-b border-gray-50">
          <td className="whitespace-nowrap px-3 py-1">{r.code} {r.name}</td>
          {r.m.map((v, i) => (
            <td key={i} className="px-0.5">
              {editable ? <input className="w-full min-w-[64px] rounded border border-gray-200 px-1 py-0.5 text-right text-xs tabular-nums" type="number" min="0" step="0.01" value={v} onChange={(e) => setCell(r.code, i, e.target.value)} /> : <span className="block text-right tabular-nums">{Number(v) ? money(v) : ''}</span>}
            </td>
          ))}
          <td className="px-3 text-right font-medium tabular-nums">{money(rowTotal(r))}</td>
          <td className="whitespace-nowrap pr-2 text-right">
            {editable && (<><button className="text-core hover:underline" onClick={() => onSpread(r.code)}>Spread</button><button className="ml-2 text-gray-400 hover:text-red-600" onClick={() => removeRow(r.code)}>Remove</button></>)}
          </td>
        </tr>
      ))}
      <tr className="border-b border-gray-100 font-medium">
        <td className="px-3 py-1 text-gray-500">Total {type === 'revenue' ? 'revenue' : 'expenses'}</td>
        {Array.from({ length: 12 }, (_, i) => <td key={i} className="px-1 text-right tabular-nums text-gray-600">{money(sum(type, i))}</td>)}
        <td className="px-3 text-right tabular-nums">{money(sum(type))}</td><td />
      </tr>
    </>
  )
}
