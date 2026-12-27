'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import { Card, Empty, Field, PageBody, inputCls, money, monthStart, today } from './ui'
import { supabase } from '@/config/supabaseClient'

const num = (n) => Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 4 })
const th = 'px-3 py-2 text-left text-[11px] font-medium text-muted-foreground'
const thr = 'px-3 py-2 text-right text-[11px] font-medium text-muted-foreground'
const MOVEMENT = {
  purchase_receipt: 'Goods received', delivery: 'Delivered to customer', pos_sale: 'POS sale', return_restock: 'Customer return',
  adjustment: 'Stock adjustment', purchase_return: 'Returned to supplier', purchase_return_rejected: 'Rejected on return',
  quarantine_hold: 'Put in quarantine', quarantine_release: 'Released from quarantine', quarantine_writeoff: 'Quarantine write-off',
  transfer: 'Branch transfer',
}

function useRpc(name, args, deps) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const key = JSON.stringify(args)
  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase.rpc(name, args)
    if (error) { toast.error(error.message || 'Could not load this report'); setRows([]) } else setRows(data || [])
    setLoading(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, key])
  useEffect(() => { load() }, [load, ...(deps || [])])
  return { rows, loading }
}

function AsOf({ value, onChange }) {
  return (
    <div className="flex items-end gap-3">
      <Field label="As at"><input type="date" className={inputCls} value={value} onChange={(e) => onChange(e.target.value)} /></Field>
    </div>
  )
}

export function StockValuation() {
  const { companyId, branchId } = useParams()
  const [asOf, setAsOf] = useState(today())
  const { rows, loading } = useRpc('acct_stock_valuation', { p_branch: branchId, p_as_of: asOf })
  const total = rows.reduce((s, r) => s + Number(r.value), 0)
  const base = `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/inventory/valuation`
  return (
    <PageBody>
      <AsOf value={asOf} onChange={setAsOf} />
      <Card>
        {loading ? <Empty>Loading…</Empty> : rows.length === 0 ? <Empty>No stock on hand at this date.</Empty> : (
          <table className="w-full text-xs">
            <thead><tr className="border-b"><th className={th}>Item</th><th className={thr}>On hand</th><th className={thr}>Average cost</th><th className={thr}>Value</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.variant_id} className="border-b last:border-0">
                  <td className="px-3 py-2"><Link className="hover:underline" href={`${base}/${r.variant_id}`}>{r.item}</Link></td>
                  <td className="px-3 py-2 text-right tabular-nums">{num(r.quantity)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.avg_cost == null ? '-' : money(r.avg_cost)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(r.value)}</td>
                </tr>
              ))}
              <tr className="font-medium"><td className="px-3 py-2" colSpan={3}>Total stock value</td><td className="px-3 py-2 text-right tabular-nums">{money(total)}</td></tr>
            </tbody>
          </table>
        )}
      </Card>
      <p className="text-[11px] text-muted-foreground">Value comes from the stock movements at the cost recorded when each one happened. Select an item to see its stock card.</p>
    </PageBody>
  )
}

export function StockCard() {
  const { companyId, branchId, variantId } = useParams()
  const [from, setFrom] = useState(monthStart())
  const [to, setTo] = useState(today())
  const { rows, loading } = useRpc('acct_stock_card', { p_branch: branchId, p_variant: variantId, p_from: from, p_to: to })
  return (
    <PageBody>
      <div className="flex flex-wrap items-end gap-3">
        <Link className="text-xs text-muted-foreground hover:underline" href={`/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/inventory/valuation`}>← Stock valuation</Link>
        <Field label="From"><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
      </div>
      <Card>
        {loading ? <Empty>Loading…</Empty> : (
          <table className="w-full text-xs">
            <thead><tr className="border-b"><th className={th}>Date</th><th className={th}>Movement</th><th className={thr}>Quantity</th><th className={thr}>Value</th><th className={thr}>Quantity on hand</th><th className={thr}>Stock value</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.movement_id || `open-${i}`} className="border-b last:border-0">
                  <td className="px-3 py-2">{r.moved_on || ''}</td>
                  <td className="px-3 py-2">{MOVEMENT[r.movement_type] || r.movement_type}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.quantity == null ? '' : num(r.quantity)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.value == null ? '' : money(r.value)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{num(r.balance_quantity)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(r.balance_value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </PageBody>
  )
}

export function InventoryReconciliation() {
  const { branchId } = useParams()
  const [asOf, setAsOf] = useState(today())
  const { rows, loading } = useRpc('acct_inventory_reconciliation', { p_branch: branchId, p_as_of: asOf })
  const diff = rows.find((r) => r.line_key === 'diff')
  const bad = diff && Math.abs(Number(diff.amount)) >= 0.005
  return (
    <PageBody>
      <AsOf value={asOf} onChange={setAsOf} />
      <Card>
        {loading ? <Empty>Loading…</Empty> : (
          <table className="w-full text-xs">
            <tbody>
              {rows.map((r) => (
                <tr key={r.line_key} className={`border-b last:border-0 ${['ledger', 'expected', 'gl', 'diff'].includes(r.line_key) ? 'font-medium' : ''}`}>
                  <td className="px-3 py-2">{r.label}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.kind === 'count' ? Number(r.amount) : money(r.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {diff && (
        <p className={`text-[11px] ${bad ? 'text-amber-600' : 'text-emerald-600'}`}>
          {bad
            ? 'The stock ledger and the Inventory account do not agree. Check the unposted events and the movements that post nothing above; anything left is posted outside the stock flow.'
            : 'The stock ledger agrees with the Inventory account once the items above are taken into account.'}
        </p>
      )}
    </PageBody>
  )
}

export function GrniReport() {
  const { branchId } = useParams()
  const [asOf, setAsOf] = useState(today())
  const { rows, loading } = useRpc('acct_grni_report', { p_branch: branchId, p_as_of: asOf })
  const total = rows.reduce((s, r) => s + Number(r.outstanding_value), 0)
  return (
    <PageBody>
      <AsOf value={asOf} onChange={setAsOf} />
      <Card>
        {loading ? <Empty>Loading…</Empty> : rows.length === 0 ? <Empty>Every item received has been invoiced.</Empty> : (
          <table className="w-full text-xs">
            <thead><tr className="border-b"><th className={th}>Purchase order</th><th className={th}>Item</th><th className={thr}>Received</th><th className={thr}>Invoiced</th><th className={thr}>Not invoiced</th><th className={thr}>Cost</th><th className={thr}>Value</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.po_line_id} className="border-b last:border-0">
                  <td className="px-3 py-2">{r.order_no}</td>
                  <td className="px-3 py-2">{r.item}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{num(r.received_qty)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{num(r.billed_qty)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{num(r.outstanding_qty)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(r.avg_cost)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(r.outstanding_value)}</td>
                </tr>
              ))}
              <tr className="font-medium"><td className="px-3 py-2" colSpan={6}>Total goods received not invoiced</td><td className="px-3 py-2 text-right tabular-nums">{money(total)}</td></tr>
            </tbody>
          </table>
        )}
      </Card>
      <p className="text-[11px] text-muted-foreground">This is the detail behind the Goods received not invoiced account (2010). Items received free or as opening stock are not here because they never go through that account.</p>
    </PageBody>
  )
}
