'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table'
import { Plus, CirclePlus, CircleX, ChevronDown, ChevronUp, MoreHorizontal } from 'lucide-react'
import { toast } from 'sonner'

import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { VariantPicker } from '@/components/modules/procurement/purchase-order-line-items-table'
import { formatCurrency } from '@/components/modules/procurement/dummy-data'
import supabase from '@/config/supabaseClient'

const blankLine = () => ({ variantId: '', quantity: 1, targetCost: '', notes: '' })

// Unit of measure comes from the catalog entry; shown read-only.
const uomOf = (variant) =>
  variant?.unit || variant?.uom || variant?.unitOfMeasure || variant?.unit_name || variant?.measurementUnit || ''

// The currency symbol of the branch currency (falls back to the code).
function currencySymbol(code) {
  if (!code) return ''
  try {
    const part = new Intl.NumberFormat(undefined, { style: 'currency', currency: code })
      .formatToParts(0)
      .find((p) => p.type === 'currency')
    return part?.value || code
  } catch {
    return code
  }
}

// The RFQ line items table. Same layout as the quotation table: sticky product column,
// quantity control with the black stock box, and row actions on the right (details,
// remove, add a line directly below). `items` is the flat array the parent page owns;
// this component only ever calls `setItems` with a full new array.
//
// The black box is the stock on hand now (free stock: on hand minus reserved) in the
// RFQ's delivery warehouse, or across the branch when none is chosen. It is information
// only - an RFQ can ask for any quantity.
export default function RfqLineItemsTable({
  items,
  setItems,
  catalog,
  currency = '',
  branchId = '',
  warehouseId = '',
  warehouseLabel = 'this branch',
}) {
  const [detailsVariant, setDetailsVariant] = useState(null)
  const [stockByVariant, setStockByVariant] = useState({})
  const symbol = currencySymbol(currency)

  const duplicateProductKeys = useMemo(() => {
    const counts = new Map()
    items.forEach((item) => {
      if (!item.variantId) return
      const productKey = catalog.find((variant) => variant.id === item.variantId)?.productId || item.variantId
      counts.set(productKey, (counts.get(productKey) || 0) + 1)
    })
    return new Set([...counts].filter(([, count]) => count > 1).map(([id]) => id))
  }, [items, catalog])

  // Stock for the products on the table.
  const idsKey = [...new Set(items.map((item) => item.variantId).filter(Boolean))].sort().join(',')
  useEffect(() => {
    let cancelled = false
    async function loadStock() {
      const ids = idsKey ? idsKey.split(',') : []
      if (!branchId || ids.length === 0) {
        setStockByVariant({})
        return
      }
      let query = supabase
        .from('inventory_levels')
        .select('variant, quantity_on_hand, quantity_reserved')
        .eq('branch', branchId)
        .in('variant', ids)
      if (warehouseId) query = query.eq('warehouse', warehouseId)
      const { data, error } = await query
      if (cancelled) return
      if (error) {
        console.error('Failed to load stock for RFQ lines:', error)
        toast.error('Could not load stock levels.')
        return
      }
      const totals = {}
      for (const row of data || []) {
        totals[row.variant] = (totals[row.variant] || 0) + Number(row.quantity_on_hand || 0) - Number(row.quantity_reserved || 0)
      }
      setStockByVariant(totals)
    }
    loadStock()
    return () => {
      cancelled = true
    }
  }, [idsKey, branchId, warehouseId])

  const stockOf = (variant) => {
    if (!variant) return 0
    if (variant.is_tracked_inventory === false) return Infinity
    return Number(stockByVariant[variant.id] ?? 0)
  }

  const updateRow = (index, patch) => {
    setItems((current) => current.map((item, rowIndex) =>
      rowIndex === index ? { ...item, ...patch } : item
    ))
  }

  // Choosing a product starts the suggested price at the catalog cost (branch currency only);
  // it stays editable and can be cleared.
  const onVariantChange = (index, variantId) => {
    const variant = catalog.find((entry) => entry.id === variantId)
    const cost = Number(variant?.cost_price || 0)
    const sameCurrency = !variant?.cost_currency || variant.cost_currency === currency
    updateRow(index, {
      variantId,
      targetCost: cost > 0 && sameCurrency ? String(cost) : '',
    })
  }

  const insertRowAfter = (index) => {
    setItems((current) => {
      const next = [...current]
      next.splice(index + 1, 0, blankLine())
      return next
    })
  }

  const removeRow = (index) => {
    setItems((current) => (current.length > 1 ? current.filter((_, rowIndex) => rowIndex !== index) : [blankLine()]))
  }

  const lineTotal = (item) => Number(item.quantity || 0) * Number(item.targetCost || 0)

  const columns = useMemo(() => [
    {
      id: 'product',
      header: 'Product',
      cell: ({ row }) => (
        <div>
          <VariantPicker
            variantId={row.original.variantId}
            catalog={catalog}
            onSelect={(variantId) => onVariantChange(row.index, variantId)}
          />
          {duplicateProductKeys.has(
            catalog.find((variant) => variant.id === row.original.variantId)?.productId || row.original.variantId
          ) && (
            <p className="mt-1 text-[10px] text-red-600">This product has been added more than once.</p>
          )}
        </div>
      ),
    },
    {
      id: 'quantity',
      header: 'Qty',
      cell: ({ row }) => {
        const variant = catalog.find((entry) => entry.id === row.original.variantId)
        return (
          <QuantityControl
            quantity={row.original.quantity}
            stock={stockOf(variant)}
            hasProduct={Boolean(variant)}
            warehouseLabel={warehouseLabel}
            onChange={(quantity) => updateRow(row.index, { quantity })}
          />
        )
      },
    },
    {
      id: 'uom',
      header: 'UoM',
      cell: ({ row }) => {
        const uom = uomOf(catalog.find((variant) => variant.id === row.original.variantId))
        return <span className="text-xs text-gray-600">{uom || '—'}</span>
      },
    },
    {
      id: 'targetCost',
      header: 'Suggested price',
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          <span className="min-w-4 text-xs text-gray-500" title={currency}>{symbol}</span>
          <Input
            type="number"
            min="0"
            step="any"
            placeholder="Optional"
            value={row.original.targetCost ?? ''}
            onChange={(event) => updateRow(row.index, { targetCost: event.target.value })}
            className="h-auto w-28 rounded border border-gray-200 px-2 py-1.5 text-xs focus:border-core focus:outline-none"
            aria-label="Suggested unit price"
          />
        </div>
      ),
    },
    {
      id: 'amount',
      header: 'Estimated total',
      cell: ({ row }) => (
        <span className="text-xs font-semibold text-gray-700">
          {row.original.targetCost === '' || row.original.targetCost == null
            ? '—'
            : formatCurrency(lineTotal(row.original), currency)}
        </span>
      ),
    },
    {
      id: 'notes',
      header: 'Line notes',
      cell: ({ row }) => (
        <Input
          value={row.original.notes || ''}
          onChange={(event) => updateRow(row.index, { notes: event.target.value })}
          className="h-8 min-w-48 text-xs"
          aria-label="Line notes"
        />
      ),
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => (
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setDetailsVariant(catalog.find((variant) => variant.id === row.original.variantId) || null)}
            className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
            aria-label="View product details"
            title="View product details"
          >
            <MoreHorizontal className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => removeRow(row.index)}
            className="rounded p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500"
            aria-label="Remove row"
          >
            <CircleX className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => insertRowAfter(row.index)}
            className="rounded p-1.5 text-core hover:bg-core/10"
            aria-label="Add row below"
            title="Add product below this row"
          >
            <CirclePlus className="size-4" />
          </button>
        </div>
      ),
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [catalog, duplicateProductKeys, currency, symbol, stockByVariant, warehouseLabel, items])

  const table = useReactTable({
    data: items,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (_row, index) => String(index),
  })

  const detailsUom = uomOf(detailsVariant)

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-lg border border-gray-200">
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="min-w-285 w-full border-collapse text-left text-xs">
          <thead className="bg-gray-50 text-xs font-semibold uppercase text-gray-500">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th key={header.id} className={`sticky top-0 z-20 border-b border-gray-200 bg-gray-50 px-3 py-2.5 ${header.column.id === 'product' ? 'left-0 z-40 border-r shadow-sm' : ''}`}>
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-gray-100 bg-white">
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="align-middle">
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className={`px-3 py-2 ${cell.column.id === 'product' ? 'sticky left-0 z-10 border-r border-gray-200 bg-white shadow-sm' : ''}`}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        type="button"
        onClick={() => insertRowAfter(items.length - 1)}
        className="flex w-full shrink-0 items-center justify-end gap-1.5 border-t border-gray-100 bg-gray-50 px-3 py-2 text-xs font-semibold text-core hover:bg-gray-100"
      >
        <Plus className="size-3.5" /> Add item
      </button>
      {duplicateProductKeys.size > 0 && (
        <p className="border-t border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700">
          Each product can appear only once on an RFQ.
        </p>
      )}
      <Dialog open={Boolean(detailsVariant)} onOpenChange={(open) => { if (!open) setDetailsVariant(null) }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{detailsVariant?.productTitle || 'Product details'}</DialogTitle>
            <DialogDescription>
              {detailsVariant?.variantLabel || 'Default variant'}
              {detailsVariant?.sku ? ` · SKU ${detailsVariant.sku}` : ''}
            </DialogDescription>
          </DialogHeader>
          {detailsVariant ? (
            <div className="space-y-4 text-sm text-gray-700">
              <div className="grid grid-cols-2 gap-3">
                <div><span className="text-xs text-gray-500">Catalog cost</span><p className="font-semibold">{Number(detailsVariant.cost_price) > 0 ? formatCurrency(Number(detailsVariant.cost_price), detailsVariant.cost_currency || currency) : 'Not set'}</p></div>
                <div><span className="text-xs text-gray-500">SKU</span><p className="font-semibold">{detailsVariant.sku || 'Not set'}</p></div>
                <div><span className="text-xs text-gray-500">Unit of measure</span><p className="font-semibold">{detailsUom || 'Not set'}</p></div>
                <div><span className="text-xs text-gray-500">In stock</span><p className="font-semibold">{(() => { const free = stockOf(detailsVariant); return free === Infinity ? 'Not tracked' : `${free} in ${warehouseLabel}` })()}</p></div>
              </div>
              {(detailsVariant.description || detailsVariant.productDescription) && <p className="leading-6 text-gray-600">{detailsVariant.description || detailsVariant.productDescription}</p>}
            </div>
          ) : (
            <p className="text-sm text-gray-500">Select a product variant first to view its details.</p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

// The black box is the stock on hand now (free stock). On an RFQ it is only information:
// any quantity can be requested, even more than is in stock.
function QuantityControl({ quantity, stock, hasProduct, warehouseLabel, onChange }) {
  const [notice, setNotice] = useState('')
  const timer = useRef(null)
  const unlimited = stock === Infinity
  const current = Number(quantity) || 0

  useEffect(() => () => clearTimeout(timer.current), [])

  const request = (next) => {
    const value = Math.max(0, Number(next) || 0)
    if (!hasProduct) {
      if (value > 0) {
        setNotice('Choose a product first.')
        clearTimeout(timer.current)
        timer.current = setTimeout(() => setNotice(''), 2500)
      }
      return
    }
    onChange(value)
  }

  return (
    <Popover open={Boolean(notice)}>
      <PopoverTrigger asChild>
        <div className="flex h-8 w-32 items-stretch overflow-hidden rounded border border-gray-200 bg-white">
          <div
            className="flex min-w-8 shrink-0 items-center justify-center bg-black px-1 text-xs font-semibold text-white"
            title={`In stock in ${warehouseLabel} (not a limit on an RFQ)`}
            aria-label={`Stock on hand: ${hasProduct ? (unlimited ? 'not tracked' : stock) : 'none selected'}`}
          >
            {!hasProduct ? '—' : unlimited ? '∞' : stock}
          </div>
          <Input
            type="number"
            min="0"
            value={quantity}
            onChange={(event) => request(event.target.value)}
            className="h-full min-w-0 flex-1 rounded-none border-0 px-2 text-center text-xs text-gray-800 shadow-none focus-visible:ring-0"
            aria-label="Quantity"
          />
          <div className="flex w-7 shrink-0 flex-col border-l border-gray-200">
            <button
              type="button"
              onClick={() => request(current + 1)}
              className="flex min-h-0 flex-1 items-center justify-center text-gray-500 hover:bg-gray-100 hover:text-gray-900"
              aria-label="Increase quantity"
            >
              <ChevronUp className="size-3" />
            </button>
            <button
              type="button"
              onClick={() => request(Math.max(0, current - 1))}
              className="flex min-h-0 flex-1 items-center justify-center border-t border-gray-200 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
              aria-label="Decrease quantity"
            >
              <ChevronDown className="size-3" />
            </button>
          </div>
        </div>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        className="w-auto max-w-56 px-2 py-1 text-[11px] text-red-600"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        {notice}
      </PopoverContent>
    </Popover>
  )
}