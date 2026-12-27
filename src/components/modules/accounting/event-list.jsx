'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { Card, Empty, Field, PageBody, btnGhostCls, inputCls, monthStart, today } from './ui'
import { TYPE_LABELS, typeLabel } from './event-summary'

const PAGE = 50
const STATUS_STYLE = { posted: 'bg-emerald-50 text-emerald-700', pending: 'bg-gray-100 text-gray-600', failed: 'bg-red-50 text-red-700' }

export default function EventList() {
  const { companyId, branchId } = useParams()
  const [from, setFrom] = useState(monthStart())
  const [to, setTo] = useState(today())
  const [status, setStatus] = useState('')
  const [type, setType] = useState('')
  const [sort, setSort] = useState('event_date')
  const [dir, setDir] = useState('desc')
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const total = rows[0] ? Number(rows[0].total_count) : 0

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase.rpc('acct_event_list', {
      p_branch: branchId, p_from: from, p_to: to, p_status: status || null, p_source_type: type || null,
      p_sort: sort, p_dir: dir, p_limit: PAGE, p_offset: page * PAGE,
    })
    if (error) { toast.error(error.message || 'Could not load events'); setRows([]) } else setRows(data || [])
    setLoading(false)
  }, [branchId, from, to, status, type, sort, dir, page])
  useEffect(() => { load() }, [load])
  useEffect(() => { setPage(0) }, [from, to, status, type, sort, dir])

  const toggle = (col) => { if (sort === col) setDir(dir === 'asc' ? 'desc' : 'asc'); else { setSort(col); setDir('asc') } }
  const Th = ({ col, children }) => (
    <th className="px-3 py-2">
      <button type="button" onClick={() => toggle(col)} className="uppercase tracking-wide hover:text-gray-700">
        {children}{sort === col ? (dir === 'asc' ? ' ↑' : ' ↓') : ''}
      </button>
    </th>
  )

  async function retry(id) {
    const { data, error } = await supabase.rpc('acct_retry_event', { p_event_id: id })
    if (error) return toast.error(error.message || 'Could not retry')
    if (data) toast.success('Event posted'); else toast.error('Still failing — see the message on the row')
    load()
  }

  const journals = `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/general/journals`

  return (
    <PageBody className="space-y-3 font-sans">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="From"><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <Field label="Status">
          <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option><option value="posted">Posted</option><option value="pending">Waiting</option><option value="failed">Failed</option>
          </select>
        </Field>
        <Field label="Document">
          <select className={inputCls} value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All</option>
            {Object.entries(TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
      </div>
      <Card>
        {loading ? <Empty>Loading…</Empty> : rows.length === 0 ? <Empty>No events match.</Empty> : (
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100 text-left text-[11px] text-gray-400">
                <Th col="event_date">Date</Th><Th col="source_type">Document</Th><Th col="document_no">Number</Th>
                <Th col="status">Status</Th><Th col="attempts">Tries</Th><th className="px-3 py-2 uppercase tracking-wide">Journal</th><th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.event_id} className="border-b border-gray-50 align-top">
                  <td className="px-3 py-2">{r.event_date}</td>
                  <td className="px-3 py-2">{typeLabel(r.source_type)}</td>
                  <td className="px-3 py-2">{r.document_no || '—'}</td>
                  <td className="px-3 py-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLE[r.status] || ''}`}>{r.status === 'pending' ? 'waiting' : r.status}</span>
                    {r.error && <p className="mt-1 max-w-sm text-[11px] text-gray-500">{r.error}</p>}
                  </td>
                  <td className="px-3 py-2">{r.attempts}</td>
                  <td className="px-3 py-2">{r.journal_id ? <Link className="text-core hover:underline" href={`${journals}/${r.journal_id}`}>{r.journal_no}</Link> : ''}</td>
                  <td className="px-3 py-2 text-right">{r.status !== 'posted' && <button className="text-core hover:underline" onClick={() => retry(r.event_id)}>Retry</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {total > PAGE && (
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <button className={btnGhostCls} disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
          <span>{page * PAGE + 1}–{Math.min((page + 1) * PAGE, total)} of {total}</span>
          <button className={btnGhostCls} disabled={(page + 1) * PAGE >= total} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </PageBody>
  )
}