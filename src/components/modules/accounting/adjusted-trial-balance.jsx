'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { Card, Empty, money } from '@/components/modules/accounting/ui'

// Balances before and after the post-closing adjustments of one accounting year. Debit is positive, credit negative.
export default function AdjustedTrialBalance({ yearStart, refreshKey = 0 }) {
  const { branchId } = useParams()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!yearStart) { setRows([]); return }
    let live = true
    setLoading(true)
    supabase.rpc('acct_adjusted_trial_balance', { p_branch: branchId, p_year_start: yearStart }).then(({ data, error }) => {
      if (!live) return
      if (error) { if (error.code !== '42501') toast.error(error.message || 'Could not load the adjusted trial balance'); setRows([]) } else setRows(data || [])
      setLoading(false)
    })
    return () => { live = false }
  }, [branchId, yearStart, refreshKey])

  const sum = (k) => rows.reduce((s, r) => s + Number(r[k] || 0), 0)
  return (
    <Card>
      <p className="border-b border-gray-100 px-3 py-2 text-xs font-semibold text-slate-900">Adjusted trial balance</p>
      {loading ? <Empty>Loading…</Empty> : rows.length === 0 ? <Empty>No balances for this year.</Empty> : (
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400">
              <th className="px-3 py-1.5">Account</th><th className="px-3 text-right">Before adjustments</th><th className="px-3 text-right">Adjustments</th><th className="px-3 text-right">Adjusted</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.account_code} className="border-b border-gray-50">
                <td className="px-3 py-1.5">{r.account_code} {r.account_name}</td>
                <td className="px-3 text-right tabular-nums">{money(r.unadjusted)}</td>
                <td className="px-3 text-right tabular-nums">{Number(r.adjustments) ? money(r.adjustments) : ''}</td>
                <td className="px-3 text-right tabular-nums font-medium">{money(r.adjusted)}</td>
              </tr>
            ))}
            <tr className="bg-gray-50/60 font-semibold">
              <td className="px-3 py-1.5">Total (should be zero)</td>
              <td className="px-3 text-right tabular-nums">{money(sum('unadjusted'))}</td><td className="px-3 text-right tabular-nums">{money(sum('adjustments'))}</td><td className="px-3 text-right tabular-nums">{money(sum('adjusted'))}</td>
            </tr>
          </tbody>
        </table>
      )}
      <p className="px-3 py-2 text-[11px] text-gray-400">Debits are positive and credits negative. The year&apos;s closing journal is left out, so revenue and expenses show the year&apos;s results. Adjustments are the post-closing adjustments posted into this year.</p>
    </Card>
  )
}
