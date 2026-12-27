'use client'

import { Fragment, useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import { Card, Empty, Field, PageBody, btnCls, btnGhostCls, inputCls, money, monthStart, today } from './ui'
import  supabase  from '@/config/supabaseClient'

const th = 'px-3 py-2 text-left text-[11px] font-medium text-gray-500'
const thr = 'px-3 py-2 text-right text-[11px] font-medium text-gray-500'
const td = 'px-3 py-2'
const tdr = 'px-3 py-2 text-right tabular-nums'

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
  const { data, error } = await supabase.rpc(name, args)
  if (error) { toast.error(error.message || 'Something went wrong'); return { ok: false } }
  if (ok) toast.success(ok)
  return { ok: true, data }
}

function BankSelect({ banks, value, onChange }) {
  return (
    <select className={inputCls} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Choose…</option>
      {banks.map((b) => <option key={b.account_id} value={b.account_id}>{b.code} · {b.name}</option>)}
    </select>
  )
}

const METHOD = { straight_line: 'Straight line', reducing_balance: 'Reducing balance' }
const blank = () => ({ category: '', name: '', description: '', date: today(), net: '', tax: '', rec: true, residual: '', life: '', method: 'straight_line', rate: '', route: 'paid', settle: '', supplier: '' })

// ---------------------------------------------------------------- Register
export function AssetRegister() {
  const { branchId } = useParams()
  const [status, setStatus] = useState('active')
  const list = useRpc('acct_asset_list', { p_branch: branchId, p_status: status })
  const cats = useRpc('acct_asset_category_list', { p_branch: branchId })
  const banks = useRpc('acct_settlement_options', { p_branch: branchId })
  const sups = useRpc('acct_asset_supplier_balances', { p_branch: branchId, p_as_of: today() })
  const [open, setOpen] = useState(false)
  const [f, setF] = useState(blank())
  const [busy, setBusy] = useState(false)
  const [act, setAct] = useState(null)   // { kind: 'dispose' | 'impair', id, date, amount, account, reason }

  const cat = cats.rows.find((c) => c.id === f.category)
  const pickCat = (id) => {
    const c = cats.rows.find((x) => x.id === id)
    setF({ ...f, category: id, life: c?.default_life_months ? String(c.default_life_months) : '' })
  }

  const save = async () => {
    if (!f.category) { toast.error('Choose a category'); return }
    setBusy(true)
    const r = await call('acct_asset_acquire', {
      p_branch: branchId, p_category: f.category, p_name: f.name, p_description: f.description, p_acquired_on: f.date,
      p_net: Number(f.net), p_tax: Number(f.tax || 0), p_tax_recoverable: f.rec, p_residual: Number(f.residual || 0),
      p_life_months: f.life ? Number(f.life) : null, p_method: f.method, p_rate: f.rate ? Number(f.rate) : null,
      p_route: f.route, p_settle_account: f.route === 'paid' ? f.settle : null, p_supplier: f.route === 'credit' ? f.supplier : null,
    }, 'Asset recorded')
    setBusy(false)
    if (r.ok) { setOpen(false); setF(blank()); list.reload(); sups.reload() }
  }

  const doAct = async () => {
    setBusy(true)
    const r = act.kind === 'dispose'
      ? await call('acct_asset_dispose', { p_asset: act.id, p_date: act.date, p_proceeds: Number(act.amount || 0), p_account: act.account || null }, 'Asset disposed of')
      : await call('acct_asset_impair', { p_asset: act.id, p_date: act.date, p_amount: Number(act.amount || 0), p_reason: act.reason }, 'Impairment recorded')
    setBusy(false)
    if (r.ok) { setAct(null); list.reload() }
  }

  return (
    <PageBody>
      <div className="flex items-end justify-between">
        <Field label="Show">
          <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="active">Active assets</option><option value="disposed">Disposed</option><option value="all">All</option>
          </select>
        </Field>
        <button className={btnCls} onClick={() => setOpen((v) => !v)}>{open ? 'Cancel' : 'New asset'}</button>
      </div>

      {open && (
        <Card className="space-y-3 p-4">
          <div className="flex flex-wrap gap-3">
            <Field label="Category">
              <select className={inputCls} value={f.category} onChange={(e) => pickCat(e.target.value)}>
                <option value="">Choose…</option>
                {cats.rows.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Asset name"><input className={`${inputCls} w-56`} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Description"><input className={`${inputCls} w-56`} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
            <Field label="Available for use from"><input type="date" className={inputCls} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Cost before tax"><input type="number" step="0.01" className={inputCls} value={f.net} onChange={(e) => setF({ ...f, net: e.target.value })} /></Field>
            <Field label="Tax"><input type="number" step="0.01" className={inputCls} value={f.tax} onChange={(e) => setF({ ...f, tax: e.target.value })} /></Field>
            <label className="flex items-center gap-2 pb-1.5 text-xs text-gray-600"><input type="checkbox" checked={f.rec} onChange={(e) => setF({ ...f, rec: e.target.checked })} /> Tax can be claimed back</label>
            <Field label="Residual value"><input type="number" step="0.01" className={inputCls} value={f.residual} onChange={(e) => setF({ ...f, residual: e.target.value })} /></Field>
          </div>
          {(!cat || cat.depreciable) && (
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Depreciation method">
                <select className={inputCls} value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>
                  <option value="straight_line">Straight line (default)</option><option value="reducing_balance">Reducing balance</option>
                </select>
              </Field>
              {f.method === 'straight_line'
                ? <Field label="Useful life (months)"><input type="number" className={inputCls} value={f.life} onChange={(e) => setF({ ...f, life: e.target.value })} /></Field>
                : <Field label="Yearly rate (%)"><input type="number" step="0.01" className={inputCls} value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} /></Field>}
            </div>
          )}
          {cat && !cat.depreciable && <p className="text-[11px] text-gray-500">{cat.name} is not depreciated.</p>}
          <div className="flex flex-wrap items-end gap-3">
            <Field label="How was it paid for">
              <select className={inputCls} value={f.route} onChange={(e) => setF({ ...f, route: e.target.value })}>
                <option value="paid">Paid now</option><option value="credit">Bought on credit</option>
              </select>
            </Field>
            {f.route === 'paid'
              ? <Field label="Paid from"><BankSelect banks={banks.rows} value={f.settle} onChange={(v) => setF({ ...f, settle: v })} /></Field>
              : <Field label="Asset supplier">
                  <select className={inputCls} value={f.supplier} onChange={(e) => setF({ ...f, supplier: e.target.value })}>
                    <option value="">Choose…</option>
                    {sups.rows.filter((s) => s.is_active).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </Field>}
          </div>
          <button className={btnCls} disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save asset'}</button>
        </Card>
      )}

      {act && (
        <Card className="flex flex-wrap items-end gap-3 p-4">
          <Field label="Date"><input type="date" className={inputCls} value={act.date} onChange={(e) => setAct({ ...act, date: e.target.value })} /></Field>
          <Field label={act.kind === 'dispose' ? 'Sale proceeds (0 if scrapped)' : 'Impairment amount'}><input type="number" step="0.01" className={inputCls} value={act.amount} onChange={(e) => setAct({ ...act, amount: e.target.value })} /></Field>
          {act.kind === 'dispose'
            ? <Field label="Proceeds paid into"><BankSelect banks={banks.rows} value={act.account} onChange={(v) => setAct({ ...act, account: v })} /></Field>
            : <Field label="Reason"><input className={`${inputCls} w-64`} value={act.reason} onChange={(e) => setAct({ ...act, reason: e.target.value })} /></Field>}
          <button className={btnCls} disabled={busy} onClick={doAct}>{act.kind === 'dispose' ? 'Dispose' : 'Record impairment'}</button>
          <button className={btnGhostCls} onClick={() => setAct(null)}>Cancel</button>
        </Card>
      )}

      <Card>
        {list.loading ? <Empty>Loading…</Empty> : list.rows.length === 0 ? <Empty>No assets yet.</Empty> : (
          <table className="w-full text-xs">
            <thead><tr className="border-b"><th className={th}>No.</th><th className={th}>Asset</th><th className={th}>Category</th><th className={th}>From</th><th className={thr}>Cost</th><th className={thr}>Depreciated</th><th className={thr}>Carrying amount</th><th className={th}>Method</th><th /></tr></thead>
            <tbody>
              {list.rows.map((a) => (
                <tr key={a.id} className={`border-b last:border-0 ${a.status === 'disposed' ? 'text-gray-400' : ''}`}>
                  <td className={td}>{a.asset_no}</td>
                  <td className={td}>{a.name}{a.supplier ? ` · ${a.supplier}` : ''}</td>
                  <td className={td}>{a.category}</td>
                  <td className={td}>{a.acquired_on}</td>
                  <td className={tdr}>{money(a.cost)}</td>
                  <td className={tdr}>{money(a.accumulated)}</td>
                  <td className={tdr}>{money(a.carrying)}</td>
                  <td className={td}>{a.status === 'disposed' ? `Disposed ${a.disposed_on}` : a.next_month ? `${METHOD[a.method]}${a.method === 'straight_line' ? `, ${a.life_months} months` : `, ${Number(a.rate_percent)}%`}` : 'Not depreciated'}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">
                    {a.status === 'active' && (
                      <Fragment>
                        <button className="mr-3 text-gray-600 hover:underline" onClick={() => setAct({ kind: 'impair', id: a.id, date: today(), amount: '', account: '', reason: '' })}>Impair</button>
                        <button className="text-core hover:underline" onClick={() => setAct({ kind: 'dispose', id: a.id, date: today(), amount: '', account: '', reason: '' })}>Dispose</button>
                      </Fragment>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <p className="text-[11px] text-gray-500">Depreciation starts the month after the asset is available for use (full-month convention). Land is not depreciated. Assets owned before Accounting started are added with the opening balances (not built yet).</p>
    </PageBody>
  )
}

// ---------------------------------------------------------------- Asset suppliers
export function AssetSuppliers() {
  const { branchId } = useParams()
  const asOf = today()
  const list = useRpc('acct_asset_supplier_balances', { p_branch: branchId, p_as_of: asOf })
  const banks = useRpc('acct_settlement_options', { p_branch: branchId })
  const [form, setForm] = useState(null)       // { id?, name, contact, phone, email, tax_id, notes }
  const [pay, setPay] = useState(null)         // { id, name, account, date, amount, ref }
  const [stmt, setStmt] = useState(null)       // supplier id
  const [busy, setBusy] = useState(false)
  const st = useRpc('acct_asset_supplier_statement', { p_branch: branchId, p_supplier: stmt || '00000000-0000-0000-0000-000000000000', p_from: '2000-01-01', p_to: asOf })

  const saveSup = async () => {
    setBusy(true)
    const r = await call('acct_asset_supplier_save', { p_branch: branchId, p_id: form.id || null, p_name: form.name, p_contact: form.contact, p_phone: form.phone, p_email: form.email, p_tax_id: form.tax_id, p_notes: form.notes, p_active: true }, 'Saved')
    setBusy(false)
    if (r.ok) { setForm(null); list.reload() }
  }
  const doPay = async () => {
    if (!pay.account) { toast.error('Choose the bank or cash account'); return }
    setBusy(true)
    const r = await call('acct_asset_supplier_pay', { p_branch: branchId, p_supplier: pay.id, p_account: pay.account, p_date: pay.date, p_amount: Number(pay.amount), p_reference: pay.ref }, 'Payment recorded')
    setBusy(false)
    if (r.ok) { setPay(null); list.reload(); if (stmt) st.reload() }
  }
  const total = list.rows.reduce((s, r) => s + Number(r.balance), 0)

  return (
    <PageBody>
      <div className="flex items-center justify-between">
        <p className="text-xs text-gray-600">Total owed to asset suppliers: <span className="font-medium tabular-nums">{money(total)}</span></p>
        <button className={btnCls} onClick={() => setForm({ name: '', contact: '', phone: '', email: '', tax_id: '', notes: '' })}>New asset supplier</button>
      </div>
      {form && (
        <Card className="space-y-3 p-4">
          <div className="flex flex-wrap gap-3">
            {[['name', 'Name'], ['contact', 'Contact person'], ['phone', 'Phone'], ['email', 'Email'], ['tax_id', 'Tax ID']].map(([k, l]) => (
              <Field key={k} label={l}><input className={inputCls} value={form[k] || ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></Field>
            ))}
          </div>
          <div className="flex gap-2"><button className={btnCls} disabled={busy} onClick={saveSup}>Save</button><button className={btnGhostCls} onClick={() => setForm(null)}>Cancel</button></div>
        </Card>
      )}
      {pay && (
        <Card className="flex flex-wrap items-end gap-3 p-4">
          <span className="pb-1.5 text-xs font-medium">Pay {pay.name}</span>
          <Field label="Date"><input type="date" className={inputCls} value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} /></Field>
          <Field label="Amount"><input type="number" step="0.01" className={inputCls} value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} /></Field>
          <Field label="Paid from"><BankSelect banks={banks.rows} value={pay.account} onChange={(v) => setPay({ ...pay, account: v })} /></Field>
          <Field label="Reference"><input className={inputCls} value={pay.ref} onChange={(e) => setPay({ ...pay, ref: e.target.value })} /></Field>
          <button className={btnCls} disabled={busy} onClick={doPay}>Record payment</button>
          <button className={btnGhostCls} onClick={() => setPay(null)}>Cancel</button>
        </Card>
      )}
      <Card>
        {list.loading ? <Empty>Loading…</Empty> : list.rows.length === 0 ? <Empty>No asset suppliers yet.</Empty> : (
          <table className="w-full text-xs">
            <thead><tr className="border-b"><th className={th}>Supplier</th><th className={th}>Contact</th><th className={thr}>0-30</th><th className={thr}>31-60</th><th className={thr}>61-90</th><th className={thr}>Over 90</th><th className={thr}>You owe</th><th /></tr></thead>
            <tbody>
              {list.rows.map((s) => (
                <tr key={s.id} className="border-b last:border-0">
                  <td className={td}>{s.name}{s.is_active ? '' : ' (inactive)'}</td>
                  <td className={td}>{[s.contact, s.phone].filter(Boolean).join(' · ')}</td>
                  <td className={tdr}>{money(s.current_0_30)}</td><td className={tdr}>{money(s.d31_60)}</td><td className={tdr}>{money(s.d61_90)}</td><td className={tdr}>{money(s.over_90)}</td>
                  <td className={tdr}>{money(s.balance)}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">
                    <button className="mr-3 text-gray-600 hover:underline" onClick={() => setStmt(stmt === s.id ? null : s.id)}>Statement</button>
                    <button className="mr-3 text-gray-600 hover:underline" onClick={() => setForm({ id: s.id, name: s.name, contact: s.contact || '', phone: s.phone || '', email: '', tax_id: '', notes: '' })}>Edit</button>
                    {Number(s.balance) > 0 && <button className="text-core hover:underline" onClick={() => setPay({ id: s.id, name: s.name, account: '', date: today(), amount: String(s.balance), ref: '' })}>Pay</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {stmt && (
        <Card>
          {st.loading ? <Empty>Loading…</Empty> : (
            <table className="w-full text-xs">
              <thead><tr className="border-b"><th className={th}>Date</th><th className={th}>Entry</th><th className={th}>Description</th><th className={thr}>Charged</th><th className={thr}>Paid</th><th className={thr}>Balance</th></tr></thead>
              <tbody>
                {st.rows.map((r, i) => (
                  <tr key={i} className="border-b last:border-0">
                    <td className={td}>{r.entry_date || ''}</td><td className={td}>{r.journal_no || ''}</td><td className={td}>{r.description}</td>
                    <td className={tdr}>{r.charge == null ? '' : money(r.charge)}</td><td className={tdr}>{r.settlement == null ? '' : money(r.settlement)}</td><td className={tdr}>{money(r.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}
      <p className="text-[11px] text-gray-500">These suppliers are only for buying fixed assets. They are separate from the suppliers you buy stock from in Procurement, and what you owe them is kept in its own account (Payables for fixed assets).</p>
    </PageBody>
  )
}

// ---------------------------------------------------------------- Depreciation
export function Depreciation() {
  const { branchId } = useParams()
  const [asOf, setAsOf] = useState(today())
  const prev = useRpc('acct_asset_depreciation_preview', { p_branch: branchId, p_through: asOf })
  const rec = useRpc('acct_asset_reconciliation', { p_branch: branchId, p_as_of: asOf })
  const [busy, setBusy] = useState(false)

  const run = async () => {
    if (!window.confirm('Post all depreciation shown below, month by month?')) return
    setBusy(true)
    const r = await call('acct_asset_depreciation_run', { p_branch: branchId, p_through: asOf })
    setBusy(false)
    if (r.ok) { toast.success(`${r.data} month${r.data === 1 ? '' : 's'} posted`); prev.reload(); rec.reload() }
  }
  const months = [...new Set(prev.rows.map((r) => r.period_month))]
  const total = prev.rows.reduce((s, r) => s + Number(r.amount), 0)

  return (
    <PageBody>
      <div className="flex items-end justify-between">
        <Field label="Depreciate up to the month of"><input type="date" className={inputCls} value={asOf} onChange={(e) => setAsOf(e.target.value)} /></Field>
        <button className={btnCls} disabled={busy || prev.rows.length === 0} onClick={run}>Post depreciation</button>
      </div>
      <Card>
        {prev.loading ? <Empty>Loading…</Empty> : prev.rows.length === 0 ? <Empty>Depreciation is up to date.</Empty> : (
          <table className="w-full text-xs">
            <thead><tr className="border-b"><th className={th}>Month</th><th className={th}>Asset</th><th className={thr}>Depreciation</th></tr></thead>
            <tbody>
              {prev.rows.map((r) => (
                <tr key={`${r.period_month}-${r.asset_id}`} className="border-b last:border-0">
                  <td className={td}>{r.period_month}</td><td className={td}>{r.asset_no} · {r.name}</td><td className={tdr}>{money(r.amount)}</td>
                </tr>
              ))}
              <tr className="font-medium"><td className={td} colSpan={2}>{months.length} month{months.length === 1 ? '' : 's'} to post</td><td className={tdr}>{money(total)}</td></tr>
            </tbody>
          </table>
        )}
      </Card>
      <Card>
        {rec.loading ? <Empty>Loading…</Empty> : (
          <table className="w-full text-xs">
            <thead><tr className="border-b"><th className={th}>Register against the ledger</th><th className={thr}>Register</th><th className={thr}>Ledger</th><th className={thr}>Difference</th></tr></thead>
            <tbody>
              {rec.rows.map((r) => (
                <tr key={r.line_key} className="border-b last:border-0">
                  <td className={td}>{r.label}</td><td className={tdr}>{money(r.register)}</td><td className={tdr}>{money(r.ledger)}</td>
                  <td className={`${tdr} ${Number(r.difference) === 0 ? 'text-emerald-600' : 'text-amber-600'}`}>{money(r.difference)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <p className="text-[11px] text-gray-500">Depreciation is posted one month at a time, oldest first, on the last day of each month, and only for months that have ended. A month in a closed period must be reopened first.</p>
    </PageBody>
  )
}
