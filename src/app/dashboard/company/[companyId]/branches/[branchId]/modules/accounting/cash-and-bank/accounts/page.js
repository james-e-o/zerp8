'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase  from '@/config/supabaseClient'
import { Card, Empty, Field, PageBody, btnCls, inputCls, money, today } from '@/components/modules/accounting/ui'

export default function BankAccountsPage() {
  const { branchId } = useParams()
  const [rows, setRows] = useState([])
  const [balances, setBalances] = useState({})
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ name: '', bank_name: '', account_number: '', currency: '' })
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const [{ data, error }, { data: tb }] = await Promise.all([
      supabase.from('acct_bank_accounts').select('id, account_id, name, bank_name, account_number, currency, is_active, account:acct_accounts(code)').eq('branch', branchId).order('created_at'),
      supabase.rpc('acct_trial_balance', { p_branch: branchId, p_from: '2000-01-01', p_to: today() }),
    ])
    if (error) { toast.error(error.message || 'Could not load bank accounts'); setRows([]) } else setRows(data || [])
    setBalances(Object.fromEntries((tb || []).map((r) => [r.account_id, Number(r.closing)])))
    setLoading(false)
  }, [branchId])
  useEffect(() => { load() }, [load])

  async function add(e) {
    e.preventDefault()
    setBusy(true)
    const { error } = await supabase.rpc('acct_create_bank_account', {
      p_branch: branchId, p_name: form.name, p_bank_name: form.bank_name, p_account_number: form.account_number, p_currency: form.currency,
    })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not add the bank account')
    toast.success('Bank account added')
    setForm({ name: '', bank_name: '', account_number: '', currency: '' })
    setAdding(false)
    load()
  }

  return (
    <PageBody className="space-y-3 font-sans">
      <div className="flex items-center justify-end gap-3">
        <button className={btnCls} onClick={() => setAdding((v) => !v)}>{adding ? 'Close' : 'Add bank account'}</button>
      </div>
      {adding && (
        <Card className="p-4">
          <form onSubmit={add} className="flex flex-wrap items-end gap-3">
            <Field label="Name"><input className={`${inputCls} w-52`} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Main current account" /></Field>
            <Field label="Bank"><input className={`${inputCls} w-40`} value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} /></Field>
            <Field label="Account number"><input className={`${inputCls} w-40`} value={form.account_number} onChange={(e) => setForm({ ...form, account_number: e.target.value })} /></Field>
            <Field label="Currency (blank = branch currency)"><input className={`${inputCls} w-28`} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })} maxLength={3} /></Field>
            <button type="submit" className={btnCls} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
          </form>
          <p className="mt-2 text-[11px] text-gray-400">Each bank account gets its own ledger account (1100.001, 1100.002, …).</p>
        </Card>
      )}
      <Card>
        {loading ? <Empty>Loading…</Empty> : rows.length === 0 ? <Empty>No bank accounts yet.</Empty> : (
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400">
                <th className="px-3 py-2">Ledger account</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">Bank</th>
                <th className="px-3 py-2">Account number</th><th className="px-3 py-2">Currency</th><th className="px-3 py-2 text-right">Ledger balance</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-gray-50">
                  <td className="px-3 py-2 font-medium">{r.account?.code}</td><td className="px-3 py-2">{r.name}</td>
                  <td className="px-3 py-2">{r.bank_name}</td><td className="px-3 py-2">{r.account_number}</td><td className="px-3 py-2">{r.currency}</td>
                  <td className="px-3 py-2 text-right">{money(balances[r.account_id] || 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </PageBody>
  )
}
