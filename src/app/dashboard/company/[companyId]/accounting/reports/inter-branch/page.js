'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { Card, Empty, Field, PageBody, btnCls, inputCls, money, today } from '@/components/modules/accounting/ui'

export default function InterBranchPage() {
  const { companyId } = useParams()
  const [asOf, setAsOf] = useState(today())
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase.rpc('acct_interbranch_balances', { p_company: companyId, p_as_of: asOf })
    if (error) { if (error.code !== '42501') toast.error(error.message || 'Could not load the balances'); setRows([]) } else setRows(data || [])
    setLoading(false)
  }, [companyId, asOf])
  useEffect(() => { load() }, [load])

  const all = rows.find((r) => !r.branch_id)
  return (
    <PageBody className="space-y-3 font-sans">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="As at"><input type="date" className={inputCls} value={asOf} onChange={(e) => setAsOf(e.target.value)} /></Field>
        <button className={btnCls} onClick={load} disabled={loading}>{loading ? 'Loading…' : 'Refresh'}</button>
      </div>
      <Card>
        {rows.length === 0 ? <Empty>No balances.</Empty> : (
          <table className="w-full text-xs">
            <thead><tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400"><th className="px-3 py-1.5">Branch</th><th className="px-3 text-right">Due from branches</th><th className="px-3 text-right">Due to branches</th><th className="px-3 text-right">Net</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className={`border-b border-gray-50 ${!r.branch_id ? 'bg-gray-50/60 font-semibold' : ''}`}>
                  <td className="px-3 py-1.5">{r.branch_name}</td>
                  <td className="px-3 text-right tabular-nums">{money(r.due_from)}</td><td className="px-3 text-right tabular-nums">{money(r.due_to)}</td><td className="px-3 text-right tabular-nums">{money(r.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className={`px-3 py-2 text-[11px] ${all && Number(all.net) !== 0 ? 'text-red-600' : 'text-gray-400'}`}>
          {all && Number(all.net) !== 0 ? 'The branches do not agree on what they owe each other. Check the transfers between branches.' : 'What branches owe each other cancels out in the combined statements.'}
        </p>
      </Card>
    </PageBody>
  )
}
