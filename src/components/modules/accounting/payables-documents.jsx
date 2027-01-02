'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { Card, Empty, Field, PageBody, inputCls, money } from '@/components/modules/accounting/ui'

// Accounting > Payables > Bills and Payments.
// Read-only lists taken from the books, not from Procurement: one row per accounting entry that a supplier
// document made. The document itself (and anything that changes it) stays in Procurement.

const KINDS = {
  bills: {
    title: 'Bills',
    blurb: 'Supplier bills as they were posted to the books, and the credits and returns that reduced them.',
    types: {
      supplier_bill: { label: 'Bill', sign: 1 },
      supplier_credit: { label: 'Credit or debit note', sign: -1 },
      purchase_return: { label: 'Purchase return', sign: -1 },
    },
    empty: 'No supplier bills have been posted to the books yet.',
  },
  payments: {
    title: 'Payments',
    blurb: 'Money paid to suppliers, and cancelled payments, as posted to the books.',
    types: {
      supplier_payment: { label: 'Payment', sign: -1 },
      supplier_payment_reversal: { label: 'Payment cancelled', sign: 1 },
      supplier_refund: { label: 'Refund received', sign: 1 },
    },
    empty: 'No supplier payments have been posted to the books yet.',
  },
}

export function PayablesDocuments({ kind }) {
  const config = KINDS[kind]
  const { companyId, branchId } = useParams()
  const journalBase = `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/general/journals`
  const [rows, setRows] = useState([])
  const [suppliers, setSuppliers] = useState({})
  const [loading, setLoading] = useState(true)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [search, setSearch] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    let query = supabase
      .from('acct_journals')
      .select(
        'id, journal_no, journal_date, source_type, description, reversed_by, reverses_journal_id, lines:acct_journal_lines(debit, credit, party_type, party_id, account:acct_accounts(code))'
      )
      .eq('branch', branchId)
      .in('source_type', Object.keys(config.types))
      .order('journal_date', { ascending: false })
      .order('journal_no', { ascending: false })
      .limit(300)
    if (from) query = query.gte('journal_date', from)
    if (to) query = query.lte('journal_date', to)
    const { data, error } = await query
    if (error) {
      console.error('Could not load the list:', error)
      toast.error(error.message || 'Could not load the list')
      setRows([])
      setLoading(false)
      return
    }

    const mapped = (data || []).map((journal) => {
      const control = (journal.lines || []).filter((line) => line.account?.code === '2000')
      const net = control.reduce((sum, line) => sum + Number(line.credit || 0) - Number(line.debit || 0), 0)
      const supplierId = control.find((line) => line.party_id)?.party_id || null
      return { ...journal, amount: Math.abs(net), supplierId }
    })
    setRows(mapped)

    const ids = [...new Set(mapped.map((row) => row.supplierId).filter(Boolean))]
    if (ids.length > 0) {
      const { data: supplierRows, error: supplierError } = await supabase.from('suppliers').select('id, name').in('id', ids)
      if (supplierError) toast.error(supplierError.message || 'Could not load the supplier names')
      setSuppliers(Object.fromEntries((supplierRows || []).map((row) => [row.id, row.name])))
    } else {
      setSuppliers({})
    }
    setLoading(false)
  }, [branchId, from, to, config])

  useEffect(() => {
    load()
  }, [load])

  const shown = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return rows
    return rows.filter((row) => `${row.journal_no} ${suppliers[row.supplierId] || ''} ${row.description || ''}`.toLowerCase().includes(term))
  }, [rows, suppliers, search])

  const total = shown.reduce((sum, row) => sum + (row.reversed_by || row.reverses_journal_id ? 0 : row.amount), 0)

  return (
    <PageBody className="space-y-3 font-sans">
      <div>
        <h2 className="text-sm font-semibold text-slate-900">{config.title}</h2>
        <p className="mt-0.5 text-xs text-gray-500">{config.blurb} To change one, open the document in Procurement.</p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <Field label="From"><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <Field label="Search"><input className={`${inputCls} w-56`} placeholder="Supplier or entry number" value={search} onChange={(e) => setSearch(e.target.value)} /></Field>
      </div>

      {loading ? (
        <Empty>Loading…</Empty>
      ) : shown.length === 0 ? (
        <Card className="p-4"><p className="text-xs text-gray-500">{config.empty}</p></Card>
      ) : (
        <Card>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400">
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Entry</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Supplier</th>
                <th className="px-3 py-2 text-right">Amount</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <tr key={row.id} className="border-b border-gray-50">
                  <td className="px-3 py-2">{row.journal_date}</td>
                  <td className="px-3 py-2">
                    <Link className="text-core underline" href={`${journalBase}/${row.id}`}>{row.journal_no}</Link>
                  </td>
                  <td className="px-3 py-2">{config.types[row.source_type]?.label || row.source_type}</td>
                  <td className="px-3 py-2">
                    {row.supplierId ? suppliers[row.supplierId] || '…' : <span className="text-amber-700">No supplier on the entry</span>}
                  </td>
                  <td className="px-3 py-2 text-right">{money(row.amount)}</td>
                  <td className="px-3 py-2 text-right text-[11px] text-amber-700">
                    {row.reversed_by ? 'Reversed' : row.reverses_journal_id ? 'Reversal' : ''}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <td className="px-3 py-2" colSpan={4}>Total (entries that were not reversed)</td>
                <td className="px-3 py-2 text-right">{money(total)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
          {rows.length >= 300 && <p className="px-3 py-2 text-[11px] text-gray-400">Showing the latest 300. Narrow the dates to see others.</p>}
        </Card>
      )}
    </PageBody>
  )
}
