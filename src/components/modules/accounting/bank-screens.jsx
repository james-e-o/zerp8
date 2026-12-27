'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import { Card, Empty, Field, PageBody, btnCls, btnGhostCls, inputCls, money, monthStart, today } from './ui'
import  supabase  from '@/config/supabaseClient'

const th = 'px-3 py-2 text-left text-[11px] font-medium text-gray-500'
const thr = 'px-3 py-2 text-right text-[11px] font-medium text-gray-500'
const base = (p) => `/dashboard/company/${p.companyId}/branches/${p.branchId}/modules/accounting/cash-and-bank`

function useRpc(name, args) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const key = JSON.stringify(args)
  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase.rpc(name, args)
    if (error) { toast.error(error.message || 'Could not load'); setRows([]) } else setRows(data || [])
    setLoading(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, key])
  useEffect(() => { load() }, [load])
  return { rows, loading, reload: load }
}

async function call(name, args, ok) {
  const { error } = await supabase.rpc(name, args)
  if (error) { toast.error(error.message || 'Something went wrong'); return false }
  if (ok) toast.success(ok)
  return true
}

// ---------------------------------------------------------------- Reconciliation: the bank accounts
export function BankOverview() {
  const p = useParams()
  const asOf = today()
  const { rows, loading } = useRpc('acct_bank_overview', { p_branch: p.branchId, p_as_of: asOf })
  return (
    <PageBody>
      <Card>
        {loading ? <Empty>Loading…</Empty> : rows.length === 0 ? <Empty>No bank accounts yet. Add one under Bank accounts.</Empty> : (
          <table className="w-full text-xs">
            <thead><tr className="border-b"><th className={th}>Account</th><th className={th}>Bank</th><th className={thr}>Ledger balance</th><th className={thr}>Entries not on a statement</th><th className={th}>Reconciled to</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.bank_id} className="border-b last:border-0">
                  <td className="px-3 py-2">{r.code} · {r.name}</td>
                  <td className="px-3 py-2">{[r.bank_name, r.account_number].filter(Boolean).join(' · ')}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(r.ledger_balance)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.unmatched_ledger_lines}</td>
                  <td className="px-3 py-2">{r.last_reconciled_to || 'Never'}</td>
                  <td className="px-3 py-2 text-right"><Link className="text-core hover:underline" href={`${base(p)}/reconciliation/${r.bank_id}`}>Statements</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </PageBody>
  )
}

// ---------------------------------------------------------------- Statements of one bank account
export function BankStatements() {
  const p = useParams()
  const { rows, loading, reload } = useRpc('acct_bank_statement_list', { p_branch: p.branchId, p_bank: p.bankId })
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ from: monthStart(), to: today(), opening: '', closing: '', text: '' })
  const [saving, setSaving] = useState(false)

  // one line per row: date, description, reference, amount   (money in +, money out -)
  const parse = (text) => {
    const out = []
    for (const raw of text.split('\n')) {
      const line = raw.trim()
      if (!line) continue
      const parts = line.split(/\t|,/).map((x) => x.trim())
      if (parts.length < 2) throw new Error(`Cannot read this line: ${line}`)
      const amount = Number(String(parts[parts.length - 1]).replace(/[^0-9.\-]/g, ''))
      if (!Number.isFinite(amount) || amount === 0) throw new Error(`The amount is missing on: ${line}`)
      out.push({ date: parts[0], description: parts[1] || '', reference: parts.length > 3 ? parts[2] : '', amount })
    }
    return out
  }

  const save = async () => {
    let lines
    try { lines = parse(f.text) } catch (e) { toast.error(e.message); return }
    if (f.opening === '' || f.closing === '') { toast.error('Enter the opening and closing balances'); return }
    setSaving(true)
    const { data, error } = await supabase.rpc('acct_bank_statement_create', {
      p_branch: p.branchId, p_bank: p.bankId, p_from: f.from, p_to: f.to,
      p_opening: Number(f.opening), p_closing: Number(f.closing), p_lines: lines,
    })
    setSaving(false)
    if (error) { toast.error(error.message || 'Could not save the statement'); return }
    toast.success('Statement saved')
    setOpen(false)
    setF({ from: monthStart(), to: today(), opening: '', closing: '', text: '' })
    reload()
    return data
  }

  return (
    <PageBody>
      <div className="flex items-center justify-between">
        <Link className="text-xs text-gray-500 hover:underline" href={`${base(p)}/reconciliation`}>← Bank accounts</Link>
        <button className={btnCls} onClick={() => setOpen((v) => !v)}>{open ? 'Cancel' : 'New statement'}</button>
      </div>
      {open && (
        <Card className="space-y-3 p-4">
          <div className="flex flex-wrap gap-3">
            <Field label="From"><input type="date" className={inputCls} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field>
            <Field label="To"><input type="date" className={inputCls} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
            <Field label="Opening balance"><input type="number" step="0.01" className={inputCls} value={f.opening} onChange={(e) => setF({ ...f, opening: e.target.value })} /></Field>
            <Field label="Closing balance"><input type="number" step="0.01" className={inputCls} value={f.closing} onChange={(e) => setF({ ...f, closing: e.target.value })} /></Field>
          </div>
          <Field label="Statement lines: date (YYYY-MM-DD), description, amount. One per line; money in is +, money out is -">
            <textarea rows={8} className={`${inputCls} font-mono`} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })}
              placeholder={'2026-12-01, Transfer from customer, 150000\n2026-12-03, Bank charges, -250'} />
          </Field>
          <button className={btnCls} disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save statement'}</button>
        </Card>
      )}
      <Card>
        {loading ? <Empty>Loading…</Empty> : rows.length === 0 ? <Empty>No statements yet.</Empty> : (
          <table className="w-full text-xs">
            <thead><tr className="border-b"><th className={th}>Period</th><th className={thr}>Opening</th><th className={thr}>Closing</th><th className={thr}>Lines</th><th className={thr}>Unmatched</th><th className={th}>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b last:border-0">
                  <td className="px-3 py-2">{r.period_from} to {r.period_to}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(r.opening_balance)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(r.closing_balance)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.lines}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.unmatched}</td>
                  <td className="px-3 py-2">{r.status === 'reconciled' ? 'Reconciled' : 'Open'}</td>
                  <td className="px-3 py-2 text-right"><Link className="text-core hover:underline" href={`${base(p)}/reconciliation/${p.bankId}/${r.id}`}>Open</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </PageBody>
  )
}

// ---------------------------------------------------------------- One statement: match and complete
export function StatementDetail() {
  const p = useParams()
  const lines = useRpc('acct_bank_statement_lines_list', { p_statement: p.statementId })
  const recon = useRpc('acct_bank_reconciliation', { p_statement: p.statementId })
  const open = useRpc('acct_bank_open_ledger_lines', { p_statement: p.statementId })
  const [pick, setPick] = useState({})
  const [busy, setBusy] = useState(false)
  const all = () => { lines.reload(); recon.reload(); open.reload() }

  const match = async (lineId, journalLine) => {
    if (!journalLine) { toast.error('Choose the ledger entry to match'); return }
    setBusy(true)
    const ok = await call('acct_bank_match', { p_stmt_line: lineId, p_journal_line: journalLine }, 'Matched')
    setBusy(false)
    if (ok) all()
  }
  const unmatch = async (lineId) => { setBusy(true); const ok = await call('acct_bank_unmatch', { p_stmt_line: lineId }, 'Match removed'); setBusy(false); if (ok) all() }
  const matchSuggested = async () => {
    setBusy(true)
    let n = 0
    for (const l of lines.rows.filter((x) => !x.matched_line && x.suggestion_line)) {
      const { error } = await supabase.rpc('acct_bank_match', { p_stmt_line: l.line_id, p_journal_line: l.suggestion_line })
      if (error) { toast.error(error.message || 'A match failed'); break }
      n += 1
    }
    setBusy(false)
    if (n) toast.success(`${n} matched`)
    else toast.message('No suggestions to accept')
    all()
  }
  const complete = async () => { setBusy(true); const ok = await call('acct_bank_reconcile_complete', { p_statement: p.statementId }, 'Statement reconciled'); setBusy(false); if (ok) all() }

  const diff = recon.rows.find((r) => r.line_key === 'diff')
  const unmatched = lines.rows.filter((x) => !x.matched_line).length

  return (
    <PageBody>
      <div className="flex items-center justify-between">
        <Link className="text-xs text-gray-500 hover:underline" href={`${base(p)}/reconciliation/${p.bankId}`}>← Statements</Link>
        <div className="flex gap-2">
          <button className={btnGhostCls} disabled={busy || !lines.rows.some((x) => !x.matched_line && x.suggestion_line)} onClick={matchSuggested}>Accept all suggestions</button>
          <button className={btnCls} disabled={busy || unmatched > 0 || !diff || Number(diff.amount) !== 0} onClick={complete}>Complete reconciliation</button>
        </div>
      </div>

      <Card>
        {recon.loading ? <Empty>Loading…</Empty> : (
          <table className="w-full text-xs"><tbody>
            {recon.rows.map((r) => (
              <tr key={r.line_key} className={`border-b last:border-0 ${['expected', 'closing', 'diff'].includes(r.line_key) ? 'font-medium' : ''}`}>
                <td className="px-3 py-2">{r.label}</td><td className="px-3 py-2 text-right tabular-nums">{money(r.amount)}</td>
              </tr>
            ))}
          </tbody></table>
        )}
      </Card>

      <Card>
        {lines.loading ? <Empty>Loading…</Empty> : lines.rows.length === 0 ? <Empty>This statement has no lines.</Empty> : (
          <table className="w-full text-xs">
            <thead><tr className="border-b"><th className={th}>Date</th><th className={th}>Statement line</th><th className={thr}>Amount</th><th className={th}>Matched with</th><th /></tr></thead>
            <tbody>
              {lines.rows.map((l) => (
                <tr key={l.line_id} className="border-b last:border-0">
                  <td className="px-3 py-2">{l.line_date}</td>
                  <td className="px-3 py-2">{l.description}{l.reference ? ` · ${l.reference}` : ''}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(l.amount)}</td>
                  <td className="px-3 py-2">
                    {l.matched_line ? `${l.matched_journal_no} (${l.matched_date})` : (
                      <select className={inputCls} value={pick[l.line_id] ?? l.suggestion_line ?? ''} onChange={(e) => setPick({ ...pick, [l.line_id]: e.target.value })}>
                        <option value="">Choose a ledger entry…</option>
                        {open.rows.filter((o) => Number(o.amount) === Number(l.amount)).map((o) => (
                          <option key={o.line_id} value={o.line_id}>{o.journal_no} · {o.entry_date} · {o.description || ''}</option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {l.matched_line
                      ? <button className="text-gray-500 hover:underline" disabled={busy} onClick={() => unmatch(l.line_id)}>Remove match</button>
                      : <button className="text-core hover:underline" disabled={busy} onClick={() => match(l.line_id, pick[l.line_id] ?? l.suggestion_line)}>Match</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <p className="text-[11px] text-gray-500">A statement line with no ledger entry (a bank charge, interest) is booked first as a cash payments or cash receipts journal under General, then matched here.</p>
    </PageBody>
  )
}

// ---------------------------------------------------------------- Unallocated receipts and payments
export function Unallocated() {
  const p = useParams()
  const items = useRpc('acct_unallocated_items', { p_branch: p.branchId })
  const opts = useRpc('acct_settlement_options', { p_branch: p.branchId })
  const [pick, setPick] = useState({})
  const [busy, setBusy] = useState(false)
  const allocate = async (id) => {
    if (!pick[id]) { toast.error('Choose the account first'); return }
    setBusy(true)
    const ok = await call('acct_allocate_unallocated', { p_line: id, p_account_id: pick[id] }, 'Allocated')
    setBusy(false)
    if (ok) items.reload()
  }
  return (
    <PageBody>
      <Card>
        {items.loading ? <Empty>Loading…</Empty> : items.rows.length === 0 ? <Empty>Nothing is waiting for an account.</Empty> : (
          <table className="w-full text-xs">
            <thead><tr className="border-b"><th className={th}>Date</th><th className={th}>Entry</th><th className={th}>Description</th><th className={th}>Money</th><th className={thr}>Amount</th><th className={th}>Account</th><th /></tr></thead>
            <tbody>
              {items.rows.map((r) => (
                <tr key={r.line_id} className="border-b last:border-0">
                  <td className="px-3 py-2">{r.entry_date}</td>
                  <td className="px-3 py-2">{r.journal_no}</td>
                  <td className="px-3 py-2">{r.description}</td>
                  <td className="px-3 py-2">{r.direction === 'received' ? 'Received' : 'Paid out'}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(r.amount)}</td>
                  <td className="px-3 py-2">
                    <select className={inputCls} value={pick[r.line_id] || ''} onChange={(e) => setPick({ ...pick, [r.line_id]: e.target.value })}>
                      <option value="">Choose…</option>
                      {opts.rows.map((o) => <option key={o.account_id} value={o.account_id}>{o.code} · {o.name}</option>)}
                    </select>
                  </td>
                  <td className="px-3 py-2 text-right"><button className="text-core hover:underline" disabled={busy} onClick={() => allocate(r.line_id)}>Allocate</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <p className="text-[11px] text-gray-500">Money recorded in Sales or Procurement without a bank or cash account waits here, in the account Unallocated receipts and payments (1160). Allocating moves it to the account you choose.</p>
    </PageBody>
  )
}

// ---------------------------------------------------------------- Payment routing
export function PaymentRouting() {
  const p = useParams()
  const list = useRpc('acct_method_account_list', { p_branch: p.branchId })
  const opts = useRpc('acct_settlement_options', { p_branch: p.branchId })
  const [newMethod, setNewMethod] = useState('')
  const [busy, setBusy] = useState(false)
  const set = async (method, accountId) => {
    setBusy(true)
    const ok = await call('acct_set_method_account', { p_branch: p.branchId, p_method: method, p_account_id: accountId || null }, accountId ? 'Saved' : 'Removed')
    setBusy(false)
    if (ok) list.reload()
  }
  return (
    <PageBody>
      <Card>
        {list.loading ? <Empty>Loading…</Empty> : (
          <table className="w-full text-xs">
            <thead><tr className="border-b"><th className={th}>Payment method</th><th className={thr}>Payments recorded</th><th className={th}>Posts to</th></tr></thead>
            <tbody>
              {list.rows.length === 0 && <tr><td colSpan={3}><Empty>No payment methods have been used yet. Add one below.</Empty></td></tr>}
              {list.rows.map((r) => (
                <tr key={r.method} className="border-b last:border-0">
                  <td className="px-3 py-2 capitalize">{r.method}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.used_in_payments}</td>
                  <td className="px-3 py-2">
                    <select className={inputCls} disabled={busy} value={r.account_id || ''} onChange={(e) => set(r.method, e.target.value)}>
                      <option value="">{r.method === 'cash' ? 'Cash on hand (default)' : 'Unallocated receipts and payments (default)'}</option>
                      {opts.rows.map((o) => <option key={o.account_id} value={o.account_id}>{o.code} · {o.name}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <div className="flex items-end gap-2">
        <Field label="Add a method"><input className={inputCls} value={newMethod} onChange={(e) => setNewMethod(e.target.value)} placeholder="for example transfer" /></Field>
        <button className={btnGhostCls} disabled={busy || !newMethod.trim() || !opts.rows.length}
          onClick={async () => { await set(newMethod, opts.rows[0].account_id); setNewMethod('') }}>Add</button>
      </div>
      <p className="text-[11px] text-gray-500">When a payment has no bank or cash account chosen, its method decides where it posts. A method with nothing set posts to Unallocated receipts and payments, except cash, which posts to Cash on hand.</p>
    </PageBody>
  )
}
