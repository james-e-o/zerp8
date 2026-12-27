'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import { Card, Empty, Field, PageBody, btnCls, btnGhostCls, inputCls, money, monthStart, today } from './ui'
import  supabase  from '@/config/supabaseClient'

const th = 'px-3 py-2 text-left text-[11px] font-medium text-gray-500'
const thr = 'px-3 py-2 text-right text-[11px] font-medium text-gray-500'
const blank = () => ({ date: today(), account: '', description: '', reference: '', counterparty: '', net: '', tax: '', recoverable: true, mode: 'now', settle: '' })

export function IncomeExpenses({ kind }) {
  const { branchId } = useParams()
  const isExp = kind === 'expense'
  const [from, setFrom] = useState(monthStart())
  const [to, setTo] = useState(today())
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [accounts, setAccounts] = useState([])
  const [banks, setBanks] = useState([])
  const [open, setOpen] = useState(false)
  const [f, setF] = useState(blank())
  const [busy, setBusy] = useState(false)
  const [settling, setSettling] = useState(null)   // { id, account, date }

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase.rpc('acct_ie_list', { p_branch: branchId, p_kind: kind, p_from: from, p_to: to })
    if (error) { toast.error(error.message || 'Could not load entries'); setRows([]) } else setRows(data || [])
    setLoading(false)
  }, [branchId, kind, from, to])
  useEffect(() => { load() }, [load])

  useEffect(() => {
    (async () => {
      const [a, b] = await Promise.all([
        supabase.rpc('acct_ie_accounts', { p_branch: branchId, p_kind: kind }),
        supabase.rpc('acct_settlement_options', { p_branch: branchId }),
      ])
      if (a.error) toast.error(a.error.message || 'Could not load accounts'); else setAccounts(a.data || [])
      if (b.error) toast.error(b.error.message || 'Could not load bank accounts'); else setBanks(b.data || [])
    })()
  }, [branchId, kind])

  const save = async () => {
    if (!f.account) { toast.error(`Choose the ${kind} account`); return }
    if (f.mode === 'now' && !f.settle) { toast.error('Choose the bank or cash account'); return }
    setBusy(true)
    const { error } = await supabase.rpc('acct_ie_create', {
      p_branch: branchId, p_kind: kind, p_date: f.date, p_account: f.account, p_description: f.description, p_reference: f.reference,
      p_counterparty: f.counterparty, p_net: Number(f.net), p_tax: Number(f.tax || 0), p_tax_recoverable: f.recoverable,
      p_settle_mode: f.mode, p_settle_account: f.mode === 'now' ? f.settle : null,
    })
    setBusy(false)
    if (error) { toast.error(error.message || 'Could not save'); return }
    toast.success(isExp ? 'Expense recorded' : 'Income recorded')
    setOpen(false); setF(blank()); load()
  }

  const settle = async () => {
    if (!settling.account) { toast.error('Choose the bank or cash account'); return }
    setBusy(true)
    const { error } = await supabase.rpc('acct_ie_settle', { p_entry: settling.id, p_account: settling.account, p_date: settling.date })
    setBusy(false)
    if (error) { toast.error(error.message || 'Could not settle'); return }
    toast.success(isExp ? 'Payment recorded' : 'Receipt recorded')
    setSettling(null); load()
  }

  const voidEntry = async (id) => {
    const reason = window.prompt('Reason for voiding this entry?')
    if (!reason) return
    setBusy(true)
    const { error } = await supabase.rpc('acct_ie_void', { p_entry: id, p_reason: reason })
    setBusy(false)
    if (error) { toast.error(error.message || 'Could not void'); return }
    toast.success('Entry voided')
    load()
  }

  const total = rows.filter((r) => r.status === 'posted').reduce((s, r) => s + Number(r.total), 0)

  return (
    <PageBody>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex gap-3">
          <Field label="From"><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="To"><input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        </div>
        <button className={btnCls} onClick={() => setOpen((v) => !v)}>{open ? 'Cancel' : isExp ? 'New expense' : 'New income'}</button>
      </div>

      {open && (
        <Card className="space-y-3 p-4">
          <div className="flex flex-wrap gap-3">
            <Field label="Date"><input type="date" className={inputCls} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
            <Field label={isExp ? 'Expense account' : 'Income account'}>
              <select className={inputCls} value={f.account} onChange={(e) => setF({ ...f, account: e.target.value })}>
                <option value="">Choose…</option>
                {accounts.map((a) => <option key={a.account_id} value={a.account_id}>{a.code} · {a.name}</option>)}
              </select>
            </Field>
            <Field label="Description"><input className={`${inputCls} w-64`} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
            <Field label="Reference"><input className={inputCls} value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></Field>
            <Field label={isExp ? 'Paid to' : 'Received from'}><input className={inputCls} value={f.counterparty} onChange={(e) => setF({ ...f, counterparty: e.target.value })} /></Field>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Amount before tax"><input type="number" step="0.01" className={inputCls} value={f.net} onChange={(e) => setF({ ...f, net: e.target.value })} /></Field>
            <Field label="Tax"><input type="number" step="0.01" className={inputCls} value={f.tax} onChange={(e) => setF({ ...f, tax: e.target.value })} /></Field>
            {isExp && (
              <label className="flex items-center gap-2 pb-1.5 text-xs text-gray-600">
                <input type="checkbox" checked={f.recoverable} onChange={(e) => setF({ ...f, recoverable: e.target.checked })} /> Tax can be claimed back
              </label>
            )}
            <Field label={isExp ? 'Payment' : 'Receipt'}>
              <select className={inputCls} value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}>
                <option value="now">{isExp ? 'Paid now' : 'Received now'}</option>
                <option value="later">{isExp ? 'Still to pay' : 'Still to receive'}</option>
              </select>
            </Field>
            {f.mode === 'now' && (
              <Field label={isExp ? 'Paid from' : 'Paid into'}>
                <select className={inputCls} value={f.settle} onChange={(e) => setF({ ...f, settle: e.target.value })}>
                  <option value="">Choose…</option>
                  {banks.map((b) => <option key={b.account_id} value={b.account_id}>{b.code} · {b.name}</option>)}
                </select>
              </Field>
            )}
          </div>
          <button className={btnCls} disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
        </Card>
      )}

      {settling && (
        <Card className="flex flex-wrap items-end gap-3 p-4">
          <Field label="Date"><input type="date" className={inputCls} value={settling.date} onChange={(e) => setSettling({ ...settling, date: e.target.value })} /></Field>
          <Field label={isExp ? 'Paid from' : 'Paid into'}>
            <select className={inputCls} value={settling.account} onChange={(e) => setSettling({ ...settling, account: e.target.value })}>
              <option value="">Choose…</option>
              {banks.map((b) => <option key={b.account_id} value={b.account_id}>{b.code} · {b.name}</option>)}
            </select>
          </Field>
          <button className={btnCls} disabled={busy} onClick={settle}>{isExp ? 'Record payment' : 'Record receipt'}</button>
          <button className={btnGhostCls} onClick={() => setSettling(null)}>Cancel</button>
        </Card>
      )}

      <Card>
        {loading ? <Empty>Loading…</Empty> : rows.length === 0 ? <Empty>Nothing recorded in this period.</Empty> : (
          <table className="w-full text-xs">
            <thead><tr className="border-b"><th className={th}>Date</th><th className={th}>Entry</th><th className={th}>Account</th><th className={th}>Description</th><th className={thr}>Before tax</th><th className={thr}>Tax</th><th className={thr}>Total</th><th className={th}>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={`border-b last:border-0 ${r.status === 'voided' ? 'text-gray-400 line-through' : ''}`}>
                  <td className="px-3 py-2">{r.entry_date}</td>
                  <td className="px-3 py-2">{r.journal_no}</td>
                  <td className="px-3 py-2">{r.account_code} · {r.account_name}</td>
                  <td className="px-3 py-2">{r.description}{r.counterparty ? ` · ${r.counterparty}` : ''}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(r.net_amount)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(r.tax_amount)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(r.total)}</td>
                  <td className="px-3 py-2 no-underline">
                    {r.status === 'voided' ? 'Voided' : r.settle_mode === 'later' && !r.settled_on ? (isExp ? 'To pay' : 'To receive') : (isExp ? 'Paid' : 'Received')}
                  </td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    {r.status === 'posted' && r.settle_mode === 'later' && !r.settled_on && (
                      <button className="mr-3 text-core hover:underline" onClick={() => setSettling({ id: r.id, account: '', date: today() })}>{isExp ? 'Pay' : 'Receive'}</button>
                    )}
                    {r.status === 'posted' && <button className="text-gray-500 hover:underline" disabled={busy} onClick={() => voidEntry(r.id)}>Void</button>}
                  </td>
                </tr>
              ))}
              <tr className="font-medium"><td className="px-3 py-2" colSpan={6}>Total (voided entries left out)</td><td className="px-3 py-2 text-right tabular-nums">{money(total)}</td><td colSpan={2} /></tr>
            </tbody>
          </table>
        )}
      </Card>
      <p className="text-[11px] text-gray-500">Entries here post straight to the ledger. Goods bought for resale go through Procurement; assets are bought under Assets. Tax: if it cannot be claimed back it is added to the expense.</p>
    </PageBody>
  )
}
