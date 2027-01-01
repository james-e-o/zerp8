'use client'

import { useContext, useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'

import supabase from '@/config/supabaseClient'
import { toast } from 'sonner'
import { useMoney } from '@/components/modules/procurement/supplier-credit-shared'
import { BranchContext } from '@/app/dashboard/company/[companyId]/branches/[branchId]/branchContext'

const ORDER_STATUS_STYLES = {
  // 'open' and 'sent' are the same thing as far as the person using the
  // app is concerned (exporting the PDF counts as sending too), so both
  // are shown as "Open" (the database keeps both values; the Send button
  // on the detail page still moves open -> sent harmlessly).
  open: 'bg-indigo-100 text-indigo-800',
  sent: 'bg-indigo-100 text-indigo-800',
  partially_received: 'bg-amber-100 text-amber-800',
  fully_received: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-red-100 text-red-800',
  closed: 'bg-gray-200 text-gray-700',
}

export function OrderStatusBadge({ status }) {
  const normalizedStatus = String(status || 'unknown').toLowerCase()
  const label = (normalizedStatus === 'sent' ? 'open' : normalizedStatus)
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())

  return (
    <span className={`inline-flex items-center rounded-sm px-2 py-0.5 text-[10px] font-medium ${ORDER_STATUS_STYLES[normalizedStatus] || 'bg-gray-100 text-gray-700'}`}>
      {label}
    </span>
  )
}

export default function PurchaseOrdersListPage({
  title,
  description,
  status, // undefined/'all' means no filter
}) {
  const { u, companyId, branchId } = useParams()
  const { currentBranch } = useContext(BranchContext) || {}
  const money = useMoney()
  const router = useRouter()
  const base = `/dashboard/company/${companyId}/branches/${branchId}/modules/procurement/orders`
  const isDraftTab = status === 'draft'

  const [orders, setOrders] = useState([])
  const [drafts, setDrafts] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      setErrorMessage('')

      if (isDraftTab) {
        const { data, error } = await supabase
          .from('purchase_order_drafts')
          .select('id, title, updated_at, payload')
          .eq('branch', branchId)
          .order('updated_at', { ascending: false })

        if (error) {
          if (!cancelled) {
            setErrorMessage('Failed to load purchase order drafts.')
            toast.error('Failed to load purchase order drafts.')
            setLoading(false)
          }
          return
        }

        // Supplier names for the drafts that have one chosen.
        const supplierIds = [...new Set((data || []).map((draft) => draft.payload?.supplierId).filter(Boolean))]
        let supplierNames = {}
        if (supplierIds.length > 0) {
          const { data: supplierRows } = await supabase.from('suppliers').select('id, name').in('id', supplierIds)
          supplierNames = Object.fromEntries((supplierRows || []).map((row) => [row.id, row.name]))
        }

        if (!cancelled) {
          setDrafts((data || []).map((draft) => ({
            ...draft,
            supplierName: supplierNames[draft.payload?.supplierId] || '',
            sourceNumber: draft.payload?.sourceRfqNumber || draft.payload?.duplicatedFromNumber || '',
            total: (Array.isArray(draft.payload?.items) ? draft.payload.items : []).reduce(
              (sum, item) => sum + Number(item.qty || 0) * Number(item.unitCost || 0),
              0
            ),
          })))
          setLoading(false)
        }
        return
      }

      let query = supabase
        .from('purchase_orders')
        .select(
          'id, title, order_number, supplier:suppliers(name), status, expected_delivery_date, created_at, purchase_order_line_items(line_total)'
        )
        .eq('branch', branchId)
        .order('created_at', { ascending: false })

      if (status === 'open' || status === 'sent') {
        // The Open tab shows both values - open and sent mean the same thing.
        query = query.in('status', ['open', 'sent'])
      } else if (status && status !== 'all') {
        query = query.eq('status', status.replace(/-/g, '_'))
      }

      const { data, error } = await query
      if (cancelled) return

      if (error) {
        setErrorMessage('Failed to load purchase orders.')
        toast.error('Failed to load purchase orders.')
      } else {
        setOrders((data || []).map((order) => ({
          ...order,
          total: (order.purchase_order_line_items || []).reduce(
            (sum, line) => sum + Number(line.line_total || 0),
            0
          ),
        })))
      }
      setLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [branchId, status, isDraftTab])

  return (
    <div className="flex flex-col gap-4">
      {(title || description) && (
        <div>
          {title && (
            <h2 className="text-sm tracking-tight font-semibold text-gray-800">{title}</h2>
          )}
          {description && (
            <p className="text-xs text-gray-500">{description}</p>
          )}
        </div>
      )}

      {loading ? (
        <p className="text-xs text-gray-500">Loading purchase orders...</p>
      ) : errorMessage ? (
        <p role="alert" className="border border-red-200 bg-red-50 p-3 text-xs text-red-700">{errorMessage}</p>
      ) : isDraftTab ? drafts.length === 0 ? (
        <div className="flex min-h-40 items-center justify-center rounded-md border border-dashed border-border px-6 text-center text-sm text-muted-foreground">
          No draft purchase orders here yet.
        </div>
      ) : (
        <div className="h-fit overflow-auto rounded border border-border bg-card">
          <table className="w-full min-w-[900px] border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-muted text-[10px] font-semibold uppercase text-muted-foreground">
              <tr>
                <th className="border-b border-border px-3 py-2.5">Title</th>
                <th className="border-b border-border px-3 py-2.5">Supplier</th>
                <th className="border-b border-border px-3 py-2.5 text-right">Estimated total</th>
                <th className="border-b border-border px-3 py-2.5">From</th>
                <th className="border-b border-border px-3 py-2.5">Last saved</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {drafts.map((draft) => (
                <tr
                  key={draft.id}
                  role="link"
                  tabIndex={0}
                  onClick={() => router.push(`${base}/new?draft=${draft.id}`)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      router.push(`${base}/new?draft=${draft.id}`)
                    }
                  }}
                  className="cursor-pointer hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-core"
                >
                  <td className="px-3 py-2 font-medium text-foreground">
                    {draft.title || 'Untitled draft'}
                    <span className="ml-2 rounded-sm bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">Draft</span>
                  </td>
                  <td className="px-3 py-2 text-foreground">{draft.supplierName || '—'}</td>
                  <td className="px-3 py-2 text-right text-foreground">{draft.total > 0 ? money(draft.total) : '—'}</td>
                  <td className="px-3 py-2 text-muted-foreground">{draft.sourceNumber || '—'}</td>
                  <td className="px-3 py-2 text-muted-foreground">{draft.updated_at ? new Date(draft.updated_at).toLocaleString() : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : orders.length === 0 ? (
        <div className="flex min-h-40 items-center justify-center rounded-md border border-dashed border-border px-6 text-center text-sm text-muted-foreground">
          No purchase orders here yet.
        </div>
      ) : (
        <div className="h-fit overflow-auto rounded border border-border bg-card">
          <table className="w-full min-w-[900px] border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-muted text-[10px] font-semibold uppercase text-muted-foreground">
              <tr>
                <th className="border-b border-border px-3 py-2.5">Title</th>
                <th className="border-b border-border px-3 py-2.5">Order #</th>
                <th className="border-b border-border px-3 py-2.5">Supplier</th>
                <th className="border-b border-border px-3 py-2.5">Expected date</th>
                <th className="border-b border-border px-3 py-2.5 text-right">Total</th>
                <th className="border-b border-border px-3 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.map((order) => (
                <tr
                  key={order.id}
                  role="link"
                  tabIndex={0}
                  onClick={() => router.push(`${base}/${order.id}`)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      router.push(`${base}/${order.id}`)
                    }
                  }}
                  aria-label={`Open purchase order ${order.title || order.order_number}`}
                  className="cursor-pointer hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-core"
                >
                  <td className="px-3 py-2 font-medium text-foreground">
                    {order.title || order.order_number}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {order.order_number}
                  </td>
                  <td className="px-3 py-2 text-foreground">
                    {order.supplier?.name || '—'}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {order.expected_delivery_date || '—'}
                  </td>
                  <td className="px-3 py-2 text-right text-foreground">
                    {money(order.total || 0)}
                  </td>
                  <td className="px-3 py-2">
                    <OrderStatusBadge status={order.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}