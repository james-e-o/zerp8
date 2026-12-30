'use client'

import { useContext, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, Pencil, Printer, FileDown, Send } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useBranchCurrencySymbol } from '@/components/modules/sales/branch-currency'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet'
import { BranchContext } from '@/app/dashboard/company/[companyId]/branches/[branchId]/branchContext'
import supabase from '@/config/supabaseClient'
import { useMoney } from '@/components/modules/procurement/supplier-credit-shared'
import { OrderStatusBadge } from '@/components/modules/procurement/purchase-orders-list-page'
import {
  LineChangeMarker,
  changeText,
  formatWhen,
  usePersonNames,
  usePurchaseOrderChanges,
} from '@/components/modules/procurement/po-change-history'
import { uomLabel } from '@/lib/uom'
import {
  autoTable,
  drawFooters,
  drawHeader,
  drawInfoBlocks,
  drawLabelledText,
  drawSignatureLines,
  formatDate,
  formatMoney,
  loadDocumentContext,
  newDocument,
  tableStyles,
} from '@/lib/document-pdf'

// Cancelling/editing is offered from 'open' - the order has been
// created internally but nothing downstream (receiving) has started
// yet. 'sent' (the order actually transmitted/exported to the
// supplier, set from this page's own Send/Export flow) is kept
// editable too for now, since nothing about receiving has started
// either - revisit if sent orders should lock tighter than open ones
// once that flow exists. Partially/fully received orders stay locked
// - those need a real receiving workflow to define what "cancel" or
// "edit" even means, which doesn't exist yet. Gated on the same
// 'create' permission as raising the order in the first place (no
// separate 'cancel' permission key - reusing create was the explicit
// decision made for this app).
const ADJUSTMENT_LABELS = { excess: 'Excess', wrong_item: 'Wrong item' }

const CANCEL_ELIGIBLE_STATUSES = ['open', 'sent', 'partially_received']
const EDITABLE_STATUSES = ['open', 'sent', 'partially_received']
// Cancelled, closed and fully received orders cannot be edited. They can be duplicated into a new draft.
const DUPLICATE_STATUSES = ['cancelled', 'closed', 'fully_received']

export default function PurchaseOrderDetailPage() {
  const { u, companyId, branchId, orderId } = useParams()
  const router = useRouter()
  const { currentBranch } = useContext(BranchContext) || {}
  const money = useMoney()
  const currencyCode = currentBranch?.base_currency || ''
  const currencySymbol = useBranchCurrencySymbol(currencyCode)
  const base = `/dashboard/company/${companyId}/branches/${branchId}/modules/procurement/orders`

  const [order, setOrder] = useState(null)
  const [items, setItems] = useState([])
  const [sourceRfq, setSourceRfq] = useState(null)
  const [quarantineTotal, setQuarantineTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [isDuplicating, setIsDuplicating] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const [canCancel, setCanCancel] = useState(false)
  const [showCancelConfirm, setShowCancelConfirm] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const [cancelError, setCancelError] = useState('')
  const [cancelReason, setCancelReason] = useState('')
  const [cancelCheck, setCancelCheck] = useState(null) // result of purchase_order_cancellation_check
  const [isChecking, setIsChecking] = useState(false)

  // Print/Export sheet - just two actions, no state to persist beyond
  // which one is picked.
  const [printSheetOpen, setPrintSheetOpen] = useState(false)

  // Send sheet - UI only for now (confirmed with the user): there's no
  // email-sending backend yet, so "sending" means opening the user's
  // own email client via a mailto: link with the supplier's address
  // pre-filled. Actual attachment of the exported PDF has to be done
  // by hand in their mail client - mailto: can't attach files. Marking
  // the order's status as 'sent' only happens on the first send, from
  // 'open' - resending later (status already 'sent' or beyond) just
  // reopens the mail client without touching status again.
  const [sendSheetOpen, setSendSheetOpen] = useState(false)
  const [sendEmail, setSendEmail] = useState('')
  const [sendAltEmail, setSendAltEmail] = useState('')
  const [isMarkingSent, setIsMarkingSent] = useState(false)
  const [sendError, setSendError] = useState('')

  useEffect(() => {
    let cancelled = false

    async function loadOrder() {
      setIsLoading(true)
      setErrorMessage('')

      try {
        const { data: orderRow, error: orderError } = await supabase
          .from('purchase_orders')
          .select(
            'id, title, order_number, status, notes, expected_delivery_date, created_at, created_by, updated_at, updated_by, currency, delivery_warehouse, branch, supplier:suppliers(name, email), source_rfq'
          )
          .eq('id', orderId)
          .eq('branch', branchId)
          .maybeSingle()

        if (orderError) throw orderError
        if (!orderRow) throw new Error('Purchase order not found.')

        const { data: lineRows, error: lineError } = await supabase
          .from('purchase_order_line_items')
          .select('id, variant, quantity_ordered, quantity_received, quantity_returned, unit_cost_snapshot, line_total, adjustment_kind')
          .eq('purchase_order', orderId)

        if (lineError) throw lineError

        // Goods that arrived for these lines but are still in quarantine
        // (awaiting review or marked damaged). They do not count as
        // received until someone accepts them.
        const quarantineByLine = new Map()
        const lineIds = (lineRows || []).map((row) => row.id)
        if (lineIds.length > 0) {
          const { data: holdRows } = await supabase
            .from('quarantine_holds')
            .select('purchase_order_line_item, quantity')
            .in('purchase_order_line_item', lineIds)
            .in('status', ['awaiting_review', 'damaged'])
          ;(holdRows || []).forEach((hold) => {
            quarantineByLine.set(
              hold.purchase_order_line_item,
              (quarantineByLine.get(hold.purchase_order_line_item) || 0) + Number(hold.quantity || 0)
            )
          })
        }

        const variantIds = [...new Set((lineRows || []).map((row) => row.variant).filter(Boolean))]
        let variants = []
        let products = []

        if (variantIds.length > 0) {
          const { data: variantRows, error: variantError } = await supabase
            .from('product_variants')
            .select('id, product, variant_label, sku, unit_symbol, base_quantity')
            .in('id', variantIds)

          if (variantError) throw variantError
          variants = variantRows || []

          const productIds = [...new Set(variants.map((variant) => variant.product).filter(Boolean))]
          if (productIds.length > 0) {
            const { data: productRows, error: productError } = await supabase
              .from('products')
              .select('id, title')
              .in('id', productIds)

            if (productError) throw productError
            products = productRows || []
          }
        }

        let sourceRfqRow = null
        if (orderRow.source_rfq) {
          const { data, error: rfqError } = await supabase
            .from('rfqs')
            .select('id, rfq_number')
            .eq('id', orderRow.source_rfq)
            .maybeSingle()
          if (rfqError) throw rfqError
          sourceRfqRow = data || null
        }

        if (cancelled) return

        const variantsById = new Map(variants.map((variant) => [variant.id, variant]))
        const productsById = new Map(products.map((product) => [product.id, product]))

        setOrder(orderRow)
        setItems((lineRows || []).map((row) => {
          const variant = variantsById.get(row.variant)
          const product = variant ? productsById.get(variant.product) : null
          return {
            ...row,
            productTitle: product?.title || 'Product unavailable',
            variantLabel: variant?.variant_label || 'Default variant',
            sku: variant?.sku || '',
            unitLabel: uomLabel(variant),
            inQuarantine: quarantineByLine.get(row.id) || 0,
          }
        }))
        setQuarantineTotal([...quarantineByLine.values()].reduce((sum, qty) => sum + qty, 0))
        setSourceRfq(sourceRfqRow)
      } catch (loadError) {
        console.error('Failed to load purchase order:', loadError)
        if (!cancelled) {
          const message = loadError.message || 'Could not load this purchase order.'
          setErrorMessage(message)
          toast.error(message)
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    if (orderId && branchId) loadOrder()

    return () => {
      cancelled = true
    }
  }, [orderId, branchId])

  // Cancelling reuses the same permission as raising an order in the
  // first place - a UI-level check only; cancel_purchase_order() itself
  // is the real enforcement, so a stale/bypassed client check still
  // can't cancel an order this person isn't authorized to touch.
  useEffect(() => {
    let cancelled = false

    async function checkPermissions() {
      if (!branchId) return
      const { data, error } = await supabase.rpc('can_access_purchase_order_resource', {
        p_branch: branchId,
        p_verb: 'create',
      })
      if (!cancelled) setCanCancel(!error && data === true)
    }

    checkPermissions()
    return () => {
      cancelled = true
    }
  }, [branchId])

  // Pre-fill the Send sheet's email from the supplier's record, but
  // only once and only if the person hasn't already typed something
  // of their own in there.
  useEffect(() => {
    if (order?.supplier?.email) {
      setSendEmail((current) => current || order.supplier.email)
    }
  }, [order])

  const canTransitionToSent = order?.status === 'open'

  // What was ordered stays in Order items; accepted excess / wrong items are
  // their own lines, shown separately under Adjustments.
  const orderItems = items.filter((item) => !item.adjustment_kind)
  const adjustments = items.filter((item) => item.adjustment_kind)
  const total = orderItems.reduce((sum, item) => sum + Number(item.line_total || 0), 0)
  const { changes, byLine, names: changeNames } = usePurchaseOrderChanges(order?.id, companyId)
  const summaryNames = usePersonNames(companyId, [order?.created_by, order?.updated_by])
  const removedLines = changes.filter((change) => change.kind === 'line_removed')
  const adjustmentsTotal = adjustments.reduce((sum, item) => sum + Number(item.line_total || 0), 0)

  const buildMailtoHref = () => {
    const recipients = [sendEmail, sendAltEmail].filter(Boolean).join(',')
    const subject = encodeURIComponent(`Purchase order ${order.order_number}`)
    const body = encodeURIComponent(
      `Hi,\n\nPlease find attached Purchase Order ${order.order_number}` +
        `${order.title && order.title !== order.order_number ? ` (${order.title})` : ''}.\n\n` +
        `Note: export the PDF from the Print sheet first and attach it here - it isn't attached automatically.\n\nThanks.`
    )
    return `mailto:${recipients}?subject=${subject}&body=${body}`
  }

  const handleConfirmSent = async () => {
    if (!order || !canTransitionToSent) return
    setSendError('')
    setIsMarkingSent(true)

    try {
      const { error } = await supabase
        .from('purchase_orders')
        .update({ status: 'sent' })
        .eq('id', order.id)
        .eq('branch', branchId)

      if (error) throw error
      setOrder((current) => (current ? { ...current, status: 'sent' } : current))
      toast.success('Order marked as sent')
    } catch (err) {
      console.error('Failed to mark purchase order as sent:', err)
      setSendError(err.message || 'Could not mark this order as sent.')
      toast.error(err.message || 'Could not mark this order as sent.')
    } finally {
      setIsMarkingSent(false)
    }
  }

  const handlePrint = () => {
    window.print()
  }

  // Builds a standalone PDF from the order's own data (not a snapshot of the page's HTML), in the shared
  // document layout: company + branch header, info blocks, lines table, branch footer note on every page.
  const handleExportPdf = async () => {
    if (!order) return
    try {
      // Who raised the order and where it is delivered - looked up here so the page's own query is unchanged.
      let createdBy = null
      let warehouseName = ''
      try {
        const { data: extra } = await supabase
          .from('purchase_orders')
          .select('created_by, delivery_warehouse')
          .eq('id', order.id)
          .maybeSingle()
        createdBy = extra?.created_by || null
        if (extra?.delivery_warehouse) {
          const { data: warehouse } = await supabase.from('warehouses').select('name').eq('id', extra.delivery_warehouse).maybeSingle()
          warehouseName = warehouse?.name || ''
        }
      } catch (lookupError) {
        console.error('PO PDF: could not load creator / delivery warehouse:', lookupError)
      }

      const context = await loadDocumentContext({ companyId, branchId, createdBy })
      const doc = newDocument()
      const statusLabel = (order.status === 'sent' ? 'open' : String(order.status || '')).replace(/_/g, ' ')
      let y = drawHeader(doc, context, {
        title: 'Purchase Order',
        number: order.order_number || '',
        status: statusLabel.charAt(0).toUpperCase() + statusLabel.slice(1),
      })

      y = drawInfoBlocks(doc, y, [
        { label: 'Supplier', lines: [order.supplier?.name || '—', order.supplier?.email] },
        { label: 'Deliver to', lines: [warehouseName || '—'] },
        {
          label: 'Details',
          plain: true,
          lines: [
            `Issued: ${formatDate(order.created_at)}`,
            `Expected delivery: ${formatDate(order.expected_delivery_date)}`,
            `Currency: ${currencySymbol || currencyCode || '—'}`,
            sourceRfq?.rfq_number ? `From RFQ: ${sourceRfq.rfq_number}` : null,
            context.preparedBy ? `Prepared by: ${context.preparedBy}` : null,
          ],
        },
      ])
      y = drawLabelledText(doc, y + 1, 'Reference', order.title && order.title !== order.order_number ? order.title : '')

      const productName = (item) =>
        (item.variantLabel !== 'Default variant' ? `${item.productTitle} · ${item.variantLabel}` : item.productTitle).toUpperCase()
      const alignRight = (indexes) => (data) => {
        if (['head', 'foot'].includes(data.section) && indexes.includes(data.column.index)) data.cell.styles.halign = 'right'
      }

      autoTable(doc, tableStyles({
        startY: y + 1,
        head: [['#', 'Product / variant', 'SKU', 'Qty', 'Unit cost', 'Line total']],
        body: orderItems.map((item, index) => [
          String(index + 1),
          productName(item),
          item.sku || '—',
          `${Number(item.quantity_ordered || 0).toLocaleString()} ${item.unitLabel || ''}`.trim(),
          formatMoney(item.unit_cost_snapshot, currencyCode, currencySymbol),
          formatMoney(item.line_total, currencyCode, currencySymbol),
        ]),
        foot: [['', '', '', '', adjustments.length > 0 ? 'Ordered total' : 'Total (before tax)', formatMoney(total, currencyCode, currencySymbol)]],
        columnStyles: { 0: { cellWidth: 9 }, 2: { cellWidth: 26 }, 3: { halign: 'right', cellWidth: 24 }, 4: { halign: 'right', cellWidth: 28 }, 5: { halign: 'right', cellWidth: 30 } },
        didParseCell: (data) => {
          alignRight([3, 4, 5])(data)
          if (data.section === 'body') data.cell.styles.valign = 'top'
          if (data.section === 'body' && data.column.index === 1) data.cell.styles.fontSize = 7.5
        },
      }))

      let finalY = (doc.lastAutoTable?.finalY || y) + 6
      if (adjustments.length > 0) {
        finalY = drawLabelledText(doc, finalY, 'Adjustments (excess / wrong items accepted)', '')
        autoTable(doc, tableStyles({
          startY: finalY,
          head: [['#', 'Product / variant', 'SKU', 'Qty', 'Unit cost (est.)', 'Line total']],
          body: adjustments.map((item, index) => [
            String(index + 1),
            `${productName(item)} (${ADJUSTMENT_LABELS[item.adjustment_kind] || 'Adjustment'})`,
            item.sku || '—',
            Number(item.quantity_ordered || 0).toLocaleString(),
            formatMoney(item.unit_cost_snapshot, currencyCode, currencySymbol),
            formatMoney(item.line_total, currencyCode, currencySymbol),
          ]),
          foot: [
            ['', '', '', '', 'Adjustments total', formatMoney(adjustmentsTotal, currencyCode, currencySymbol)],
            ['', '', '', '', 'Order total', formatMoney(total + adjustmentsTotal, currencyCode, currencySymbol)],
          ],
          columnStyles: { 0: { cellWidth: 9 }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } },
          didParseCell: alignRight([3, 4, 5]),
        }))
        finalY = (doc.lastAutoTable?.finalY || finalY) + 6
      }

      finalY = drawLabelledText(doc, finalY, 'Notes', order.notes)
      drawSignatureLines(doc, finalY, ['Supplier acknowledgement / date', 'Authorised by'])
      drawFooters(doc, context, order.order_number)

      doc.save(`${order.order_number || 'purchase-order'}.pdf`)
      setPrintSheetOpen(false)
    } catch (error) {
      console.error('Failed to generate purchase order PDF:', error)
      toast.error(error.message || 'Could not generate the purchase order PDF.')
    }
  }

  // Cancelled, closed and fully received orders are not edited. Duplicating makes a new draft
  // with the same lines, which is reviewed and created like any other order.
  const duplicateOrder = async () => {
    if (!order || isDuplicating) return
    setIsDuplicating(true)
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser()
      if (authError) throw authError
      if (!auth?.user) throw new Error('Could not identify the signed-in user.')
      let creatorId = auth.user.id
      const { data: company, error: companyError } = await supabase.from('companies').select('owner').eq('id', companyId).single()
      if (companyError) throw companyError
      if (company.owner !== auth.user.id) {
        const { data: staff, error: staffError } = await supabase
          .from('staff').select('id').eq('user', auth.user.id).eq('company', companyId).maybeSingle()
        if (staffError) throw staffError
        if (!staff?.id) throw new Error('Could not find your staff record.')
        creatorId = staff.id
      }

      const stamp = new Date()
      const orderNumber = `PO-${String(stamp.getFullYear()).slice(2)}${String(stamp.getMonth() + 1).padStart(2, '0')}${String(stamp.getDate()).padStart(2, '0')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
      // The supplier is kept: a repeat order usually goes to the same supplier.
      const { data: supplierRow } = await supabase.from('purchase_orders').select('supplier').eq('id', order.id).maybeSingle()
      const payload = {
        orderNumber,
        supplierId: supplierRow?.supplier || '',
        neededBy: '',
        notes: order.notes || '',
        items: orderItems.map((item) => ({
          variantId: item.variant,
          qty: Number(item.quantity_ordered || 0),
          standardCostPrice: 0,
          unitCost: Number(item.unit_cost_snapshot || 0),
          costCurrency: order.currency || currentBranch?.base_currency || '',
          deliveryWarehouse: '',
        })),
        manualRates: {},
        titleIsCustom: false,
        deliveryWarehouse: order.delivery_warehouse || '',
        duplicatedFromNumber: order.order_number || '',
      }

      const { data, error } = await supabase
        .from('purchase_order_drafts')
        .insert({ company: companyId, branch: branchId, title: orderNumber, payload, created_by: creatorId, updated_by: creatorId })
        .select('id')
        .single()
      if (error) throw error
      toast.success('Draft created from this order. Review it, then create the order.')
      router.push(`${base}/new?draft=${data.id}`)
    } catch (error) {
      console.error('Failed to duplicate purchase order:', error)
      toast.error(error.message || 'Could not duplicate this order.')
    } finally {
      setIsDuplicating(false)
    }
  }

  // The dependency check behind the cancel panel: what has arrived, what is billed, and
  // exactly what has to be cleared before this order can be cancelled.
  const runCancelCheck = async () => {
    if (!order) return
    setIsChecking(true)
    setCancelError('')
    const { data, error } = await supabase.rpc('purchase_order_cancellation_check', { p_order: order.id })
    setIsChecking(false)
    if (error || !data?.success) {
      const message = error?.message || data?.error || 'Could not check this order.'
      console.error('purchase_order_cancellation_check failed:', error || data)
      setCancelError(message)
      toast.error(message)
      setCancelCheck(null)
      return
    }
    setCancelCheck(data)
  }

  const openCancelPanel = () => {
    if (showCancelConfirm) {
      setShowCancelConfirm(false)
      return
    }
    setCancelReason('')
    setCancelCheck(null)
    setShowCancelConfirm(true)
    runCancelCheck()
  }

  const handleCancelOrder = async () => {
    if (!order) return
    setCancelError('')
    setIsCancelling(true)

    const { data, error } = await supabase.rpc('cancel_purchase_order', {
      p_order_id: order.id,
      p_reason: cancelReason.trim() || null,
    })
    setIsCancelling(false)

    if (error || !data?.success) {
      const message = error?.message || data?.error || 'Could not cancel this order.'
      console.error('Failed to cancel purchase order:', error || data)
      setCancelError(message)
      toast.error(message)
      runCancelCheck()
      return
    }

    if (data.archived) {
      toast.success('Purchase order cancelled')
      router.push(base)
    } else {
      toast.success(data.status === 'closed' ? 'Order closed. What was received stays on record.' : 'Purchase order cancelled')
      window.location.reload()
    }
  }


  if (isLoading) {
    return <p className="p-4 text-xs text-muted-foreground">Loading purchase order...</p>
  }

  if (errorMessage || !order) {
    return (
      <div className="space-y-4 p-4">
        <Link href={base}>
          <Button type="button" variant="outline" size="sm" className="h-6 rounded-sm text-xs">
            <ArrowLeft className="mr-1.5 size-3.5" /> Back to orders
          </Button>
        </Link>
        <div role="alert" className="border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {errorMessage || 'Purchase order not found.'}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href={base} className="print:hidden">
            <Button type="button" variant="outline" size="sm" className="h-6 rounded-sm text-xs">
              <ArrowLeft className="mr-1.5 size-3.5" /> Back
            </Button>
          </Link>
          <div>
            <h1 className="text-sm font-semibold text-foreground">
              {order.title || order.order_number || `Order ${order.id}`}
            </h1>
            {order.title && (
              <p className="text-[10px] text-muted-foreground">{order.order_number}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 print:hidden">
          <OrderStatusBadge status={order.status} />
          {quarantineTotal > 0 && (
            <span className="rounded-sm bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800">
              {quarantineTotal.toLocaleString()} in quarantine
            </span>
          )}
       
          {EDITABLE_STATUSES.includes(order.status) && (
            <Link href={`${base}/${order.id}/edit`}>
              <Button type="button" variant="outline" size="sm" className="h-6 bg-core_light rounded-sm text-xs">
                <Pencil className="mr-1.5 size-3" /> Edit
              </Button>
            </Link>
          )}
          {DUPLICATE_STATUSES.includes(order.status) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-6 rounded-sm text-xs"
              onClick={duplicateOrder}
              disabled={isDuplicating}
            >
              {isDuplicating ? 'Duplicating...' : 'Duplicate into a draft'}
            </Button>
          )}
          {canCancel && order.status === 'fully_received' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-6 rounded-sm text-xs"
              disabled
              title="Fully received orders can't be cancelled. Use a purchase return."
            >
              Cancel order
            </Button>
          )}
          {canCancel && CANCEL_ELIGIBLE_STATUSES.includes(order.status) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-6 rounded-sm text-xs border-red-200 text-red-700 hover:bg-red-50"
              disabled={isCancelling}
              onClick={openCancelPanel}
            >
              Cancel order
            </Button>
          )}
        </div>
      </div>

      {showCancelConfirm && (
        <div className="border border-red-200 bg-red-50/60 rounded-sm p-3 space-y-2 print:hidden">
          <p className="text-[10px] font-medium text-red-800">
            Only the quantity that has not arrived is cancelled. Anything already received stays in stock and on record. This can't be undone from here.
          </p>
          {isChecking && !cancelCheck && <p className="text-xs text-muted-foreground">Checking the order...</p>}
          {cancelCheck && (
            <div className="space-y-2 text-xs">
              <div className="grid grid-cols-3 gap-2 rounded-sm border border-border bg-white p-2">
                <div><p className="text-[10px] text-muted-foreground">Received</p><p className="font-medium">{Number(cancelCheck.received)}</p></div>
                <div><p className="text-[10px] text-muted-foreground">Billed (units)</p><p className="font-medium">{Number(cancelCheck.billed)}</p></div>
                <div><p className="text-[10px] text-muted-foreground">To be cancelled</p><p className="font-medium">{Number(cancelCheck.to_cancel)}</p></div>
              </div>
              {cancelCheck.blockers.length > 0 ? (
                <div className="space-y-1 rounded-sm border border-amber-200 bg-amber-50 p-2 text-amber-800">
                  <p className="font-medium">Clear these first:</p>
                  {cancelCheck.blockers.map((blocker) => (
                    <div key={blocker.kind}>
                      <p>{blocker.message}</p>
                      {['draft_bills', 'bill_excess'].includes(blocker.kind) && (
                        <ul className="ml-4 list-disc">
                          {blocker.bills.map((bill) => (
                            <li key={bill.id}>
                              <Link href={`/dashboard/company/${companyId}/branches/${branchId}/modules/procurement/bills/${bill.id}`} className="font-medium underline">{bill.number}</Link>
                              {bill.status ? ` (${bill.status.replace(/_/g, ' ')})` : ''}
                            </li>
                          ))}
                        </ul>
                      )}
                      {blocker.kind === 'draft_receipts' && (
                        <ul className="ml-4 list-disc">
                          {blocker.receipts.map((receipt) => (
                            <li key={receipt.id}>
                              <Link href={`/dashboard/company/${companyId}/branches/${branchId}/modules/inventory/receipts/${receipt.id}`} className="font-medium underline">{receipt.number}</Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-sm border border-emerald-200 bg-emerald-50 p-2 text-emerald-800">
                  Nothing is blocking this cancellation.
                  {cancelCheck.will_archive
                    ? ' Nothing has been received or billed, so the order will be archived.'
                    : ' The order stays on file as closed.'}
                </div>
              )}
            </div>
          )}
          <label className="block text-[10px] font-medium text-red-800">
            Reason (optional)
            <Textarea
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
              placeholder="e.g. Supplier could not fulfill, duplicate order, no longer needed..."
              className="mt-1 min-h-16 bg-white text-xs"
            />
          </label>
          {cancelError && (
            <p role="alert" className="text-xs text-red-600">{cancelError}</p>
          )}
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              className="h-6 bg-red-600 rounded-sm text-xs text-white hover:bg-red-700"
              disabled={isCancelling || isChecking || !cancelCheck || cancelCheck.blockers.length > 0}
              onClick={handleCancelOrder}
            >
              {isCancelling ? 'Cancelling...' : 'Confirm cancellation'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-6 rounded-sm text-xs"
              disabled={isCancelling}
              onClick={() => {
                setShowCancelConfirm(false)
                setCancelError('')
                setCancelReason('')
              }}
            >
              Dismiss
            </Button>
          </div>
        </div>
      )}

      <section className="border border-border rounded-sm bg-card">
        <div className='border-b border-border bg-muted px-4 py-3 text-xs font-semibold text-foreground flex items-center justify-between'>
          <h2 className="">
            Order details
          </h2>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-6 rounded-sm text-xs"
              onClick={() => setPrintSheetOpen(true)}
            >
              <Printer className="mr-1.5 size-3" /> Print
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-6 rounded-sm text-xs"
              onClick={handleExportPdf}
            >
              <FileDown className="mr-1.5 size-3" /> Download PDF
            </Button>
            {order.status !== 'cancelled' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-6 rounded-sm text-xs"
                onClick={() => setSendSheetOpen(true)}
              >
                <Send className="mr-1.5 size-3" /> Send
              </Button>
            )}
          </div>

        </div>
        <dl className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-[10px] text-muted-foreground">Supplier</dt>
            <dd className="mt-1 font-medium text-foreground">{order.supplier?.name || '—'}</dd>
          </div>
          <div>
            <dt className="text-[10px] text-muted-foreground">Expected delivery</dt>
            <dd className="mt-1 font-medium text-foreground">
              {order.expected_delivery_date ? new Date(`${order.expected_delivery_date}T00:00:00`).toLocaleDateString() : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] text-muted-foreground">Created</dt>
            <dd className="mt-1 font-medium text-foreground">
              {order.created_at ? formatWhen(order.created_at) : '—'}
              {order.created_by ? <span className="block text-[10px] font-normal text-muted-foreground">by {summaryNames[order.created_by] || '…'}</span> : null}
            </dd>
          </div>
          {order.updated_by && (
            <div>
              <dt className="text-[10px] text-muted-foreground">Last updated</dt>
              <dd className="mt-1 font-medium text-foreground">
                {order.updated_at ? formatWhen(order.updated_at) : '—'}
                <span className="block text-[10px] font-normal text-muted-foreground">by {summaryNames[order.updated_by] || '…'}</span>
              </dd>
            </div>
          )}
          <div>
            <dt className="text-[10px] text-muted-foreground">Branch currency</dt>
            <dd className="mt-1 font-medium text-foreground">{currentBranch?.base_currency || '—'}</dd>
          </div>
          {sourceRfq && (
            <div>
              <dt className="text-[10px] text-muted-foreground">Source</dt>
              <dd className="mt-1 font-medium text-foreground">
                <Link
                  href={`/dashboard/company/${companyId}/branches/${branchId}/modules/procurement/rfqs/${sourceRfq.id}`}
                  className="text-core hover:underline"
                >
                  From RFQ {sourceRfq.rfq_number || '—'}
                </Link>
              </dd>
            </div>
          )}
        </dl>
        {order.notes && (
          <div className="border-t border-border px-4 py-3">
            <p className="text-[10px] text-muted-foreground">Notes</p>
            <p className="mt-1 whitespace-pre-wrap text-xs text-foreground">{order.notes}</p>
          </div>
        )}
      </section>

      <section className="overflow-hidden border border-border rounded-sm bg-card">
        <h2 className="border-b border-border bg-muted px-4 py-3 text-xs font-semibold text-foreground">
          Order items
        </h2>
        {orderItems.length === 0 ? (
          <p className="p-4 text-xs text-muted-foreground">This order has no line items.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-xs">
              <thead className="bg-muted/50 text-[10px] text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 text-left font-medium">Product</th>
                  <th className="px-4 py-2 text-left font-medium">SKU</th>
                  <th className="px-4 py-2 text-right font-medium">Ordered</th>
                  <th className="px-4 py-2 text-right font-medium">Received</th>
                  <th className="px-4 py-2 text-right font-medium">In quarantine</th>
                  <th className="px-4 py-2 text-right font-medium">Returned</th>
                  <th className="px-4 py-2 text-right font-medium">Unit cost</th>
                  <th className="px-4 py-2 text-right font-medium">Line total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {orderItems.map((item) => (
                  <tr key={item.id}>
                    <td className="max-w-[300px] whitespace-normal break-words px-4 py-2 align-top text-[11px] font-medium uppercase text-foreground">
                      {item.productTitle}
                      {item.variantLabel !== 'Default variant' && (
                        <span className="ml-1 text-muted-foreground">· {item.variantLabel}</span>
                      )}
                      <LineChangeMarker entries={byLine[item.id]} names={changeNames} money={money} />
                    </td>
                    <td className="px-4 py-2 text-muted-foreground">{item.sku || '—'}</td>
                    <td className="px-4 py-2 text-right align-top text-foreground">
                      {Number(item.quantity_ordered || 0).toLocaleString()}
                      {item.unitLabel ? <span className="ml-1 text-[10px] text-muted-foreground">{item.unitLabel}</span> : null}
                    </td>
                    <td className="px-4 py-2 text-right text-foreground">{Number(item.quantity_received || 0).toLocaleString()}</td>
                    <td className="px-4 py-2 text-right text-foreground">
                      {item.inQuarantine > 0 ? (
                        <span className="rounded-sm bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                          {item.inQuarantine.toLocaleString()}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-right text-foreground">{Number(item.quantity_returned || 0).toLocaleString()}</td>
                    <td className="px-4 py-2 text-right text-foreground">
                      {money(item.unit_cost_snapshot)}
                    </td>
                    <td className="px-4 py-2 text-right font-medium text-foreground">
                      {money(item.line_total)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-border bg-muted/30">
                <tr>
                  <th colSpan={7} className="px-4 py-3 text-right text-xs font-semibold text-foreground">Total</th>
                  <td className="px-4 py-3 text-right text-xs font-semibold text-foreground">
                    {money(total)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {changes.length > 0 && (
        <section className="overflow-hidden border border-border rounded-sm bg-card">
          <h2 className="border-b border-border bg-muted px-4 py-3 text-xs font-semibold text-foreground">
            Change history
          </h2>
          <ul className="divide-y divide-border text-xs">
            {changes.map((change) => {
              const line = items.find((item) => item.id === change.line_id)
              const subject = line
                ? `${line.productTitle}${line.variantLabel !== 'Default variant' ? ` · ${line.variantLabel}` : ''}`
                : change.kind === 'header' ? 'Order' : 'Removed line'
              return (
                <li key={change.id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-2">
                  <span className="min-w-0">
                    <span className="block text-[10px] font-medium uppercase text-muted-foreground">{subject}</span>
                    <span className="block text-foreground">{changeText(change, money)}</span>
                    {change.reason ? <span className="block italic text-muted-foreground">“{change.reason}”</span> : null}
                  </span>
                  <span className="shrink-0 text-[10px] text-muted-foreground">{changeNames[change.changed_by] || 'Someone'} · {formatWhen(change.changed_at)}</span>
                </li>
              )
            })}
          </ul>
          {removedLines.length > 0 && <p className="border-t border-border px-4 py-2 text-[10px] text-muted-foreground">Removed lines are no longer on the order. They are kept here for the record.</p>}
        </section>
      )}

      {adjustments.length > 0 && (
        <section className="overflow-hidden border border-border rounded-sm bg-card">
          <h2 className="border-b border-border bg-muted px-4 py-3 text-xs font-semibold text-foreground">
            Adjustments
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-xs">
              <thead className="bg-muted/50 text-[10px] text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 text-left font-medium">Product</th>
                  <th className="px-4 py-2 text-left font-medium">SKU</th>
                  <th className="px-4 py-2 text-right font-medium">Accepted</th>
                  <th className="px-4 py-2 text-right font-medium">Received</th>
                  <th className="px-4 py-2 text-right font-medium">In quarantine</th>
                  <th className="px-4 py-2 text-right font-medium">Returned</th>
                  <th className="px-4 py-2 text-right font-medium">Unit cost (est.)</th>
                  <th className="px-4 py-2 text-right font-medium">Line total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {adjustments.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-2 font-medium text-foreground">
                      {item.productTitle}
                      {item.variantLabel !== 'Default variant' && (
                        <span className="ml-1 text-muted-foreground">· {item.variantLabel}</span>
                      )}
                      <span className="mt-0.5 block text-[9px] font-normal text-muted-foreground">
                        {ADJUSTMENT_LABELS[item.adjustment_kind] || 'Adjustment'}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-muted-foreground">{item.sku || '—'}</td>
                    <td className="px-4 py-2 text-right text-foreground">{Number(item.quantity_ordered || 0).toLocaleString()}</td>
                    <td className="px-4 py-2 text-right text-foreground">{Number(item.quantity_received || 0).toLocaleString()}</td>
                    <td className="px-4 py-2 text-right text-foreground">
                      {item.inQuarantine > 0 ? (
                        <span className="rounded-sm bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                          {item.inQuarantine.toLocaleString()}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-right text-foreground">{Number(item.quantity_returned || 0).toLocaleString()}</td>
                    <td className="px-4 py-2 text-right text-foreground">
                      {money(item.unit_cost_snapshot)}
                    </td>
                    <td className="px-4 py-2 text-right font-medium text-foreground">
                      {money(item.line_total)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-border bg-muted/30">
                <tr>
                  <th colSpan={7} className="px-4 py-2 text-right text-xs font-semibold text-foreground">Adjustments total</th>
                  <td className="px-4 py-2 text-right text-xs font-semibold text-foreground">
                    {money(adjustmentsTotal)}
                  </td>
                </tr>
                <tr>
                  <th colSpan={7} className="px-4 py-2 text-right text-xs font-semibold text-foreground">Order total incl. adjustments</th>
                  <td className="px-4 py-2 text-right text-xs font-semibold text-foreground">
                    {money(total + adjustmentsTotal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="border-t border-border px-4 py-2 text-[10px] text-muted-foreground">
            Costs here are estimates until the supplier bills for these goods.
          </p>
        </section>
      )}

      <Sheet open={printSheetOpen} onOpenChange={setPrintSheetOpen}>
        <SheetContent side="right" className="text-xs">
          <SheetHeader>
            <SheetTitle>Print or export</SheetTitle>
            <SheetDescription>
              Print this order directly, or download it as a PDF to send or file.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-4 space-y-2 px-4">
            <Button
              type="button"
              variant="outline"
              className="h-9 w-full justify-start rounded-sm text-xs"
              onClick={handlePrint}
            >
              <Printer className="mr-2 size-3.5" /> Print
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-9 w-full justify-start rounded-sm text-xs"
              onClick={handleExportPdf}
            >
              <FileDown className="mr-2 size-3.5" /> Export as PDF
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={sendSheetOpen} onOpenChange={setSendSheetOpen}>
        <SheetContent side="right" className="text-xs">
          <SheetHeader>
            <SheetTitle>Send to supplier</SheetTitle>
            <SheetDescription>
              Confirm who this order is going to. This opens your own email client with the details filled
              in - actual sending isn't wired up yet, so export the PDF first and attach it there yourself.
            </SheetDescription>
          </SheetHeader>

          <div className="mt-4 space-y-3 px-4">
            <div>
              <p className="text-[10px] text-muted-foreground">Supplier</p>
              <p className="mt-1 font-medium text-foreground">{order.supplier?.name || '—'}</p>
            </div>

            <label className="block text-[10px] font-medium text-foreground">
              Email <span className="text-red-500">*</span>
              <Input
                type="email"
                value={sendEmail}
                onChange={(event) => setSendEmail(event.target.value)}
                placeholder="supplier@example.com"
                className="mt-1 h-auto w-full text-sm"
              />
            </label>

            <label className="block text-[10px] font-medium text-foreground">
              Alternate email (optional)
              <Input
                type="email"
                value={sendAltEmail}
                onChange={(event) => setSendAltEmail(event.target.value)}
                placeholder="e.g. a second contact at the supplier"
                className="mt-1 h-auto w-full text-sm"
              />
            </label>

            {sendError && (
              <p role="alert" className="text-xs text-red-600">{sendError}</p>
            )}

            <a
              href={sendEmail ? buildMailtoHref() : undefined}
              onClick={() => {
                if (sendEmail && canTransitionToSent) handleConfirmSent()
              }}
              aria-disabled={!sendEmail}
              className={`flex h-9 w-full items-center justify-center rounded-sm text-xs font-medium text-white ${
                sendEmail ? 'bg-core' : 'pointer-events-none bg-core/50'
              }`}
            >
              {isMarkingSent
                ? 'Marking as sent...'
                : canTransitionToSent
                  ? 'Confirm & open email'
                  : 'Resend email'}
            </a>

            {!canTransitionToSent && (
              <p className="text-[10px] text-muted-foreground">
                This order is already {order.status.replace(/_/g, ' ')}, so this just reopens your email
                client - its status won't change again.
              </p>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}