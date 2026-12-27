'use client'

import { useEffect, useMemo, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { toast } from 'sonner'

import  supabase  from '@/config/supabaseClient'
import { Card, Field, btnCls, btnGhostCls, inputCls, money, today, PageBody } from '@/components/modules/accounting/ui'

const MANUAL = [['general', 'General'], ['cash_receipts', 'Cash receipts'], ['cash_payments', 'Cash payments']]
const blank = () => ({ account_code: '', debit: '', credit: '', memo: '' })

export default function NewJournalPage() {
  const { companyId, branchId } = useParams()
  const router = useRouter()
  const [accounts, setAccounts] = useState([])
  const [type, setType] = useState('general')
  const [date, setDate] = useState(today())
  const [description, setDescription] = useState('')
  const [lines, setLines] = useState([blank(), blank()])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    ;(async () => {
      const { data, error } = await supabase
        .from('acct_accounts')
        .select('code, name, is_system, is_bank, is_active')
        .eq('company', companyId)
        .eq('is_active', true)
        .order('code')
      if (error) toast.error(error.message || 'Could not load the chart of accounts')
      else setAccounts(data || [])
    })()
  }, [companyId])

  // System accounts cannot be posted to by hand; bank accounts only in cash journals.
  const usable = useMemo(
    () => accounts.filter((a) => !a.is_system && (!a.is_bank || type !== 'general')),
    [accounts, type]
  )

  const totals = useMemo(() => {
    const d = lines.reduce((s, l) => s + (Number(l.debit) || 0), 0)
    const c = lines.reduce((s, l) => s + (Number(l.credit) || 0), 0)
    return { d, c, diff: Math.round((d - c) * 100) / 100 }
  }, [lines])

  const setLine = (i, patch) => setLines((ls) => ls.map((l, k) => (k === i ? { ...l, ...patch } : l)))

  async function submit(e) {
    e.preventDefault()
    const filled = lines.filter((l) => l.account_code && (Number(l.debit) || Number(l.credit)))
    if (!description.trim()) return toast.error('Add a description')
    if (filled.length < 2) return toast.error('A journal needs at least two lines')
    if (filled.some((l) => Number(l.debit) && Number(l.credit))) return toast.error('A line is either debit or credit, not both')
    if (totals.diff !== 0) return toast.error(`Debits and credits differ by ${money(Math.abs(totals.diff))}`)

    setSaving(true)
    const { data, error } = await supabase.rpc('acct_post_manual_journal', {
      p_branch: branchId,
      p_journal_type: type,
      p_date: date,
      p_description: description.trim(),
      p_lines: filled.map((l) => ({
        account_code: l.account_code,
        debit: Number(l.debit) || 0,
        credit: Number(l.credit) || 0,
        memo: l.memo || null,
      })),
    })
    setSaving(false)
    if (error) return toast.error(error.message || 'Could not post the journal')
    toast.success('Journal posted')
    router.push(`/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/general/journals/${data}`)
  }

  return (
    <form onSubmit={submit} className="min-h-0 flex-1 overflow-y-auto p-3"><div className="max-w-4xl space-y-3 font-sans">
      <Card className="space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Journal type">
            <select className={inputCls} value={type} onChange={(e) => setType(e.target.value)}>
              {MANUAL.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          <Field label="Date"><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Description"><input className={inputCls} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        </div>
      </Card>

      <Card className="p-4">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-gray-400">
              <th className="pb-2 pr-2">Account</th><th className="pb-2 pr-2 w-32">Debit</th>
              <th className="pb-2 pr-2 w-32">Credit</th><th className="pb-2 pr-2">Memo</th><th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i}>
                <td className="py-1 pr-2">
                  <select className={`${inputCls} w-full`} value={l.account_code} onChange={(e) => setLine(i, { account_code: e.target.value })}>
                    <option value="">Select account…</option>
                    {usable.map((a) => <option key={a.code} value={a.code}>{a.code} · {a.name}</option>)}
                  </select>
                </td>
                <td className="py-1 pr-2"><input type="number" min="0" step="0.01" className={`${inputCls} w-full text-right`} value={l.debit} onChange={(e) => setLine(i, { debit: e.target.value, credit: e.target.value ? '' : l.credit })} /></td>
                <td className="py-1 pr-2"><input type="number" min="0" step="0.01" className={`${inputCls} w-full text-right`} value={l.credit} onChange={(e) => setLine(i, { credit: e.target.value, debit: e.target.value ? '' : l.debit })} /></td>
                <td className="py-1 pr-2"><input className={`${inputCls} w-full`} value={l.memo} onChange={(e) => setLine(i, { memo: e.target.value })} /></td>
                <td className="py-1">
                  {lines.length > 2 && <button type="button" className="text-gray-400 hover:text-red-600" onClick={() => setLines((ls) => ls.filter((_, k) => k !== i))} aria-label="Remove line">×</button>}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-gray-100 font-medium">
              <td className="pt-2"><button type="button" className="text-core hover:underline" onClick={() => setLines((ls) => [...ls, blank()])}>+ Add line</button></td>
              <td className="pt-2 pr-2 text-right">{money(totals.d)}</td>
              <td className="pt-2 pr-2 text-right">{money(totals.c)}</td>
              <td colSpan={2} className={`pt-2 ${totals.diff === 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
                {totals.diff === 0 ? 'Balanced' : `Out by ${money(Math.abs(totals.diff))}`}
              </td>
            </tr>
          </tfoot>
        </table>
      </Card>

      <div className="flex gap-2">
        <button type="submit" disabled={saving} className={btnCls}>{saving ? 'Posting…' : 'Post journal'}</button>
        <button type="button" className={btnGhostCls} onClick={() => router.back()}>Cancel</button>
      </div>
    </div></form>
  )
}
