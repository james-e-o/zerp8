'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import { Card, Empty, Field, PageBody, btnCls, btnGhostCls, inputCls, money, today, yearStart } from './ui'
import supabase from '@/config/supabaseClient'

const th = 'px-3 py-2 text-left text-[11px] font-medium text-gray-500'
const thr = 'px-3 py-2 text-right text-[11px] font-medium text-gray-500'

function useBanks(branchId) {
  const [banks, setBanks] = useState([])
  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.rpc('acct_settlement_options', { p_branch: branchId })
      if (error) toast.error(error.message || 'Could not load bank accounts'); else setBanks(data || [])
    })()
  }, [branchId])
  return banks
}

function BankSelect({ banks, value, onChange }) {
  return (
    <select className={inputCls} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Choose…</option>
      {banks.map((b) => <option key={b.account_id} value={b.account_id}>{b.code} · {b.name}</option>)}
    </select>
  )
}

export function TaxPosition() {
  const { branchId } = useParams()
  const banks = useBanks(branchId)
  const [from, setFrom] = useState(yearStart())
  const [to, setTo] = useState(today())
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [wht, setWht] = useState({ open: false, account: '', amount: '', date: today(), ref: '' })

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase.rpc('acct_tax_summary', { p_branch: branchId, p_from: from, p_to: to })
    if (error) { toast.error(error.message || 'Could not load the tax position'); setRows([]) } else setRows(data || [])
    setLoading(false)
  }, [branchId, from, to])
  useEffect(() => { load() }, [load])

  const settle = async () => {
    if (!window.confirm(`Settle tax for ${from} to ${to}? Output and input tax for the range are cleared into Tax payable.`)) return
    setBusy(true)
    const { error } = await supabase.rpc('acct_tax_settle', { p_branch: branchId, p_from: from, p_to: to, p_date: to })
    setBusy(false)
    if (error) { toast.error(error.message || 'Could not settle tax'); return }
    toast.success('Tax settled. Pay it from the Settlements tab.')
    load()
  }

  const remit = async () => {
    if (!wht.account || !wht.amount) { toast.error('Choose the account and enter the amount'); return }
    setBusy(true)
    const { error } = await supabase.rpc('acct_wht_remit', { p_branch: branchId, p_account: wht.account, p_date: wht.date, p_amount: Number(wht.amount), p_reference: wht.ref })
    setBusy(false)
    if (error) { toast.error(error.message || 'Could not record the remittance'); return }
    toast.success('Withholding tax remitted')
    setWht({ open: false, account: '', amount: '', date: today(), ref: '' }); load()
  }

  const net = rows.find((r) => r.line_key === 'net')
  return (
    <PageBody>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex gap-3">
          <Field label="From"><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="To"><input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        </div>
        <div className="flex gap-2">
          <button className={btnGhostCls} onClick={() => setWht({ ...wht, open: !wht.open })}>Remit withholding tax</button>
          <button className={btnCls} disabled={busy || !net} onClick={settle}>Settle tax for this range</button>
        </div>
      </div>
      <Card>
        {loading ? <Empty>Loading…</Empty> : (
          <table className="w-full text-xs"><tbody>
            {rows.map((r) => (
              <tr key={r.line_key} className={`border-b last:border-0 ${r.line_key === 'net' ? 'font-medium' : ''}`}>
                <td className="px-3 py-2">{r.label}</td><td className="px-3 py-2 text-right tabular-nums">{money(r.amount)}</td>
              </tr>
            ))}
          </tbody></table>
        )}
      </Card>
      {wht.open && (
        <Card className="flex flex-wrap items-end gap-3 p-4">
          <Field label="Date"><input type="date" className={inputCls} value={wht.date} onChange={(e) => setWht({ ...wht, date: e.target.value })} /></Field>
          <Field label="Amount"><input type="number" step="0.01" className={inputCls} value={wht.amount} onChange={(e) => setWht({ ...wht, amount: e.target.value })} /></Field>
          <Field label="Paid from"><BankSelect banks={banks} value={wht.account} onChange={(v) => setWht({ ...wht, account: v })} /></Field>
          <Field label="Reference"><input className={inputCls} value={wht.ref} onChange={(e) => setWht({ ...wht, ref: e.target.value })} /></Field>
          <button className={btnCls} disabled={busy} onClick={remit}>Record</button>
        </Card>
      )}
      <p className="text-[11px] text-gray-500">Output tax comes from sales invoices and credit notes. Input tax is the part of supplier bills and expenses you can claim back. Settling clears both for the range into Tax payable (2230); you then record the payment to the tax authority under Settlements. Settlement entries themselves are left out of these figures.</p>
    </PageBody>
  )
}

export function TaxSettlements() {
  const { branchId } = useParams()
  const banks = useBanks(branchId)
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [pay, setPay] = useState(null)   // { id, account, date, amount, ref }

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase.rpc('acct_tax_settlements_list', { p_branch: branchId })
    if (error) { toast.error(error.message || 'Could not load settlements'); setRows([]) } else setRows(data || [])
    setLoading(false)
  }, [branchId])
  useEffect(() => { load() }, [load])

  const doPay = async () => {
    if (!pay.account) { toast.error('Choose the bank or cash account'); return }
    setBusy(true)
    const { error } = await supabase.rpc('acct_tax_pay', { p_settlement: pay.id, p_account: pay.account, p_date: pay.date, p_amount: pay.amount === '' ? null : Number(pay.amount), p_reference: pay.ref })
    setBusy(false)
    if (error) { toast.error(error.message || 'Could not record the payment'); return }
    toast.success('Recorded')
    setPay(null); load()
  }
  const voidIt = async (id) => {
    const reason = window.prompt('Reason for voiding this settlement?')
    if (!reason) return
    setBusy(true)
    const { error } = await supabase.rpc('acct_tax_settlement_void', { p_settlement: id, p_reason: reason })
    setBusy(false)
    if (error) { toast.error(error.message || 'Could not void'); return }
    toast.success('Settlement voided'); load()
  }

  return (
    <PageBody>
      {pay && (
        <Card className="flex flex-wrap items-end gap-3 p-4">
          <Field label="Date"><input type="date" className={inputCls} value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} /></Field>
          <Field label="Amount (blank = all that is open)"><input type="number" step="0.01" className={inputCls} value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} /></Field>
          <Field label="Bank or cash account"><BankSelect banks={banks} value={pay.account} onChange={(v) => setPay({ ...pay, account: v })} /></Field>
          <Field label="Reference"><input className={inputCls} value={pay.ref} onChange={(e) => setPay({ ...pay, ref: e.target.value })} /></Field>
          <button className={btnCls} disabled={busy} onClick={doPay}>Record</button>
          <button className={btnGhostCls} onClick={() => setPay(null)}>Cancel</button>
        </Card>
      )}
      <Card>
        {loading ? <Empty>Loading…</Empty> : rows.length === 0 ? <Empty>No tax has been settled yet. Settle a range from Tax position.</Empty> : (
          <table className="w-full text-xs">
            <thead><tr className="border-b"><th className={th}>Period</th><th className={th}>Entry</th><th className={thr}>Output tax</th><th className={thr}>Input tax</th><th className={thr}>Net</th><th className={thr}>Paid</th><th className={thr}>Still open</th><th className={th}>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={`border-b last:border-0 ${r.status === 'voided' ? 'text-gray-400' : ''}`}>
                  <td className="px-3 py-2">{r.period_from} to {r.period_to}</td>
                  <td className="px-3 py-2">{r.journal_no}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(r.output_tax)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(r.input_tax)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(r.net)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(r.paid)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(r.outstanding)}</td>
                  <td className="px-3 py-2">{r.status === 'voided' ? 'Voided' : Number(r.net) < 0 ? 'Refund due' : Number(r.outstanding) === 0 ? 'Paid' : 'To pay'}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    {r.status === 'settled' && Number(r.outstanding) > 0 && (
                      <button className="mr-3 text-core hover:underline" onClick={() => setPay({ id: r.id, account: '', date: today(), amount: '', ref: '' })}>{Number(r.net) < 0 ? 'Record refund' : 'Pay'}</button>
                    )}
                    {r.status === 'settled' && Number(r.paid) === 0 && <button className="text-gray-500 hover:underline" disabled={busy} onClick={() => voidIt(r.id)}>Void</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </PageBody>
  )
}
