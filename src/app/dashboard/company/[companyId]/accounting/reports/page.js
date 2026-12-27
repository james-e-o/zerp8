'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { Card, Empty, Field, PageBody, btnCls, inputCls, money, today, yearStart } from '@/components/modules/accounting/ui'

function Statement({ title, rows }) {
  return (
    <Card>
      <p className="border-b border-gray-100 px-3 py-2 text-xs font-semibold text-slate-900">{title}</p>
      {rows.length === 0 ? <Empty>Nothing to show for this date.</Empty> : (
        <table className="w-full text-xs">
          <tbody>
            {rows.map((r, i) => {
              const strong = r.line_kind && r.line_kind !== 'line'
              const bad = r.line_kind === 'check' && Number(r.amount) !== 0
              return (
                <tr key={i} className={`border-b border-gray-50 ${strong ? 'bg-gray-50/60 font-semibold' : ''} ${bad ? 'text-red-600' : ''}`}>
                  <td className="px-3 py-1.5">{r.code ? `${r.code} ` : ''}{r.name}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{money(r.amount)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </Card>
  )
}

export default function CombinedStatementsPage() {
  const { companyId } = useParams()
  const [from, setFrom] = useState(yearStart())
  const [to, setTo] = useState(today())
  const [position, setPosition] = useState([])
  const [performance, setPerformance] = useState([])
  const [cash, setCash] = useState([])
  const [inter, setInter] = useState([])
  const [currency, setCurrency] = useState('')
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const [b, i, n, f, c] = await Promise.all([
      supabase.rpc('acct_combined_balance_sheet', { p_company: companyId, p_as_of: to }),
      supabase.rpc('acct_combined_income_statement', { p_company: companyId, p_from: from, p_to: to }),
      supabase.rpc('acct_interbranch_balances', { p_company: companyId, p_as_of: to }),
      supabase.rpc('acct_fx_list', { p_company: companyId }),
      supabase.rpc('acct_combined_cash_flow', { p_company: companyId, p_from: from, p_to: to }),
    ])
    const err = b.error || i.error || n.error || f.error || c.error
    if (err) { if (err.code !== '42501') toast.error(err.message || 'Could not build the combined statements'); setPosition([]); setPerformance([]); setInter([]); setCash([]) } else {
      setPosition(b.data || []); setPerformance(i.data || []); setInter(n.data || []); setCash(c.data || []); setCurrency(f.data?.[0]?.reporting_currency || '')
    }
    setLoading(false)
  }, [companyId, from, to])
  useEffect(() => { load() }, [load])

  const all = inter.find((r) => !r.branch_id)
  return (
    <PageBody className="space-y-3 font-sans">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="From"><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To / as at"><input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <button className={btnCls} onClick={load} disabled={loading}>{loading ? 'Loading…' : 'Refresh'}</button>
        {currency && <span className="pb-1.5 text-xs text-gray-500">All amounts in {currency}</span>}
      </div>
      <Statement title="Combined statement of financial position" rows={position} />
      <Statement title="Combined statement of profit or loss" rows={performance} />
      <Card>
        <p className="border-b border-gray-100 px-3 py-2 text-xs font-semibold text-slate-900">Combined statement of cash flows</p>
        {cash.length === 0 ? <Empty>Nothing to show for this period.</Empty> : (
          <table className="w-full text-xs">
            <thead><tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400"><th className="px-3 py-1.5" /><th className="px-3 text-right">Receipts</th><th className="px-3 text-right">Payments</th><th className="px-3 text-right">Net</th></tr></thead>
            <tbody>
              {cash.map((r, i) => (
                <tr key={i} className={`border-b border-gray-50 ${r.line_kind !== 'line' ? 'bg-gray-50/60 font-semibold' : ''} ${r.line_kind === 'check' && Number(r.net) !== 0 ? 'text-red-600' : ''}`}>
                  <td className="px-3 py-1.5">{r.name}</td>
                  <td className="px-3 text-right tabular-nums">{r.receipts == null ? '' : money(r.receipts)}</td>
                  <td className="px-3 text-right tabular-nums">{r.payments == null ? '' : money(r.payments)}</td>
                  <td className="px-3 text-right tabular-nums">{money(r.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {all && Number(all.net) !== 0 && (
        <p className="text-xs text-red-600">The branches do not agree on what they owe each other, so the statement of financial position does not balance. See Inter-branch balances.</p>
      )}
      <p className="text-[11px] text-gray-400">The branches are added together after translation at the rates set under Settings, Exchange rates. Inter-branch accounts are left out so internal transfers do not inflate assets or liabilities.</p>
    </PageBody>
  )
}
