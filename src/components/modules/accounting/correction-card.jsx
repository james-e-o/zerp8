'use client'

import { useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { Card, Field, btnCls, inputCls, today, money } from '@/components/modules/accounting/ui'
import JournalLinesEditor, { cleanLines, emptyLines } from '@/components/modules/accounting/journal-lines-editor'

// Correct a hand-entered journal: reverse it and (optionally) post the right one. Never edits the original.
export default function CorrectionCard({ onDone }) {
  const { companyId, branchId } = useParams()
  const [search, setSearch] = useState('')
  const [found, setFound] = useState(null)
  const [journal, setJournal] = useState(null)
  const [date, setDate] = useState(today())
  const [reason, setReason] = useState('')
  const [replace, setReplace] = useState(true)
  const [lines, setLines] = useState(emptyLines())
  const [busy, setBusy] = useState(false)

  async function find() {
    const { data, error } = await supabase.rpc('acct_correctable_journals', { p_branch: branchId, p_search: search || null })
    if (error) return toast.error(error.message || 'Could not search the journals')
    setFound(data || [])
  }

  async function submit() {
    if (!journal) return toast.error('Choose the journal to correct')
    if (!reason.trim()) return toast.error('Give the reason for the correction')
    const clean = replace ? cleanLines(lines) : []
    if (replace && clean.length < 2) return toast.error('Enter the correct journal lines, or switch off "Post the correct journal"')
    setBusy(true)
    const { data, error } = await supabase.rpc('acct_request_correction', { p_company: companyId, p_branch: branchId, p_journal: journal.journal_id, p_date: date, p_reason: reason.trim(), p_lines: clean })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not make the correction')
    const row = Array.isArray(data) ? data[0] : data
    toast.success(row?.outcome === 'pending' ? 'Correction sent for approval' : 'Correction posted')
    setJournal(null); setReason(''); setLines(emptyLines()); setFound(null)
    onDone?.()
  }

  return (
    <Card className="space-y-3 p-4">
      <div>
        <h2 className="text-sm font-semibold text-slate-900">Correct a journal</h2>
        <p className="mt-0.5 text-xs text-gray-500">The original journal stays as it is. It is reversed and, if you want, the right journal is posted, both dated in a month that is open or on hold.</p>
      </div>
      {!journal ? (
        <>
          <div className="flex gap-2">
            <input className={`${inputCls} w-64`} placeholder="Journal number or description" value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && find()} />
            <button className={btnCls} onClick={find}>Find</button>
          </div>
          {found && (found.length === 0 ? <p className="text-xs text-gray-500">No hand-entered journals found. Journals created by invoices, bills and payments are corrected on the document.</p> : (
            <table className="w-full text-xs">
              <tbody>
                {found.map((j) => (
                  <tr key={j.journal_id} className="border-b border-gray-50">
                    <td className="py-1.5">{j.journal_no}</td><td>{j.journal_date}</td><td className="text-gray-500">{j.description}</td>
                    <td className="text-right tabular-nums">{money(j.amount)}</td>
                    <td className="text-right"><button className="text-core hover:underline" onClick={() => setJournal(j)}>Correct</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </>
      ) : (
        <>
          <p className="text-xs text-gray-700">Correcting <b>{journal.journal_no}</b> ({journal.journal_date}, {money(journal.amount)}) <button className="ml-2 text-core hover:underline" onClick={() => setJournal(null)}>Choose another</button></p>
          <div className="flex flex-wrap gap-3">
            <Field label="Correction date"><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label="Reason (required)"><input className={`${inputCls} w-80`} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          </div>
          <label className="flex items-center gap-2 text-xs text-gray-700"><input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} /> Post the correct journal</label>
          {replace && <JournalLinesEditor value={lines} onChange={setLines} />}
          <button className={btnCls} disabled={busy} onClick={submit}>{busy ? 'Working…' : 'Submit correction'}</button>
        </>
      )}
    </Card>
  )
}