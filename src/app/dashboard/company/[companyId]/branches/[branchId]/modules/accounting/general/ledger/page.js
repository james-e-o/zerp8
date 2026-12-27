'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import  supabase from '@/config/supabaseClient'
import { Card, Empty, Field, inputCls, money, monthStart, today, PageBody } from '@/components/modules/accounting/ui'

export default function LedgerPage() {
  const { companyId, branchId } = useParams()
  const [accounts, setAccounts] = useState([])
  const [accountId, setAccountId] = useState('')
  const [from, setFrom] = useState(monthStart())
  const [to, setTo] = useState(today())
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    ;(async () => {
      const { data, error } = await supabase.from('acct_accounts').select('id, code, name').eq('company', companyId).order('code')
      if (error) toast.error(error.message || 'Could not load accounts')
      else setAccounts(data || [])
    })()
  }, [companyId])

  const load = useCallback(async () => {
    if (!accountId) { setRows([]); return }
    setLoading(true)
    const { data, error } = await supabase.rpc('acct_general_ledger', { p_branch: branchId, p_account_id: accountId, p_from: from, p_to: to })
    if (error) { toast.error(error.message || 'Could not load the ledger'); setRows([]) } else setRows(data || [])
    setLoading(false)
  }, [accountId, branchId, from, to])

  useEffect(() => { load() }, [load])

  const base = `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/general/journals`

  return (
    <PageBody className="space-y-3 font-sans">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Account">
          <select className={`${inputCls} w-72`} value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            <option value="">Select account…</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}
          </select>
        </Field>
        <Field label="From"><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
      </div>
      <Card>
        {!accountId ? <Empty>Choose an account to see its ledger.</Empty> : loading ? <Empty>Loading…</Empty> : rows.length === 0 ? <Empty>No postings in this period.</Empty> : (
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400">
                <th className="px-3 py-2">Date</th><th className="px-3 py-2">Journal</th><th className="px-3 py-2">Description</th>
                <th className="px-3 py-2 text-right">Debit</th><th className="px-3 py-2 text-right">Credit</th><th className="px-3 py-2 text-right">Balance</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-b border-gray-50">
                  <td className="px-3 py-2">{r.entry_date}</td>
                  <td className="px-3 py-2">{r.journal_id ? <Link className="text-core hover:underline" href={`${base}/${r.journal_id}`}>{r.journal_no}</Link> : r.journal_no}</td>
                  <td className="px-3 py-2 text-gray-600">{r.memo || r.description}</td>
                  <td className="px-3 py-2 text-right">{Number(r.debit) ? money(r.debit) : ''}</td>
                  <td className="px-3 py-2 text-right">{Number(r.credit) ? money(r.credit) : ''}</td>
                  <td className="px-3 py-2 text-right font-medium">{money(r.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </PageBody>
  )
}
