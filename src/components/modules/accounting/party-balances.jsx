'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import { supabase } from '@/config/supabaseClient'
import { Card, Empty, Field, PageBody, inputCls, money, today } from './ui'

const META = {
  customer: { table: 'customers', noun: 'Customer', plural: 'customers', owed: 'owed to you', control: '1200', area: 'receivables', folder: 'customers' },
  supplier: { table: 'suppliers', noun: 'Supplier', plural: 'suppliers', owed: 'you owe', control: '2000', area: 'payables', folder: 'suppliers' },
}

// One data loader for the list, the aged report and the overview.
function useBalances(partyType, asOf) {
  const { branchId } = useParams()
  const m = META[partyType]
  const [rows, setRows] = useState([])
  const [names, setNames] = useState({})
  const [recon, setRecon] = useState(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const [{ data, error }, { data: rc, error: re }] = await Promise.all([
      supabase.rpc('acct_party_aging', { p_branch: branchId, p_party_type: partyType, p_as_of: asOf }),
      supabase.rpc('acct_control_reconciliation', { p_branch: branchId, p_as_of: asOf }),
    ])
    if (error) { toast.error(error.message || 'Could not load balances'); setRows([]) } else setRows(data || [])
    if (re) toast.error(re.message || 'Could not check the control account')
    else setRecon((rc || []).find((r) => r.code === m.control) || null)
    const ids = (data || []).map((r) => r.party_id)
    if (ids.length) {
      const { data: parties, error: pe } = await supabase.from(m.table).select('id, name').in('id', ids)
      if (pe) toast.error(pe.message || 'Could not load names')
      else setNames(Object.fromEntries((parties || []).map((p) => [p.id, p.name])))
    }
    setLoading(false)
  }, [branchId, partyType, asOf, m.table, m.control])

  useEffect(() => { load() }, [load])
  return { rows, names, recon, loading }
}

function ReconNote({ recon, partyType }) {
  if (!recon) return null
  const diff = Math.abs(Number(recon.difference))
  return (
    <p className={`text-[11px] ${diff < 0.005 ? 'text-emerald-600' : 'text-amber-600'}`}>
      {diff < 0.005
        ? `The ${META[partyType].plural} below add up to the ledger control account (${money(recon.gl_balance)}).`
        : `${money(diff)} in the control account is posted without a ${partyType}, so it is not in the list.`}
    </p>
  )
}

const over30 = (r) => Number(r.d31_60) + Number(r.d61_90) + Number(r.over_90)

// view: 'list' (customers / suppliers) | 'aged' (age buckets)
export function PartyBalances({ partyType, view }) {
  const { companyId, branchId } = useParams()
  const m = META[partyType]
  const [asOf, setAsOf] = useState(today())
  const { rows, names, recon, loading } = useBalances(partyType, asOf)
  const sum = (f) => rows.reduce((s, r) => s + f(r), 0)
  const statement = (id) => `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/${m.area}/${m.folder}/${id}`

  return (
    <PageBody className="space-y-3 font-sans">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="As at"><input type="date" className={inputCls} value={asOf} onChange={(e) => setAsOf(e.target.value)} /></Field>
        <div className="pb-1.5"><ReconNote recon={recon} partyType={partyType} /></div>
      </div>
      <Card>
        {loading ? <Empty>Loading…</Empty> : rows.length === 0 ? <Empty>No outstanding balances.</Empty> : (
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400">
                <th className="px-3 py-2">{m.noun}</th>
                {view === 'aged' ? (
                  <>
                    <th className="px-3 py-2 text-right">0–30 days</th><th className="px-3 py-2 text-right">31–60</th>
                    <th className="px-3 py-2 text-right">61–90</th><th className="px-3 py-2 text-right">Over 90</th>
                  </>
                ) : <th className="px-3 py-2 text-right">Over 30 days</th>}
                <th className="px-3 py-2 text-right">Unapplied</th><th className="px-3 py-2 text-right">Balance</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.party_id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="px-3 py-2">
                    <Link className="text-core hover:underline" href={statement(r.party_id)}>{names[r.party_id] || 'Unknown'}</Link>
                  </td>
                  {view === 'aged' ? (
                    <>
                      <td className="px-3 py-2 text-right">{money(r.current_0_30)}</td>
                      <td className="px-3 py-2 text-right">{money(r.d31_60)}</td>
                      <td className="px-3 py-2 text-right">{money(r.d61_90)}</td>
                      <td className="px-3 py-2 text-right">{money(r.over_90)}</td>
                    </>
                  ) : <td className="px-3 py-2 text-right">{money(over30(r))}</td>}
                  <td className="px-3 py-2 text-right text-gray-500">{Number(r.unapplied) ? money(r.unapplied) : ''}</td>
                  <td className="px-3 py-2 text-right font-medium">{money(r.balance)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <td className="px-3 py-2">Total</td>
                {view === 'aged' ? (
                  <>
                    <td className="px-3 py-2 text-right">{money(sum((r) => Number(r.current_0_30)))}</td>
                    <td className="px-3 py-2 text-right">{money(sum((r) => Number(r.d31_60)))}</td>
                    <td className="px-3 py-2 text-right">{money(sum((r) => Number(r.d61_90)))}</td>
                    <td className="px-3 py-2 text-right">{money(sum((r) => Number(r.over_90)))}</td>
                  </>
                ) : <td className="px-3 py-2 text-right">{money(sum(over30))}</td>}
                <td className="px-3 py-2 text-right">{money(sum((r) => Number(r.unapplied)))}</td>
                <td className="px-3 py-2 text-right">{money(sum((r) => Number(r.balance)))}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </Card>
    </PageBody>
  )
}

export function PartyOverview({ partyType }) {
  const { companyId, branchId } = useParams()
  const m = META[partyType]
  const [asOf] = useState(today())
  const { rows, names, recon, loading } = useBalances(partyType, asOf)
  const total = rows.reduce((s, r) => s + Number(r.balance), 0)
  const late = rows.reduce((s, r) => s + over30(r), 0)
  const veryLate = rows.reduce((s, r) => s + Number(r.over_90), 0)
  const top = [...rows].sort((a, b) => over30(b) - over30(a)).filter((r) => over30(r) > 0).slice(0, 5)
  const base = `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/${m.area}`

  const Tile = ({ label, value }) => (
    <Card className="p-4"><p className="text-[11px] text-gray-400">{label}</p><p className="mt-1 text-lg font-semibold text-slate-900">{value}</p></Card>
  )

  return (
    <PageBody className="space-y-3 font-sans">
      {loading ? <Empty>Loading…</Empty> : (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            <Tile label={`Total ${m.owed}`} value={money(total)} />
            <Tile label="Over 30 days" value={money(late)} />
            <Tile label="Over 90 days" value={money(veryLate)} />
            <Tile label={`${m.noun}s with a balance`} value={rows.length} />
          </div>
          <ReconNote recon={recon} partyType={partyType} />
          <Card>
            <div className="flex items-center justify-between border-b border-gray-100 px-3 py-2">
              <h3 className="text-xs font-semibold text-slate-900">Longest outstanding</h3>
              <Link className="text-[11px] text-core hover:underline" href={`${base}/${m.folder}`}>All {m.plural}</Link>
            </div>
            {top.length === 0 ? <Empty>Nothing is over 30 days.</Empty> : (
              <ul>
                {top.map((r) => (
                  <li key={r.party_id} className="flex justify-between border-b border-gray-50 px-3 py-2 text-xs">
                    <Link className="text-core hover:underline" href={`${base}/${m.folder}/${r.party_id}`}>{names[r.party_id] || 'Unknown'}</Link>
                    <span>{money(over30(r))} over 30 days</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </PageBody>
  )
}

// Statement for one customer or supplier: every ledger line with a running balance.
export function PartyStatement({ partyType }) {
  const { branchId, id } = useParams()
  const m = META[partyType]
  const [from, setFrom] = useState(today().slice(0, 5) + '01-01')
  const [to, setTo] = useState(today())
  const [rows, setRows] = useState([])
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(true)
  const { companyId } = useParams()

  useEffect(() => {
    ;(async () => {
      const { data, error } = await supabase.from(m.table).select('name').eq('id', id).maybeSingle()
      if (error) toast.error(error.message || 'Could not load the name')
      else setName(data?.name || '')
    })()
  }, [id, m.table])

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase.rpc('acct_party_statement', { p_branch: branchId, p_party_type: partyType, p_party_id: id, p_from: from, p_to: to })
    if (error) { toast.error(error.message || 'Could not load the statement'); setRows([]) } else setRows(data || [])
    setLoading(false)
  }, [branchId, partyType, id, from, to])
  useEffect(() => { load() }, [load])

  const journals = `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/general/journals`
  const closing = useMemo(() => (rows.length ? Number(rows[rows.length - 1].balance) : 0), [rows])

  return (
    <PageBody className="space-y-3 font-sans">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-4"><p className="text-sm font-semibold text-slate-900">{name || m.noun}</p><p className="text-[11px] text-gray-400">Statement</p></div>
        <Field label="From"><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
      </div>
      <Card>
        {loading ? <Empty>Loading…</Empty> : rows.length === 0 ? <Empty>No activity in this period.</Empty> : (
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100 text-left text-[11px] uppercase tracking-wide text-gray-400">
                <th className="px-3 py-2">Date</th><th className="px-3 py-2">Journal</th><th className="px-3 py-2">Details</th>
                <th className="px-3 py-2 text-right">{partyType === 'customer' ? 'Charged' : 'Billed'}</th>
                <th className="px-3 py-2 text-right">{partyType === 'customer' ? 'Received' : 'Paid'}</th>
                <th className="px-3 py-2 text-right">Balance</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-b border-gray-50">
                  <td className="px-3 py-2">{r.entry_date}</td>
                  <td className="px-3 py-2">{r.journal_id ? <Link className="text-core hover:underline" href={`${journals}/${r.journal_id}`}>{r.journal_no}</Link> : ''}</td>
                  <td className="px-3 py-2 text-gray-600">{r.description}</td>
                  <td className="px-3 py-2 text-right">{Number(r.charge) ? money(r.charge) : ''}</td>
                  <td className="px-3 py-2 text-right">{Number(r.settlement) ? money(r.settlement) : ''}</td>
                  <td className="px-3 py-2 text-right font-medium">{money(r.balance)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr className="font-semibold"><td className="px-3 py-2" colSpan={5}>Closing balance</td><td className="px-3 py-2 text-right">{money(closing)}</td></tr></tfoot>
          </table>
        )}
      </Card>
    </PageBody>
  )
}
