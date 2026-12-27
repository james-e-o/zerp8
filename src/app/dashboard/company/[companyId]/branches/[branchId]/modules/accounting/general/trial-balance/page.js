'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import  supabase  from '@/config/supabaseClient'
import { Card, Empty, Field, inputCls, money, today, yearStart, PageBody } from '@/components/modules/accounting/ui'

export default function TrialBalancePage() {
  const { branchId } = useParams()
  const [from, setFrom] = useState(yearStart())
  const [to, setTo] = useState(today())
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase.rpc('acct_trial_balance', { p_branch: branchId, p_from: from, p_to: to })
    if (error) { toast.error(error.message || 'Could not load the trial balance'); setRows([]) } else setRows(data || [])
    setLoading(false)
  }, [branchId, from, to])

  useEffect(() => { load() }, [load])

  const t = useMemo(() => rows.reduce((s, r) => ({
    debit: s.debit + Number(r.debit), credit: s.credit + Number(r.credit),
    dr: s.dr + Math.max(Number(r.closing), 0), cr: s.cr + Math.max(-Number(r.closing), 0),
  }), { debit: 0, credit: 0, dr: 0, cr: 0 }), [rows])
  const balanced = Math.abs(t.dr - t.cr) < 0.005

  return (
    <PageBody className="space-y-3 font-sans">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="From"><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
      </div>
      <Card>
        {loading ? <Empty>Loading…</Empty> : rows.length === 0 ? <Empty>Nothing posted yet.</Empty> : (
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400">
                <th className="px-3 py-2">Account</th><th className="px-3 py-2 text-right">Opening</th>
                <th className="px-3 py-2 text-right">Debit</th><th className="px-3 py-2 text-right">Credit</th>
                <th className="px-3 py-2 text-right">Closing Dr</th><th className="px-3 py-2 text-right">Closing Cr</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.account_id} className="border-b border-gray-50">
                  <td className="px-3 py-2">{r.code} · {r.name}</td>
                  <td className="px-3 py-2 text-right text-gray-500">{money(r.opening)}</td>
                  <td className="px-3 py-2 text-right">{money(r.debit)}</td>
                  <td className="px-3 py-2 text-right">{money(r.credit)}</td>
                  <td className="px-3 py-2 text-right">{Number(r.closing) > 0 ? money(r.closing) : ''}</td>
                  <td className="px-3 py-2 text-right">{Number(r.closing) < 0 ? money(-Number(r.closing)) : ''}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <td className="px-3 py-2">Total</td><td />
                <td className="px-3 py-2 text-right">{money(t.debit)}</td>
                <td className="px-3 py-2 text-right">{money(t.credit)}</td>
                <td className="px-3 py-2 text-right">{money(t.dr)}</td>
                <td className="px-3 py-2 text-right">{money(t.cr)}</td>
              </tr>
              <tr><td colSpan={6} className={`px-3 pb-2 text-[11px] ${balanced ? 'text-emerald-600' : 'text-red-600'}`}>
                {balanced ? 'Debits equal credits.' : 'Debits and credits do not agree — contact support.'}
              </td></tr>
            </tfoot>
          </table>
        )}
      </Card>
    </PageBody>
  )
}
