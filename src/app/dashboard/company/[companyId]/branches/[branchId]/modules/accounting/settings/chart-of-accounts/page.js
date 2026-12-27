'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { Card, Empty, Field, PageBody, btnCls, btnGhostCls, inputCls } from '@/components/modules/accounting/ui'

const TYPES = [['asset', 'Asset'], ['liability', 'Liability'], ['equity', 'Equity'], ['revenue', 'Revenue'], ['expense', 'Expense']]

export default function ManageChartOfAccountsPage() {
  const { companyId } = useParams()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ code: '', name: '', type: 'expense' })
  const [editing, setEditing] = useState(null) // { id, name }
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    // Makes sure the company has its chart (idempotent) before reading it.
    const { error: ee } = await supabase.rpc('acct_ensure_chart_for_me', { p_company: companyId })
    if (ee && !/does not exist|schema cache/i.test(ee.message || '')) toast.error(ee.message || 'Could not prepare the chart of accounts')
    const { data, error } = await supabase
      .from('acct_accounts')
      .select('id, code, name, type, is_system, is_contra, is_bank, is_active')
      .eq('company', companyId)
      .order('code')
    if (error) { toast.error(error.message || 'Could not load the chart of accounts'); setRows([]) } else setRows(data || [])
    setLoading(false)
  }, [companyId])
  useEffect(() => { load() }, [load])

  const shown = useMemo(() => rows.filter((r) =>
    (!type || r.type === type) && (!search || `${r.code} ${r.name}`.toLowerCase().includes(search.toLowerCase()))), [rows, type, search])

  async function add(e) {
    e.preventDefault()
    setBusy(true)
    const { error } = await supabase.rpc('acct_create_account', { p_company: companyId, p_code: form.code, p_name: form.name, p_type: form.type })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not add the account')
    toast.success('Account added')
    setForm({ code: '', name: '', type: 'expense' })
    setAdding(false)
    load()
  }

  async function save(r, patch) {
    setBusy(true)
    const { error } = await supabase.rpc('acct_update_account', {
      p_account_id: r.id, p_name: patch.name ?? r.name, p_is_active: patch.is_active ?? r.is_active,
    })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not update the account')
    toast.success('Account updated')
    setEditing(null)
    load()
  }

  return (
    <PageBody className="space-y-3 font-sans">
      <p className="text-[11px] text-gray-400">The chart of accounts is shared by every branch of the company. Control accounts used by the system cannot be switched off, and an account with postings cannot be deactivated.</p>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Search"><input className={inputCls} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Number or name" /></Field>
        <Field label="Type">
          <select className={inputCls} value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All</option>{TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
        <button className={btnCls} onClick={() => setAdding((v) => !v)}>{adding ? 'Close' : 'Add account'}</button>
      </div>

      {adding && (
        <Card className="p-4">
          <form onSubmit={add} className="flex flex-wrap items-end gap-3">
            <Field label="Account number"><input className={`${inputCls} w-28`} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="e.g. 6155" /></Field>
            <Field label="Name"><input className={`${inputCls} w-64`} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Type">
              <select className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Field>
            <button type="submit" className={btnCls} disabled={busy}>{busy ? 'Saving…' : 'Save account'}</button>
          </form>
          <p className="mt-2 text-[11px] text-gray-400">Numbers start with 1 for assets, 2 liabilities, 3 equity, 4 revenue, 5 to 7 expenses.</p>
        </Card>
      )}

      <Card>
        {loading ? <Empty>Loading…</Empty> : shown.length === 0 ? <Empty>No accounts match.</Empty> : (
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400">
                <th className="px-3 py-2">Number</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">Type</th><th className="px-3 py-2">Notes</th><th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className={`border-b border-gray-50 ${r.is_active ? '' : 'text-gray-400'}`}>
                  <td className="px-3 py-2 font-medium">{r.code}</td>
                  <td className="px-3 py-2">
                    {editing?.id === r.id ? (
                      <span className="flex gap-2">
                        <input className={`${inputCls} w-64`} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                        <button className={btnCls} disabled={busy} onClick={() => save(r, { name: editing.name })}>Save</button>
                        <button className={btnGhostCls} onClick={() => setEditing(null)}>Cancel</button>
                      </span>
                    ) : r.name}
                  </td>
                  <td className="px-3 py-2 capitalize">{r.type}</td>
                  <td className="px-3 py-2 text-[11px] text-gray-500">
                    {[r.is_system && 'Control account', r.is_contra && 'Contra', r.is_bank && 'Bank', !r.is_active && 'Inactive'].filter(Boolean).join(' · ')}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {!r.is_system && editing?.id !== r.id && (
                      <span className="flex justify-end gap-3">
                        <button className="text-core hover:underline" onClick={() => setEditing({ id: r.id, name: r.name })}>Rename</button>
                        <button className="text-gray-500 hover:underline" disabled={busy} onClick={() => save(r, { is_active: !r.is_active })}>{r.is_active ? 'Deactivate' : 'Activate'}</button>
                      </span>
                    )}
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
