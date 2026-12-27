'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { Card, Empty, Field, PageBody, inputCls, monthStart, today } from '@/components/modules/accounting/ui'

const TYPES = [
  ['', 'All types'], ['general', 'General'], ['sales', 'Sales'], ['purchase', 'Purchase'],
  ['cash_receipts', 'Cash receipts'], ['cash_payments', 'Cash payments'], ['inventory', 'Inventory'],
  ['fixed_assets', 'Fixed assets'], ['tax', 'Tax'], ['system', 'System'],
]

// filter: 'all' | 'posted' | 'reversed'
export default function JournalList({ filter = 'all' }) {
  const { companyId, branchId } = useParams()
  const [from, setFrom] = useState(monthStart())
  const [to, setTo] = useState(today())
  const [type, setType] = useState('')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    let q = supabase
      .from('acct_journals')
      .select('id, journal_no, journal_type, journal_date, description, reverses_journal_id, reversed_by, source_type')
      .eq('branch', branchId)
      .gte('journal_date', from)
      .lte('journal_date', to)
      .order('journal_date', { ascending: false })
      .order('journal_no', { ascending: false })
      .limit(500)
    if (type) q = q.eq('journal_type', type)
    if (filter === 'reversed') q = q.not('reversed_by', 'is', null)
    if (filter === 'posted') q = q.is('reversed_by', null)
    const { data, error } = await q
    if (error) {
      toast.error(error.message || 'Could not load journals')
      setRows([])
    } else {
      setRows(data || [])
    }
    setLoading(false)
  }, [branchId, from, to, type, filter])

  useEffect(() => { load() }, [load])

  const base = `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/general/journals`

  return (
    <PageBody className="space-y-3 font-sans">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="From"><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <Field label="Type">
          <select className={inputCls} value={type} onChange={(e) => setType(e.target.value)}>
            {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
      </div>
      <Card>
        {loading ? <Empty>Loading…</Empty> : rows.length === 0 ? <Empty>No journals in this period.</Empty> : (
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400">
                <th className="px-3 py-2">No.</th><th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Type</th><th className="px-3 py-2">Description</th><th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((j) => (
                <tr key={j.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="px-3 py-2 font-medium"><Link className="text-core hover:underline" href={`${base}/${j.id}`}>{j.journal_no}</Link></td>
                  <td className="px-3 py-2">{j.journal_date}</td>
                  <td className="px-3 py-2 capitalize">{j.journal_type.replace('_', ' ')}</td>
                  <td className="px-3 py-2 text-gray-600">{j.description}</td>
                  <td className="px-3 py-2">
                    {j.reversed_by ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">Reversed</span>
                      : j.reverses_journal_id ? <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-600">Reversal</span>
                      : <span className="text-gray-400">Posted</span>}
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
