'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import  supabase  from '@/config/supabaseClient'
import { Card, Empty, Field, btnCls, btnGhostCls, inputCls, money, today, PageBody } from '@/components/modules/accounting/ui'
import JournalNotes from '@/components/modules/accounting/journal-notes'

export default function JournalDetailPage() {
  const { companyId, branchId, id } = useParams()
  const [journal, setJournal] = useState(null)
  const [lines, setLines] = useState([])
  const [loading, setLoading] = useState(true)
  const [reversing, setReversing] = useState(false)
  const [date, setDate] = useState(today())
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const [{ data: j, error: je }, { data: l, error: le }] = await Promise.all([
      supabase.from('acct_journals').select('*').eq('id', id).maybeSingle(),
      supabase.from('acct_journal_lines').select('id, line_no, debit, credit, memo, party_type, account:acct_accounts(code, name)').eq('journal_id', id).order('line_no'),
    ])
    if (je || le) toast.error((je || le).message || 'Could not load the journal')
    setJournal(j || null)
    setLines(l || [])
    setLoading(false)
  }, [id])

  useEffect(() => { load() }, [load])

  async function reverse() {
    if (!reason.trim()) return toast.error('Give a reason for the reversal')
    setBusy(true)
    const { error } = await supabase.rpc('acct_reverse_manual_journal', { p_journal_id: id, p_date: date, p_reason: reason.trim() })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not reverse the journal')
    toast.success('Journal reversed')
    setReversing(false)
    setReason('')
    load()
  }

  const base = `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/general/journals`
  if (loading) return <Empty>Loading…</Empty>
  if (!journal) return <Empty>Journal not found.</Empty>

  const td = lines.reduce((s, l) => s + Number(l.debit), 0)
  const tc = lines.reduce((s, l) => s + Number(l.credit), 0)

  return (
    <PageBody className="max-w-4xl space-y-3 font-sans">
      <Card className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{journal.journal_no}</h2>
            <p className="mt-0.5 text-xs text-gray-500">{journal.description}</p>
            <p className="mt-1 text-[11px] text-gray-400">
              {journal.journal_date} · <span className="capitalize">{journal.journal_type.replace('_', ' ')}</span>
              {journal.source_type ? ` · from ${journal.source_type.replace(/_/g, ' ')}` : ' · entered by hand'}
            </p>
            {journal.reversed_by && (
              <p className="mt-1 text-[11px] text-amber-700">Reversed by <Link className="underline" href={`${base}/${journal.reversed_by}`}>this journal</Link>.</p>
            )}
            {journal.reverses_journal_id && (
              <p className="mt-1 text-[11px] text-gray-500">Reverses <Link className="underline" href={`${base}/${journal.reverses_journal_id}`}>the original journal</Link>.</p>
            )}
          </div>
          {!journal.reversed_by && !journal.reverses_journal_id && !reversing && (
            <button className={btnGhostCls} onClick={() => setReversing(true)}>Reverse…</button>
          )}
        </div>
        {reversing && journal.source_type && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            <p>
              This journal was created from a {journal.source_type.replace(/_/g, ' ')} document. To reverse it, cancel that document in its own module
              (Procurement or Sales). The reversal then posts by itself.
            </p>
            <button className={btnGhostCls} onClick={() => setReversing(false)}>Close</button>
          </div>
        )}
        {reversing && !journal.source_type && (
          <div className="mt-3 flex flex-wrap items-end gap-3 border-t border-gray-100 pt-3">
            <Field label="Reversal date"><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label="Reason"><input className={`${inputCls} w-72`} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
            <button className={btnCls} disabled={busy} onClick={reverse}>{busy ? 'Reversing…' : 'Confirm reversal'}</button>
            <button className={btnGhostCls} onClick={() => setReversing(false)}>Cancel</button>
          </div>
        )}
      </Card>
      <Card>
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400">
              <th className="px-3 py-2">Account</th><th className="px-3 py-2">Memo</th>
              <th className="px-3 py-2 text-right">Debit</th><th className="px-3 py-2 text-right">Credit</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.id} className="border-b border-gray-50">
                <td className="px-3 py-2">{l.account?.code} · {l.account?.name}</td>
                <td className="px-3 py-2 text-gray-500">{l.memo}{l.party_type ? ` (${l.party_type})` : ''}</td>
                <td className="px-3 py-2 text-right">{Number(l.debit) ? money(l.debit) : ''}</td>
                <td className="px-3 py-2 text-right">{Number(l.credit) ? money(l.credit) : ''}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <td className="px-3 py-2" colSpan={2}>Total</td>
              <td className="px-3 py-2 text-right">{money(td)}</td>
              <td className="px-3 py-2 text-right">{money(tc)}</td>
            </tr>
          </tfoot>
        </table>
      </Card>
      <JournalNotes journalId={id} />
    </PageBody>
  )
}