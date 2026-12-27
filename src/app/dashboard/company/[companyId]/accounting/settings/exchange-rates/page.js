'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import ApprovalQueue from '@/components/modules/accounting/approval-queue'
import { Card, Empty, Field, PageBody, btnCls, inputCls } from '@/components/modules/accounting/ui'

export default function CurrencyRatesPage() {
  const { companyId } = useParams()
  const [rows, setRows] = useState([])
  const [currency, setCurrency] = useState('')
  const [rates, setRates] = useState({})
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [tick, setTick] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase.rpc('acct_fx_list', { p_company: companyId })
    if (error) { if (error.code !== '42501') toast.error(error.message || 'Could not load the rates'); setRows([]) } else {
      setRows(data || [])
      setCurrency(data?.[0]?.reporting_currency || '')
      setRates(Object.fromEntries((data || []).map((r) => [r.branch_id, String(r.rate)])))
    }
    setTick((t) => t + 1)
    setLoading(false)
  }, [companyId])
  useEffect(() => { load() }, [load])

  async function save() {
    const payload = { currency: currency.trim().toUpperCase(), rates: rows.map((r) => ({ branch: r.branch_id, rate: Number(rates[r.branch_id]) || 1 })) }
    if (!payload.currency) return toast.error('Enter the reporting currency')
    setBusy(true)
    const { data, error } = await supabase.rpc('acct_request_change', { p_company: companyId, p_branch: null, p_action: 'change_fx_rates', p_payload: payload, p_note: null })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not save the rates')
    const row = Array.isArray(data) ? data[0] : data
    toast.success(row?.outcome === 'pending' ? 'Request sent for approval' : 'Rates saved')
    load()
  }

  return (
    <PageBody className="space-y-3 font-sans">
      <ApprovalQueue mode="company" refreshKey={tick} onChanged={load} />
      <Card className="space-y-3 p-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Reporting currency and rates</h2>
          <p className="mt-0.5 text-xs text-gray-500">Combined statements for the company are shown in one currency. Each branch in another currency is translated at the rate below.</p>
        </div>
        <Field label="Reporting currency"><input className={`${inputCls} w-28 uppercase`} maxLength={3} value={currency} onChange={(e) => setCurrency(e.target.value)} /></Field>
        {loading ? <Empty>Loading…</Empty> : rows.length === 0 ? <Empty>No branches.</Empty> : (
          <table className="w-full text-xs">
            <thead><tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400"><th className="py-1.5">Branch</th><th>Its currency</th><th>1 unit of its currency equals ({currency || '…'})</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => {
                const same = r.branch_currency === (currency.trim().toUpperCase() || r.reporting_currency)
                return (
                  <tr key={r.branch_id} className="border-b border-gray-50">
                    <td className="py-1.5">{r.branch_name}</td>
                    <td>{r.branch_currency}</td>
                    <td>{same ? <span className="text-gray-400">Same currency, rate 1</span> : <input type="number" step="0.00000001" min="0" className={`${inputCls} w-40`} value={rates[r.branch_id] || ''} onChange={(e) => setRates({ ...rates, [r.branch_id]: e.target.value })} />}</td>
                    <td>{!same && !r.rate_set && <span className="text-[11px] text-amber-600">Rate not set</span>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
        <button className={btnCls} disabled={busy || loading} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
        <p className="text-[11px] text-gray-400">One rate per branch is used for every date for now, so changing a rate changes all combined figures. Average and closing rates will be added later. Changes need approval from company accounting approvers, unless you are the owner.</p>
      </Card>
    </PageBody>
  )
}
