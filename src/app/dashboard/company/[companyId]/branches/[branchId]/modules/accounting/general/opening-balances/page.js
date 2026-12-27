'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import { Card, Empty, Field, PageBody, btnCls, btnGhostCls, inputCls, money } from '@/components/modules/accounting/ui'
import supabase from '@/config/supabaseClient'

const th = 'px-3 py-2 text-left text-[11px] font-medium text-gray-500'
const thr = 'px-3 py-2 text-right text-[11px] font-medium text-gray-500'
const side = (type) => (type === 'asset' ? 'debit' : 'credit')

export default function OpeningBalances() {
  const { companyId, branchId } = useParams()
  const [ctx, setCtx] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sugg, setSugg] = useState([])       // editable suggestions: { key, account_code, party_type, party_id, label, amount, use }
  const [cash, setCash] = useState([])       // { code, label, amount }
  const [extra, setExtra] = useState([])     // { code, side, amount, memo }
  const [accounts, setAccounts] = useState([])
  const [assets, setAssets] = useState([])
  const [cats, setCats] = useState([])
  const [busy, setBusy] = useState(false)
  const [af, setAf] = useState(null)
  const [loadError, setLoadError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    const c = await supabase.rpc('acct_opening_context', { p_branch: branchId })
    if (c.error) { toast.error(c.error.message || 'Could not load'); setLoadError(c.error.message || 'Could not load the opening balances'); setCtx(null); setLoading(false); return }
    const cx = (c.data || [])[0] || null
    setCtx(cx)
    if (cx && !cx.posted) {
      const [s, o, ac, ca, as] = await Promise.all([
        supabase.rpc('acct_opening_suggestions', { p_branch: branchId }),
        supabase.rpc('acct_settlement_options', { p_branch: branchId }),
        supabase.from('acct_accounts').select('code, name, type, is_bank, is_active').eq('company', companyId).in('type', ['asset', 'liability', 'equity']).eq('is_active', true).order('code'),
        supabase.rpc('acct_asset_category_list', { p_branch: branchId }),
        supabase.rpc('acct_asset_list', { p_branch: branchId, p_status: 'active' }),
      ])
      if (s.error) toast.error(s.error.message || 'Could not load suggestions')
      else setSugg((s.data || []).map((r, i) => ({ ...r, key: i, amount: String(r.amount), use: true })))
      if (o.error) toast.error(o.error.message || 'Could not load bank accounts')
      else setCash((o.data || []).map((r) => ({ code: r.code, label: `${r.code} · ${r.name}`, amount: '' })))
      if (ac.error) toast.error(ac.error.message || 'Could not load accounts'); else setAccounts(ac.data || [])
      if (ca.error) toast.error(ca.error.message || 'Could not load categories'); else setCats(ca.data || [])
      if (as.error) toast.error(as.error.message || 'Could not load assets'); else setAssets((as.data || []).filter((a) => a.is_opening !== false))
    }
    setLoading(false)
  }, [branchId, companyId])
  useEffect(() => { load() }, [load])

  const lines = () => {
    const out = []
    sugg.filter((s) => s.use && Number(s.amount) > 0).forEach((s) => out.push({
      account_code: s.account_code, debit: s.account_code === '1300' ? Number(s.amount) : s.account_code === '1200' ? Number(s.amount) : 0,
      credit: s.account_code === '2000' ? Number(s.amount) : 0, party_type: s.party_type, party_id: s.party_id, memo: s.label,
    }))
    cash.filter((c) => Number(c.amount) !== 0 && c.amount !== '').forEach((c) => out.push({ account_code: c.code, debit: Number(c.amount) > 0 ? Number(c.amount) : 0, credit: Number(c.amount) < 0 ? -Number(c.amount) : 0, memo: 'Opening balance' }))
    extra.filter((e) => e.code && Number(e.amount) > 0).forEach((e) => out.push({ account_code: e.code, debit: e.side === 'debit' ? Number(e.amount) : 0, credit: e.side === 'credit' ? Number(e.amount) : 0, memo: e.memo || 'Opening balance' }))
    return out
  }
  const ls = lines()
  const dr = ls.reduce((s, l) => s + l.debit, 0) + assets.filter((a) => a.is_opening).reduce((s, a) => s + Number(a.cost), 0)
  const cr = ls.reduce((s, l) => s + l.credit, 0) + assets.filter((a) => a.is_opening).reduce((s, a) => s + Number(a.accumulated), 0)

  const post = async () => {
    if (!window.confirm('Post the opening balances? The difference goes to Retained earnings.')) return
    setBusy(true)
    const { error } = await supabase.rpc('acct_opening_post', { p_branch: branchId, p_lines: ls })
    setBusy(false)
    if (error) { toast.error(error.message || 'Could not post'); return }
    toast.success('Opening balances posted'); load()
  }
  const undo = async () => {
    const reason = window.prompt('Reason for reversing the opening balances?')
    if (!reason) return
    setBusy(true)
    const { error } = await supabase.rpc('acct_opening_reverse', { p_branch: branchId, p_reason: reason })
    setBusy(false)
    if (error) { toast.error(error.message || 'Could not reverse'); return }
    toast.success('Reversed'); load()
  }
  const addAsset = async () => {
    setBusy(true)
    const { error } = await supabase.rpc('acct_asset_opening_add', {
      p_branch: branchId, p_category: af.category, p_name: af.name, p_description: '', p_acquired_on: af.date, p_cost: Number(af.cost), p_accumulated: Number(af.acc || 0),
      p_residual: Number(af.residual || 0), p_life_months: af.life ? Number(af.life) : null, p_method: af.method, p_rate: af.rate ? Number(af.rate) : null, p_months_done: null,
    })
    setBusy(false)
    if (error) { toast.error(error.message || 'Could not add the asset'); return }
    toast.success('Asset added'); setAf(null); load()
  }

  if (loading) return <PageBody><Empty>Loading…</Empty></PageBody>
  if (loadError) return <PageBody><Empty>The opening balances could not be loaded: {loadError}</Empty></PageBody>
  if (!ctx) return <PageBody><Empty>Accounting is not active for this branch.</Empty></PageBody>
  if (ctx.posted) {
    return (
      <PageBody>
        <Card className="space-y-2 p-4 text-xs">
          <p>The opening balances were posted in journal <span className="font-medium">{ctx.journal_no}</span>, dated {ctx.opening_date}.</p>
          <button className={btnGhostCls} disabled={busy} onClick={undo}>Reverse and enter again</button>
        </Card>
      </PageBody>
    )
  }
  const openingAssets = assets.filter((a) => a.is_opening)

  return (
    <PageBody>
      <Card className="p-4 text-xs text-gray-600">
        Accounting goes live on <span className="font-medium">{ctx.go_live_date}</span>. The opening entry is dated <span className="font-medium">{ctx.opening_date}</span> and holds what the business already had. Review the figures taken from your records, add bank and cash balances and anything else, then post once.
      </Card>

      <Card>
        <p className="px-3 pt-3 text-[11px] font-medium uppercase tracking-wide text-gray-400">From your records</p>
        {sugg.length === 0 ? <Empty>Nothing to suggest: no stock, unpaid invoices or unpaid bills from before go-live.</Empty> : (
          <table className="w-full text-xs">
            <thead><tr className="border-b"><th className={th} /><th className={th}>Item</th><th className={thr}>Amount</th></tr></thead>
            <tbody>
              {sugg.map((s) => (
                <tr key={s.key} className="border-b last:border-0">
                  <td className="px-3 py-2"><input type="checkbox" checked={s.use} onChange={(e) => setSugg(sugg.map((x) => x.key === s.key ? { ...x, use: e.target.checked } : x))} /></td>
                  <td className="px-3 py-2">{s.kind === 'inventory' ? 'Inventory' : s.kind === 'receivable' ? 'Owed by' : 'Owed to'} · {s.label}</td>
                  <td className="px-3 py-2 text-right"><input type="number" step="0.01" className={`${inputCls} w-36 text-right`} value={s.amount} onChange={(e) => setSugg(sugg.map((x) => x.key === s.key ? { ...x, amount: e.target.value } : x))} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card>
        <p className="px-3 pt-3 text-[11px] font-medium uppercase tracking-wide text-gray-400">Cash and bank balances on the day before go-live</p>
        {cash.length === 0 ? <Empty>Add your bank accounts first under Cash and bank.</Empty> : (
          <table className="w-full text-xs"><tbody>
            {cash.map((c, i) => (
              <tr key={c.code} className="border-b last:border-0">
                <td className="px-3 py-2">{c.label}</td>
                <td className="px-3 py-2 text-right"><input type="number" step="0.01" className={`${inputCls} w-36 text-right`} value={c.amount} onChange={(e) => setCash(cash.map((x, j) => j === i ? { ...x, amount: e.target.value } : x))} /></td>
              </tr>
            ))}
          </tbody></table>
        )}
      </Card>

      <Card className="space-y-2 p-3">
        <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">Other balances (loans, capital, other receivables and payables…)</p>
        {extra.map((e, i) => (
          <div key={i} className="flex flex-wrap items-end gap-2">
            <select className={inputCls} value={e.code} onChange={(ev) => { const a = accounts.find((x) => x.code === ev.target.value); setExtra(extra.map((x, j) => j === i ? { ...x, code: ev.target.value, side: a ? side(a.type) : 'debit' } : x)) }}>
              <option value="">Account…</option>
              {accounts.filter((a) => !a.is_bank && !['1200', '2000', '2050', '1300', '1600', '1610', '1650', '1700', '1160', '3200', '3100', '1010', '1020', '1150'].includes(a.code)).map((a) => <option key={a.code} value={a.code}>{a.code} · {a.name}</option>)}
            </select>
            <select className={inputCls} value={e.side} onChange={(ev) => setExtra(extra.map((x, j) => j === i ? { ...x, side: ev.target.value } : x))}><option value="debit">Debit</option><option value="credit">Credit</option></select>
            <input type="number" step="0.01" className={`${inputCls} w-36 text-right`} placeholder="Amount" value={e.amount} onChange={(ev) => setExtra(extra.map((x, j) => j === i ? { ...x, amount: ev.target.value } : x))} />
            <input className={`${inputCls} w-48`} placeholder="Note" value={e.memo} onChange={(ev) => setExtra(extra.map((x, j) => j === i ? { ...x, memo: ev.target.value } : x))} />
            <button className="pb-1.5 text-xs text-gray-500 hover:underline" onClick={() => setExtra(extra.filter((_, j) => j !== i))}>Remove</button>
          </div>
        ))}
        <button className={btnGhostCls} onClick={() => setExtra([...extra, { code: '', side: 'credit', amount: '', memo: '' }])}>Add a line</button>
      </Card>

      <Card className="space-y-3 p-3">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">Fixed assets owned before go-live</p>
          <button className={btnGhostCls} onClick={() => setAf({ category: '', name: '', date: '', cost: '', acc: '', residual: '', life: '', method: 'straight_line', rate: '' })}>Add an asset</button>
        </div>
        {af && (
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Category"><select className={inputCls} value={af.category} onChange={(e) => { const c = cats.find((x) => x.id === e.target.value); setAf({ ...af, category: e.target.value, life: c?.default_life_months ? String(c.default_life_months) : '' }) }}><option value="">Choose…</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
            <Field label="Name"><input className={inputCls} value={af.name} onChange={(e) => setAf({ ...af, name: e.target.value })} /></Field>
            <Field label="Bought on"><input type="date" className={inputCls} value={af.date} onChange={(e) => setAf({ ...af, date: e.target.value })} /></Field>
            <Field label="Cost"><input type="number" step="0.01" className={inputCls} value={af.cost} onChange={(e) => setAf({ ...af, cost: e.target.value })} /></Field>
            <Field label="Depreciation to date"><input type="number" step="0.01" className={inputCls} value={af.acc} onChange={(e) => setAf({ ...af, acc: e.target.value })} /></Field>
            <Field label="Residual value"><input type="number" step="0.01" className={inputCls} value={af.residual} onChange={(e) => setAf({ ...af, residual: e.target.value })} /></Field>
            <Field label="Method"><select className={inputCls} value={af.method} onChange={(e) => setAf({ ...af, method: e.target.value })}><option value="straight_line">Straight line</option><option value="reducing_balance">Reducing balance</option></select></Field>
            {af.method === 'straight_line'
              ? <Field label="Life (months)"><input type="number" className={inputCls} value={af.life} onChange={(e) => setAf({ ...af, life: e.target.value })} /></Field>
              : <Field label="Yearly rate (%)"><input type="number" step="0.01" className={inputCls} value={af.rate} onChange={(e) => setAf({ ...af, rate: e.target.value })} /></Field>}
            <button className={btnCls} disabled={busy} onClick={addAsset}>Add</button>
            <button className={btnGhostCls} onClick={() => setAf(null)}>Cancel</button>
          </div>
        )}
        {openingAssets.length === 0 ? <p className="text-xs text-gray-400">No opening assets added.</p> : (
          <table className="w-full text-xs"><tbody>
            {openingAssets.map((a) => <tr key={a.id} className="border-b last:border-0"><td className="px-3 py-1.5">{a.asset_no} · {a.name}</td><td className="px-3 py-1.5 text-right tabular-nums">{money(a.cost)}</td><td className="px-3 py-1.5 text-right tabular-nums">{money(a.accumulated)}</td></tr>)}
          </tbody></table>
        )}
      </Card>

      <Card className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
        <span>Debits {money(dr)} · Credits {money(cr)} · Balancing figure to Retained earnings {money(Math.abs(dr - cr))} ({dr >= cr ? 'credit' : 'debit'})</span>
        <button className={btnCls} disabled={busy} onClick={post}>Post opening balances</button>
      </Card>
    </PageBody>
  )
}