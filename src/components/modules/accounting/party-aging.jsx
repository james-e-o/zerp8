'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { Card, Empty, Field, inputCls, money, today } from './ui'

// Ageing of customers (receivables) or suppliers (payables), plus the control-account check.
export default function PartyAging({ partyType }) {
  const { branchId } = useParams()
  const isCustomer = partyType === 'customer'
  const [asOf, setAsOf] = useState(today())
  const [rows, setRows] = useState([])
  const [names, setNames] = useState({})
  const [recon, setRecon] = useState(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const [{ data, error }, { data: rc, error: re }] = await Promise.all([
      supabase.rpc('acct_party_aging', { p_branch: branchId, p_party_type: partyType, p_as_of: asOf }),
      supabase.rpc('acct_control_reconciliation', { p_branch: branchId, p_as_of: asOf }),
    ])
    if (error) { toast.error(error.message || 'Could not load the ageing'); setRows([]) } else setRows(data || [])
    if (re) toast.error(re.message || 'Could not check the control account')
    else setRecon((rc || []).find((r) => r.code === (isCustomer ? '1200' : '2000')) || null)

    const ids = (data || []).map((r) => r.party_id)
    if (ids.length) {
      const { data: parties, error: pe } = await supabase.from(isCustomer ? 'customers' : 'suppliers').select('id, name').in('id', ids)
      if (pe) toast.error(pe.message || 'Could not load names')
      else setNames(Object.fromEntries((parties || []).map((p) => [p.id, p.name])))
    }
    setLoading(false)
  }, [branchId, partyType, asOf, isCustomer])

  useEffect(() => { load() }, [load])

  const sum = (k) => rows.reduce((s, r) => s + Number(r[k] || 0), 0)
  const diff = recon ? Number(recon.difference) : 0

  return (
    <div className="space-y-3 font-sans">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="As at"><input type="date" className={inputCls} value={asOf} onChange={(e) => setAsOf(e.target.value)} /></Field>
        {recon && (
          <p className={`pb-1.5 text-[11px] ${Math.abs(diff) < 0.005 ? 'text-emerald-600' : 'text-amber-600'}`}>
            {isCustomer ? 'Receivables' : 'Payables'} control account {money(recon.gl_balance)} ·{' '}
            {Math.abs(diff) < 0.005 ? 'agrees with the ledger below' : `${money(Math.abs(diff))} is posted without a ${partyType}`}
          </p>
        )}
      </div>
      <Card>
        {loading ? <Empty>Loading…</Empty> : rows.length === 0 ? <Empty>No outstanding balances.</Empty> : (
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400">
                <th className="px-3 py-2">{isCustomer ? 'Customer' : 'Supplier'}</th>
                <th className="px-3 py-2 text-right">0–30</th><th className="px-3 py-2 text-right">31–60</th>
                <th className="px-3 py-2 text-right">61–90</th><th className="px-3 py-2 text-right">90+</th>
                <th className="px-3 py-2 text-right">Unapplied</th><th className="px-3 py-2 text-right">Balance</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.party_id} className="border-b border-gray-50">
                  <td className="px-3 py-2">{names[r.party_id] || 'Unknown'}</td>
                  <td className="px-3 py-2 text-right">{money(r.current_0_30)}</td>
                  <td className="px-3 py-2 text-right">{money(r.d31_60)}</td>
                  <td className="px-3 py-2 text-right">{money(r.d61_90)}</td>
                  <td className="px-3 py-2 text-right">{money(r.over_90)}</td>
                  <td className="px-3 py-2 text-right text-gray-500">{Number(r.unapplied) ? money(r.unapplied) : ''}</td>
                  <td className="px-3 py-2 text-right font-medium">{money(r.balance)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <td className="px-3 py-2">Total</td>
                <td className="px-3 py-2 text-right">{money(sum('current_0_30'))}</td>
                <td className="px-3 py-2 text-right">{money(sum('d31_60'))}</td>
                <td className="px-3 py-2 text-right">{money(sum('d61_90'))}</td>
                <td className="px-3 py-2 text-right">{money(sum('over_90'))}</td>
                <td className="px-3 py-2 text-right">{money(sum('unapplied'))}</td>
                <td className="px-3 py-2 text-right">{money(sum('balance'))}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </Card>
    </div>
  )
}
