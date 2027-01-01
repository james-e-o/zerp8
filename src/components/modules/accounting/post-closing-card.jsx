'use client'

import { useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { Card, Field, btnCls, inputCls } from '@/components/modules/accounting/ui'
import JournalLinesEditor, { cleanLines, emptyLines } from '@/components/modules/accounting/journal-lines-editor'

// A balanced adjustment dated inside an already closed accounting year.
export default function PostClosingCard({ defaultDate = '', onDone }) {
  const { companyId, branchId } = useParams()
  const [date, setDate] = useState(defaultDate)
  const [reason, setReason] = useState('')
  const [lines, setLines] = useState(emptyLines())
  const [busy, setBusy] = useState(false)

  async function submit() {
    const clean = cleanLines(lines)
    if (!date) return toast.error('Choose the adjustment date')
    if (!reason.trim()) return toast.error('Give the reason for the adjustment')
    if (clean.length < 2) return toast.error('Enter at least two lines')
    setBusy(true)
    const { data, error } = await supabase.rpc('acct_request_post_closing', { p_company: companyId, p_branch: branchId, p_date: date, p_reason: reason.trim(), p_lines: clean, p_description: null })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not make the adjustment')
    const row = Array.isArray(data) ? data[0] : data
    toast.success(row?.outcome === 'pending' ? 'Adjustment sent for approval' : 'Adjustment posted')
    setReason(''); setLines(emptyLines())
    onDone?.()
  }

  return (
    <Card className="space-y-3 p-4">
      <div>
        <h2 className="text-sm font-semibold text-slate-900">Post-closing adjustments</h2>
        <p className="mt-0.5 text-xs text-gray-500">For a change to a year that is already closed. The year stays closed. The adjustment is dated inside that year and shows on its statements.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Field label="Date inside the closed year"><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Reason (required)"><input className={`${inputCls} w-80`} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      </div>
      <JournalLinesEditor value={lines} onChange={setLines} />
      <button className={btnCls} disabled={busy} onClick={submit}>{busy ? 'Working…' : 'Submit adjustment'}</button>
      <p className="text-[11px] text-gray-400">Needs approval from someone who can manage periods, unless you can manage periods yourself. Statements already issued for that year are not changed. Issue them again to create a new version.</p>
    </Card>
  )
}