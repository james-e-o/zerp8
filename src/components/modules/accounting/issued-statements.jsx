'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { Card, Empty, Field, btnCls, inputCls, money } from '@/components/modules/accounting/ui'

function Table({ title, rows, cols }) {
  return (
    <div>
      <p className="mb-1 text-xs font-semibold text-slate-900">{title}</p>
      <table className="w-full text-xs">
        <tbody>
          {(rows || []).map((r, i) => (
            <tr key={i} className={`border-b border-gray-50 ${r.line_kind && r.line_kind !== 'line' ? 'font-semibold' : ''}`}>
              <td className="py-1">{r.code ? `${r.code} ` : ''}{r.name}</td>
              {cols.map((c) => <td key={c} className="py-1 text-right tabular-nums">{money(r[c])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// Issue and list the saved statements of closed months or a closed year. canIssue only hides the form; the database decides.
export default function IssuedStatements({ defaultFrom = '', defaultTo = '' }) {
  const { branchId } = useParams()
  const [list, setList] = useState([])
  const [from, setFrom] = useState(defaultFrom)
  const [to, setTo] = useState(defaultTo)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(null)
  const [snap, setSnap] = useState(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('acct_statement_issue_list', { p_branch: branchId })
    if (error) { if (error.code !== '42501') toast.error(error.message || 'Could not load the issued statements'); setList([]) } else setList(data || [])
  }, [branchId])
  useEffect(() => { load() }, [load])
  useEffect(() => { setFrom(defaultFrom); setTo(defaultTo) }, [defaultFrom, defaultTo])

  async function issue() {
    if (!from || !to) return toast.error('Choose the first and last day')
    setBusy(true)
    const { error } = await supabase.rpc('acct_issue_statements', { p_branch: branchId, p_from: from, p_to: to, p_note: note || null })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not issue the statements')
    toast.success('Statements issued')
    setNote(''); load()
  }

  async function view(id) {
    if (open === id) { setOpen(null); setSnap(null); return }
    const { data, error } = await supabase.rpc('acct_statement_issue_get', { p_issue: id })
    if (error) return toast.error(error.message || 'Could not open the statements')
    setOpen(id); setSnap(data)
  }

  return (
    <Card className="space-y-3 p-4">
      <div>
        <h2 className="text-sm font-semibold text-slate-900">Issued financial statements</h2>
        <p className="mt-0.5 text-xs text-gray-500">A saved copy of the statement of financial position, profit or loss and cash flow for closed months. Issuing again creates a new version.</p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="From (1st of month)"><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To (last day of month)"><input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <Field label="Note"><input className={`${inputCls} w-56`} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <button className={btnCls} disabled={busy} onClick={issue}>{busy ? 'Working…' : 'Issue statements'}</button>
      </div>
      {list.length === 0 ? <Empty>Nothing issued yet.</Empty> : (
        <table className="w-full text-xs">
          <thead><tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400"><th className="py-1.5">Covers</th><th>Version</th><th>Issued by</th><th>Issued</th><th /></tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.issue_id} className="border-b border-gray-50 align-top">
                <td className="py-1.5">{r.issue_from} to {r.issue_to}{r.issue_kind === 'year' && <span className="ml-1 rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px]">Year</span>}</td>
                <td>v{r.issue_version}{r.is_latest ? '' : ' (replaced)'}</td>
                <td>{r.issued_by_name || ''}</td>
                <td>{String(r.issued_at).slice(0, 10)}</td>
                <td className="text-right"><button className="text-core hover:underline" onClick={() => view(r.issue_id)}>{open === r.issue_id ? 'Hide' : 'View'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {snap && (
        <div className="space-y-4 border-t border-gray-100 pt-3">
          <p className="text-[11px] text-gray-500">{snap.from} to {snap.to}, {snap.currency}. Version {snap.version}.{snap.note ? ` ${snap.note}` : ''}</p>
          <Table title="Statement of financial position" rows={snap.position} cols={['amount']} />
          <Table title="Statement of profit or loss" rows={snap.performance} cols={['amount']} />
          <Table title="Statement of cash flows" rows={snap.cash_flow} cols={['net']} />
        </div>
      )}
    </Card>
  )
}