'use client'

import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useState } from 'react'
import { useMoney } from '@/components/modules/sales/quotation-shared'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { MoreHorizontal } from 'lucide-react'
import { formatRate } from '@/components/modules/sales/sales-tax-shared'

// The line items table of SALES INVOICES (its own table). Rows are lines of the sales order: no product is
// picked and no price is typed here (both come from the order and are read-only). The invoice decides how many
// units to bill now and may give a discount on a line.
//
// row = { id, description, detail, sku, ordered, delivered, invoiced, left, unit, qty, discountType, discountValue, taxCode, taxRate }
// taxCode / taxRate come from the order line (the tax code is locked together with the price) and are read-only here.
// unit = the order line's net price per unit (what the database bills).
export function invoiceLineBase(row) {
  return Math.round(Number(row.unit || 0) * Number(row.qty || 0) * 100) / 100
}

export function invoiceLineNet(row) {
  const base = invoiceLineBase(row)
  const value = Math.max(0, Number(row.discountValue || 0))
  const discount = row.discountType === 'percentage' ? Math.round(base * Math.min(100, value)) / 100 : Math.min(base, value)
  return Math.max(0, Math.round((base - discount) * 100) / 100)
}

export default function SalesInvoiceLineItemsTable({ rows, setRows }) {
  const money = useMoney()
  const [details, setDetails] = useState(null)
  const update = (id, patch) => setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)))

  return (
    <div className="overflow-x-auto rounded-sm border border-border bg-card">
      <table className="w-full min-w-[1000px] text-xs">
        <thead className="bg-muted text-[10px] text-muted-foreground">
          <tr>
            <th className="px-3 py-2 text-left font-medium">Item</th>
            <th className="px-3 py-2 text-right font-medium">Ordered</th>
            <th className="px-3 py-2 text-right font-medium">Delivered</th>
            <th className="px-3 py-2 text-right font-medium">Invoiced</th>
            <th className="px-3 py-2 text-right font-medium">Left to invoice</th>
            <th className="px-3 py-2 text-right font-medium">Invoice now</th>
            <th className="px-3 py-2 text-right font-medium">Unit price</th>
            <th className="px-3 py-2 text-right font-medium">Discount</th>
            <th className="px-3 py-2 text-right font-medium">Tax</th>
            <th className="px-3 py-2 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((row) => (
            <tr key={row.id}>
              <td className="px-3 py-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-foreground">{row.description}</p>
                    {row.detail && <p className="text-[10px] text-muted-foreground">{row.detail}</p>}
                    {row.sku && <p className="text-[10px] text-muted-foreground">SKU {row.sku}</p>}
                  </div>
                  <button type="button" onClick={() => setDetails(row)} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="View item details" title="View item details"><MoreHorizontal className="size-4" /></button>
                </div>
              </td>
              <td className="px-3 py-2 text-right">{row.ordered}</td>
              <td className="px-3 py-2 text-right">{row.delivered}</td>
              <td className="px-3 py-2 text-right">{row.invoiced || '—'}</td>
              <td className="px-3 py-2 text-right">{row.left}</td>
              <td className="px-3 py-2 text-right">
                <Input
                  type="number"
                  min="0"
                  max={row.left}
                  disabled={row.left === 0}
                  value={row.qty}
                  onChange={(event) => update(row.id, { qty: event.target.value })}
                  className="ml-auto h-7 w-20 text-right text-xs"
                  aria-label="Quantity to invoice"
                />
              </td>
              <td className="px-3 py-2 text-right" title="Prices come from the sales order">{money(row.unit)}</td>
              <td className="px-3 py-2">
                <div className="ml-auto flex w-fit items-center gap-1">
                  <Select value={row.discountType || 'amount'} onValueChange={(value) => update(row.id, { discountType: value })}>
                    <SelectTrigger className="h-7 w-16 px-1 text-[10px]"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="amount">Amount</SelectItem><SelectItem value="percentage">%</SelectItem></SelectContent>
                  </Select>
                  <Input
                    type="number"
                    min="0"
                    value={row.discountValue ?? 0}
                    onChange={(event) => update(row.id, { discountValue: event.target.value })}
                    className="h-7 w-20 text-xs"
                    aria-label="Discount"
                  />
                </div>
              </td>
              <td className="px-3 py-2 text-right text-[11px]" title="The tax code comes from the sales order and cannot be changed here">
                {row.taxCode ? <span>{row.taxCode} <span className="text-muted-foreground">({formatRate(row.taxRate)})</span></span> : <span className="text-red-600">No tax code</span>}
              </td>
              <td className="px-3 py-2 text-right font-medium">{money(invoiceLineNet(row))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ItemDetails row={details} onClose={() => setDetails(null)} money={money} />
    </div>
  )
}

function ItemDetails({ row, onClose, money }) {
  return (
    <Dialog open={Boolean(row)} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{row?.description || 'Item details'}</DialogTitle>
          <DialogDescription>{row?.detail || 'Default variant'}{row?.sku ? ` · SKU ${row.sku}` : ''}</DialogDescription>
        </DialogHeader>
        {row && (
          <div className="grid grid-cols-2 gap-3 text-sm text-gray-700">
            <div><span className="text-xs text-gray-500">Ordered</span><p className="font-semibold">{row.ordered}</p></div>
            <div><span className="text-xs text-gray-500">Delivered</span><p className="font-semibold">{row.delivered ?? '—'}</p></div>
            <div><span className="text-xs text-gray-500">Unit price (from the order)</span><p className="font-semibold">{money(row.unit)}</p></div>
            <div><span className="text-xs text-gray-500">Tax code</span><p className="font-semibold">{row.taxCode ? `${row.taxCode} (${formatRate(row.taxRate)})` : 'None'}</p></div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
