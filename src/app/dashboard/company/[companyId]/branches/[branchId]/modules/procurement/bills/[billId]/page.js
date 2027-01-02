'use client'

import { useEffect, useState, useCallback, useMemo } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { ExternalLink, FileText } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

import supabase from '@/config/supabaseClient'
import { methodLabel, useMoney } from '@/components/modules/procurement/supplier-credit-shared'
import {
  BANK_METHODS,
  PaymentAccountFields,
  PaymentMethodSelect,
  paymentProblem,
  usePaymentSetup,
} from '@/components/modules/procurement/payment-fields'
import { useVariantNames } from '@/components/modules/procurement/purchase-catalog'
import StatusBadge from '@/components/modules/sales/status-badge'
import { AttachmentList } from '@/components/company-file-uploader'
// ASSUMPTION: same path the Bill form imports company-files from.
import { getAttachmentUrl, formatFileSize, useFileAttachments } from '@/components/company-files'

// Rewired onto the real schema from purchase-bills-migration.sql:
//  - purchase_bills_view (not the raw table) for effective_status,
//    which shows 'overdue' once due_date passes with nothing needing
//    to flip a stored column.
//  - purchase_bill_line_items for the actual billed lines.
//  - purchase_bill_payments for payment history, plus
//    record_purchase_bill_payment() to add one - purchase_bills.paid
//    and status update themselves via trigger once a payment lands.
//  - Lines flagged "not in catalog" are goods the supplier charged for that have
//    no product. They are in the bill's total (it matches the invoice) but
//    cannot be paid. Once the product exists and purchasing has put it on the
//    order, "Link to order line" calls resolve_bill_unlisted_line() and the
//    amount becomes payable. The payable balance below leaves them out.
//  - cancel_purchase_bill() for the Cancel action - the function
//    itself refuses if anything's been paid, so this page just
//    surfaces whatever it says rather than re-deciding that here.
//
// Layout (desktop), same idea as the New Bill page: header on top; below
// it a fixed left panel showing the supplier's uploaded document (the
// first file is open as soon as the page loads; other files are one
// click away; "Open in new tab" gives the full-size view) and a right
// column that is the ONLY scrollable region, kept compact. The right
// column takes about three quarters of the width, the document panel
// about one quarter.
// Layout (mobile): everything stacks and the page scrolls as one.

const isImageFile = (attachment) => (attachment?.mime_type || '').startsWith('image/')
const isPdfFile = (attachment) => (attachment?.mime_type || '') === 'application/pdf'

// The selected supplier document, shown large. The link is a short-lived
// signed URL (the bucket is private), fetched whenever the selection changes.
function DocumentPreview({ attachment }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setUrl('')
    setError('')
    if (!attachment) return undefined

    getAttachmentUrl(attachment.storage_path, 3600)
      .then((signed) => {
        if (!cancelled) setUrl(signed)
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || 'Could not load this file.')
      })

    return () => {
      cancelled = true
    }
  }, [attachment])

  if (!attachment) {
    return (
      <div className="flex h-full w-full items-center justify-center px-4 text-center text-xs text-gray-400">
        No supplier document attached to this bill.
      </div>
    )
  }
  if (error) return <p className="p-4 text-xs text-red-600">{error}</p>
  if (!url) return <p className="p-4 text-xs text-gray-400">Loading document...</p>

  if (isPdfFile(attachment)) {
    // navpanes=0 hides the browser PDF viewer's left sidebar (the page
    // thumbnails / numbering) so only the document shows; view=FitH fits the
    // page to the panel's width. The user can scroll, or use "Open in new tab".
    return (
      <iframe
        src={`${url}#navpanes=0&view=FitH`}
        title={attachment.file_name}
        className="h-full w-full border-0"
      />
    )
  }
  if (isImageFile(attachment)) {
    return <img src={url} alt={attachment.file_name} className="h-full w-full object-contain" />
  }
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-gray-500">
      <FileText className="h-8 w-8" />
      <span className="break-all text-xs text-gray-700">{attachment.file_name}</span>
      <span className="text-[11px]">No preview for this file type - use "Open in new tab".</span>
    </div>
  )
}

// One word on where the billed goods are: received, partly received, still
// in quarantine, or not delivered yet. Received counts only goods that are
// available stock, measured against what THIS bill covers.
function DeliveryChip({ line }) {
  const billed = Number(line.quantity || 0)
  let label
  let className
  if (line.received >= billed && billed > 0) {
    label = 'Received'
    className = 'bg-emerald-100 text-emerald-800'
  } else if (line.received > 0) {
    label = 'Partly received'
    className = 'bg-amber-100 text-amber-800'
  } else if (line.inQuarantine > 0) {
    label = 'In quarantine'
    className = 'bg-amber-100 text-amber-800'
  } else {
    label = 'Not received'
    className = 'bg-gray-100 text-gray-600'
  }
  return (
    <span className={`ml-1.5 inline-flex rounded-sm px-1 py-0.5 align-middle text-[9px] font-medium ${className}`}>
      {label}
    </span>
  )
}

export default function PurchaseBillDetailPage() {
  const router = useRouter()
  const { u, companyId, branchId, billId } = useParams()
  const base = `/dashboard/company/${companyId}/branches/${branchId}/modules/procurement/bills`
  const money = useMoney()
  const { setup: paymentSetup } = usePaymentSetup(branchId)

  const [bill, setBill] = useState(null)
  const [lineItems, setLineItems] = useState([])
  const [payments, setPayments] = useState([])
  // Supplier credits applied to this bill, and the supplier's credits that
  // still have something left to apply.
  const [appliedCredits, setAppliedCredits] = useState([])
  const [creditOptions, setCreditOptions] = useState([])
  const [creditId, setCreditId] = useState('')
  const [creditAmount, setCreditAmount] = useState('')
  const [applyingCredit, setApplyingCredit] = useState(false)
  const [creditError, setCreditError] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentDate, setPaymentDate] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('')
  const [paymentReference, setPaymentReference] = useState('')
  const [paymentAccount, setPaymentAccount] = useState('')
  const [paymentNote, setPaymentNote] = useState('')
  const [recordingPayment, setRecordingPayment] = useState(false)
  const [paymentError, setPaymentError] = useState('')

  const [orderLines, setOrderLines] = useState([]) // this bill's order lines, for linking flagged lines
  const [linkTarget, setLinkTarget] = useState(null)
  const [linkOrderLine, setLinkOrderLine] = useState('')
  const [linking, setLinking] = useState(false)

  const [cancelledPayments, setCancelledPayments] = useState([])
  const [payCancelTarget, setPayCancelTarget] = useState(null)
  const [payCancelReason, setPayCancelReason] = useState('')
  const [payCancelling, setPayCancelling] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [cancelError, setCancelError] = useState('')
  const [approval, setApproval] = useState(null)
  const [releasing, setReleasing] = useState(false)

  // The supplier's uploaded documents, oldest first so the first one uploaded
  // is the one shown when the page opens.
  const { attachments: rawAttachments, reload: reloadAttachments } = useFileAttachments(
    'purchase_bill',
    billId
  )
  const attachments = useMemo(
    () =>
      [...rawAttachments].sort((a, b) => new Date(a.uploaded_at || 0) - new Date(b.uploaded_at || 0)),
    [rawAttachments]
  )
  const [selectedFileId, setSelectedFileId] = useState('')
  const activeFile = attachments.find((file) => file.id === selectedFileId) || attachments[0] || null

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')

    const [{ data: billData, error: billError }, { data: lineData }, { data: paymentData }] =
      await Promise.all([
        supabase
          .from('purchase_bills_view')
          .select(
            `id, bill_number, effective_status, issued_at, due_date, total, subtotal, tax, tax_is_legacy, paid, credit_applied,
             supplier_reference, notes, approval_request,
             supplier:suppliers(id, name),
             purchase_order:purchase_orders(id, order_number),
             purchase_receipt:purchase_receipts(id, receipt_number)`
          )
          .eq('id', billId)
          .eq('branch', branchId)
          .single(),
        supabase
          .from('purchase_bill_line_items')
          .select('id, description_snapshot, quantity, unit_price_snapshot, line_total, variant, purchase_order_line_item, is_unlisted, unlisted_note, tax_code, tax_rate, tax_amount, tax_info:tax_codes(code)')
          .eq('purchase_bill', billId),
        supabase
          .from('purchase_bill_payments')
          .select('id, amount, paid_at, method, reference, notes, supplier_remittance')
          .eq('purchase_bill', billId)
          .order('paid_at', { ascending: false }),
      ])

    if (billError) {
      console.error('Could not load this bill:', billError)
      toast.error(billError.message || 'Could not load this bill.')
      setLoadError(billError.message || 'Could not load this bill.')
      setLoading(false)
      return
    }

    // Credits applied to this bill, and credits that could still be applied.
    // Both come from the supplier credits migration; if it has not been run,
    // these quietly stay empty.
    {
      const billSupplier = billData?.supplier?.id
      const [{ data: allocRows }, { data: openCredits }] = await Promise.all([
        supabase
          .from('supplier_credit_allocations')
          .select('id, amount, created_at, credit:supplier_credits ( id, credit_number, kind )')
          .eq('purchase_bill', billId)
          .order('created_at', { ascending: false }),
        billSupplier
          ? supabase
              .from('supplier_credits')
              .select('id, credit_number, kind, remaining_amount')
              .eq('supplier', billSupplier)
              .eq('branch', branchId)
              .eq('status', 'open')
              .gt('remaining_amount', 0)
          : Promise.resolve({ data: [] }),
      ])
      setAppliedCredits(allocRows || [])
      setCreditOptions(openCredits || [])
    }

    // Delivery status of what this bill covers. Received / returned are the
    // purchase order line's running totals (a PO can have several bills and
    // several deliveries); "in quarantine" is goods that arrived but are not
    // available stock yet, so they do not count as received.
    const orderLineIds = [...new Set((lineData || []).map((line) => line.purchase_order_line_item).filter(Boolean))]
    const orderLines = new Map()
    const quarantine = new Map()
    if (orderLineIds.length > 0) {
      const [{ data: poLines }, { data: holdRows }] = await Promise.all([
        supabase
          .from('purchase_order_line_items')
          .select('id, quantity_received, quantity_returned')
          .in('id', orderLineIds),
        supabase
          .from('quarantine_holds')
          .select('purchase_order_line_item, quantity')
          .in('purchase_order_line_item', orderLineIds)
          .in('status', ['awaiting_review', 'damaged']),
      ])
      ;(poLines || []).forEach((row) => orderLines.set(row.id, row))
      ;(holdRows || []).forEach((row) => {
        quarantine.set(
          row.purchase_order_line_item,
          (quarantine.get(row.purchase_order_line_item) || 0) + Number(row.quantity || 0)
        )
      })
    }

    // The order's own lines, so a flagged line can be linked to one of them.
    if ((lineData || []).some((line) => line.is_unlisted) && billData?.purchase_order?.id) {
      const { data: poRows } = await supabase
        .from('purchase_order_line_items')
        .select('id, variant, quantity_ordered, quantity_billed, adjustment_kind')
        .eq('purchase_order', billData.purchase_order.id)
      setOrderLines(poRows || [])
    } else {
      setOrderLines([])
    }

    setBill(billData)
    setLineItems(
      (lineData || []).map((line) => {
        const poLine = orderLines.get(line.purchase_order_line_item)
        return {
          ...line,
          received: Number(poLine?.quantity_received || 0),
          returned: Number(poLine?.quantity_returned || 0),
          inQuarantine: quarantine.get(line.purchase_order_line_item) || 0,
        }
      })
    )
    setPayments(paymentData || [])
    {
      const { data: cancelledRows } = await supabase
        .from('purchase_bill_payments_cancelled')
        .select('id, amount, paid_at, method, reference, cancelled_at, cancel_reason')
        .eq('purchase_bill', billId)
        .order('cancelled_at', { ascending: false })
      setCancelledPayments(cancelledRows || [])
    }

    if (billData?.approval_request) {
      const { data: approvalRow } = await supabase
        .from('approval_requests')
        .select('id, status, consumed_at')
        .eq('id', billData.approval_request)
        .maybeSingle()
      setApproval(approvalRow || null)
    } else {
      setApproval(null)
    }
    setLoading(false)
  }, [billId, branchId])

  useEffect(() => {
    load()
  }, [load])

  const { names: orderLineNames } = useVariantNames(orderLines.map((line) => line.variant).filter(Boolean))

  const handleRecordPayment = async (event) => {
    event.preventDefault()
    setPaymentError('')

    if (!paymentAmount || Number(paymentAmount) <= 0) {
      setPaymentError('Enter an amount greater than zero.')
      toast.error('Enter an amount greater than zero.')
      return
    }

    const problem = paymentProblem({ method: paymentMethod, account: paymentAccount, note: paymentNote, setup: paymentSetup })
    if (problem) {
      setPaymentError(problem)
      toast.error(problem)
      return
    }

    setRecordingPayment(true)
    const { error } = await supabase.rpc('record_purchase_bill_payment', {
      p_purchase_bill: billId,
      p_amount: Number(paymentAmount),
      p_paid_at: paymentDate || new Date().toISOString(),
      p_method: paymentMethod || null,
      p_reference: paymentReference || null,
      p_notes: paymentNote.trim() || null,
      p_bank_account: BANK_METHODS.includes(paymentMethod) ? paymentAccount || null : null,
    })
    setRecordingPayment(false)

    if (error) {
      console.error('Could not record this payment:', error)
      setPaymentError(error.message || 'Could not record this payment.')
      toast.error(error.message || 'Could not record this payment.')
      return
    }

    toast.success('Payment recorded')

    setPaymentAmount('')
    setPaymentDate('')
    setPaymentMethod('')
    setPaymentReference('')
    setPaymentAccount('')
    setPaymentNote('')
    load()
  }

  const handleCancelPayment = async () => {
    if (!payCancelTarget) return
    if (!payCancelReason.trim()) {
      toast.error('Give a reason for cancelling this payment.')
      return
    }
    setPayCancelling(true)
    const { error } = await supabase.rpc('cancel_supplier_payment', {
      p_remittance: payCancelTarget.supplier_remittance,
      p_reason: payCancelReason.trim(),
    })
    setPayCancelling(false)
    if (error) {
      console.error('Could not cancel this payment:', error)
      toast.error(error.message || 'Could not cancel this payment.')
      return
    }
    toast.success('Payment cancelled. The bill is open again.')
    setPayCancelTarget(null)
    setPayCancelReason('')
    load()
  }

  const handleLink = async () => {
    if (!linkTarget || !linkOrderLine) return
    setLinking(true)
    const { error } = await supabase.rpc('resolve_bill_unlisted_line', {
      p_line: linkTarget.id,
      p_purchase_order_line_item: linkOrderLine,
    })
    setLinking(false)
    if (error) {
      console.error('Could not link this line:', error)
      toast.error(error.message || 'Could not link this line.')
      return
    }
    toast.success('Linked. This amount can now be paid.')
    setLinkTarget(null)
    setLinkOrderLine('')
    load()
  }

  const handleRelease = async () => {
    setReleasing(true)
    const { error } = await supabase.rpc('release_purchase_bill', { p_bill: billId })
    setReleasing(false)

    if (error) {
      toast.error(error.message || 'Could not confirm this bill.')
      return
    }

    toast.success('Bill confirmed')
    load()
  }

  const handleCancel = async () => {
    setCancelling(true)
    setCancelError('')

    const { error } = await supabase.rpc('cancel_purchase_bill', { p_purchase_bill: billId })
    setCancelling(false)

    if (error) {
      setCancelError(error.message || 'Could not cancel this bill.')
      toast.error(error.message || 'Could not cancel this bill.')
      return
    }

    toast.success('Bill cancelled')

    load()
  }

  if (loading && !bill) {
    return <p className="p-6 text-xs text-gray-400">Loading bill...</p>
  }

  if (loadError || !bill) {
    return <p className="p-6 text-xs text-red-600">{loadError || 'Bill not found.'}</p>
  }

  const formatTaxAmount = (value) => money(Number(value || 0))
  const isPending = bill.effective_status === 'pending_approval'
  const creditApplied = Number(bill.credit_applied || 0)
  const owed = Number(bill.total || 0) - Number(bill.paid || 0) - creditApplied
  // Lines not linked to an order line yet: not posted to the accounts and not payable (tax included).
  const unpayable = lineItems
    .filter((line) => line.is_unlisted)
    .reduce((sum, line) => sum + Number(line.line_total || 0) + Number(line.tax_amount || 0), 0)
  // Tax by code, for the footer. An old bill with one typed tax figure shows it as legacy tax.
  const taxByCode = Object.values(
    lineItems
      .filter((line) => line.tax_code && Number(line.tax_amount || 0) > 0)
      .reduce((groups, line) => {
        const key = line.tax_code
        groups[key] = groups[key] || {
          key,
          label: `${line.tax_info?.code || 'Tax'} (${Number(line.tax_rate || 0)}%)`,
          amount: 0,
        }
        groups[key].amount += Number(line.tax_amount || 0)
        return groups
      }, {})
  )
  // What can be paid (or credited) right now: what is owed, less the amount for
  // items that are not in the catalog yet.
  const balance = Math.max(owed - unpayable, 0)
  const canLink = !['draft', 'cancelled', 'pending_approval'].includes(bill.effective_status)
  const creditsBase = `/dashboard/company/${companyId}/branches/${branchId}/modules/procurement/suppliers/${bill.supplier?.id}/credits`
  const pickedCredit = creditOptions.find((credit) => credit.id === creditId)

  const applyCredit = async () => {
    setCreditError('')
    setApplyingCredit(true)
    const { error } = await supabase.rpc('apply_supplier_credit_to_bill', {
      p_credit: creditId,
      p_bill: billId,
      p_amount: Number(creditAmount),
    })
    setApplyingCredit(false)
    if (error) {
      console.error('Could not apply the credit:', error)
      setCreditError(error.message || 'Could not apply the credit.')
      toast.error(error.message || 'Could not apply the credit.')
      return
    }
    toast.success('Credit applied')
    setCreditId('')
    setCreditAmount('')
    load()
  }
  const canCancel = Number(bill.paid || 0) <= 0 && bill.effective_status !== 'cancelled'
  const orderHref = `/dashboard/company/${companyId}/branches/${branchId}/modules/procurement/orders/${bill.purchase_order?.id}`

  const openActiveFile = async () => {
    if (!activeFile) return
    // Open the tab inside the click (so the popup blocker allows it), then
    // point it at a fresh signed link.
    const tab = window.open('', '_blank')
    try {
      const signed = await getAttachmentUrl(activeFile.storage_path)
      if (tab) {
        tab.opener = null
        tab.location.href = signed
      }
    } catch (err) {
      if (tab) tab.close()
    }
  }

  return (
    <div className="flex w-full max-w-none grow flex-col gap-3 overflow-hidden">
      {/* Header */}
      <div className="flex shrink-0 items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-bold tracking-tight text-slate-900">{bill.bill_number}</h1>
            <StatusBadge status={bill.effective_status} />
          </div>
          <p className="mt-0.5 text-[11px] text-gray-500">
            {bill.supplier?.name} ·{' '}
            <Link href={orderHref} className="text-core hover:underline">
              {bill.purchase_order?.order_number}
            </Link>
            {bill.purchase_receipt && (
              <>
                {' · '}
                <Link
                  href={`/dashboard/company/${companyId}/branches/${branchId}/modules/procurement/receipts/${bill.purchase_receipt.id}`}
                  className="text-core hover:underline"
                >
                  {bill.purchase_receipt.receipt_number}
                </Link>
              </>
            )}
            {bill.supplier_reference && <> · Invoice {bill.supplier_reference}</>}
          </p>
        </div>

        <div className="flex shrink-0 gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-6 text-xs"
            onClick={() => router.push(`${base}/${billId}/edit`)}
          >
            Edit bill
          </Button>
          {canCancel && (
            <Button
              type="button"
              variant="outline"
              disabled={cancelling}
              className="h-6 bg-red-300 text-xs"
              onClick={() => setCancelOpen(true)}
            >
              {cancelling ? 'Cancelling...' : 'Cancel bill'}
            </Button>
          )}
        </div>
      </div>

      {cancelError && <p className="shrink-0 text-xs text-red-600">{cancelError}</p>}

      {/* Body. Desktop: fixed left panel (document, ~25%) + the one scrollable
          right column (~75%). Mobile: stacked, page scrolls as a whole. */}
      <div className="flex min-h-0 grow flex-col gap-3 overflow-auto lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">
        {/* LEFT - the supplier's document, first file open by default */}
        <section className="flex flex-col gap-2 lg:min-h-0">
          <div className="flex shrink-0 items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-gray-800">Supplier invoice / screenshot</h2>
            {activeFile && (
              <button
                type="button"
                onClick={openActiveFile}
                className="flex items-center gap-1 text-[11px] text-core hover:underline"
              >
                <ExternalLink className="h-3 w-3" />
                Open in new tab
              </button>
            )}
          </div>

          {attachments.length > 1 && (
            <div className="flex shrink-0 gap-1.5 overflow-x-auto pb-0.5">
              {attachments.map((file) => (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => setSelectedFileId(file.id)}
                  title={file.file_name}
                  className={`max-w-[160px] shrink-0 truncate rounded-md border px-2 py-1 text-[10px] ${
                    activeFile?.id === file.id
                      ? 'border-core bg-core/5 text-core'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {file.file_name}
                </button>
              ))}
            </div>
          )}

          <div className="h-80 overflow-hidden rounded-lg border border-gray-200 bg-gray-50 lg:h-auto lg:min-h-0 lg:flex-1">
            <DocumentPreview attachment={activeFile} />
          </div>

          {activeFile && (
            <p className="shrink-0 truncate text-[10px] text-gray-400" title={activeFile.file_name}>
              {activeFile.file_name} · {formatFileSize(activeFile.size_bytes)}
              {activeFile.uploaded_at ? ` · ${new Date(activeFile.uploaded_at).toLocaleDateString()}` : ''}
            </p>
          )}

          <div className="shrink-0 [&_li]:py-1 [&_li]:text-[11px]">
            <AttachmentList
              entityType="purchase_bill"
              entityId={billId}
              companyId={companyId}
              branchId={branchId}
              moduleKey="purchases-bills"
              canAdd={bill.effective_status !== 'cancelled'}
              canDelete={bill.effective_status !== 'cancelled'}
              onChange={reloadAttachments}
            />
          </div>
        </section>

        {/* RIGHT - the only scrollable region on desktop, kept compact */}
        <section className="flex flex-col gap-3 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
          {isPending && (
            <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
              <p className="text-xs font-medium text-amber-900">
                {approval?.status === 'approved' && !approval?.consumed_at
                  ? 'Approved: confirm this bill'
                  : approval?.status === 'rejected'
                    ? 'The approval request was rejected'
                    : approval
                      ? 'Waiting for approval'
                      : 'This bill needs approval'}
              </p>
              <p className="text-[11px] text-amber-800">
                {approval?.status === 'approved' && !approval?.consumed_at
                  ? 'An approver has approved this bill. Confirm it to make it payable.'
                  : approval?.status === 'rejected'
                    ? 'Edit the bill to bring the price within tolerance, or cancel it.'
                    : 'The price is outside the allowed tolerance. The bill cannot be paid or have credit applied until it is approved and confirmed.'}
              </p>
              {approval?.status === 'approved' && !approval?.consumed_at && (
                <Button
                  type="button"
                  className="h-6 bg-core text-xs text-white"
                  disabled={releasing}
                  onClick={handleRelease}
                >
                  {releasing ? 'Confirming...' : 'Confirm bill'}
                </Button>
              )}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3 rounded-lg border border-gray-200 px-3 py-2 sm:grid-cols-5">
            <div>
              <p className="text-[10px] text-gray-500">Issued</p>
              <p className="text-xs text-gray-800">
                {bill.issued_at ? new Date(bill.issued_at).toLocaleDateString() : '—'}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-gray-500">Due</p>
              <p className="text-xs text-gray-800">
                {bill.due_date ? new Date(bill.due_date).toLocaleDateString() : '—'}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-gray-500">Total</p>
              <p className="text-xs font-medium text-gray-900">{money(bill.total)}</p>
            </div>
            <div>
              <p className="text-[10px] text-gray-500">Paid</p>
              <p className="text-xs text-gray-800">{money(bill.paid || 0)}</p>
            </div>
            {creditApplied > 0 && (
              <div>
                <p className="text-[10px] text-gray-500">Credit applied</p>
                <p className="text-xs text-gray-800">{money(creditApplied)}</p>
              </div>
            )}
            {unpayable > 0 && (
              <div>
                <p className="text-[10px] text-red-700">Not yet posted</p>
                <p className="text-xs font-medium text-red-700">{money(unpayable)}</p>
              </div>
            )}
            <div>
              <p className="text-[10px] text-gray-500">{unpayable > 0 ? 'Payable now' : 'Balance'}</p>
              <p className={`text-xs font-medium ${balance > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                {money(balance)}
              </p>
            </div>
          </div>

          <div className="space-y-1">
            <h2 className="text-xs font-semibold text-gray-800">Line items</h2>
            <div className="overflow-hidden rounded-lg border border-gray-200">
              <table className="w-full text-[11px]">
                <thead className="bg-gray-50 text-[10px] text-gray-600">
                  <tr>
                    <th className="px-2.5 py-1.5 text-left">Item</th>
                    <th className="px-2.5 py-1.5 text-right">Billed</th>
                    <th className="px-2.5 py-1.5 text-right">Received</th>
                    <th className="px-2.5 py-1.5 text-right">In quarantine</th>
                    <th className="px-2.5 py-1.5 text-right">Returned</th>
                    <th className="px-2.5 py-1.5 text-right">Unit price</th>
                    <th className="px-2.5 py-1.5 text-left">Tax</th>
                    <th className="px-2.5 py-1.5 text-right">Line total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {lineItems.map((line) => (
                    <tr key={line.id} className={line.is_unlisted ? 'bg-red-50/50' : ''}>
                      <td className="px-2.5 py-1 text-gray-800">
                        {line.description_snapshot || '—'}
                        {line.is_unlisted ? (
                          <>
                            <span className="ml-1.5 inline-flex rounded-sm bg-red-100 px-1 py-0.5 align-middle text-[9px] font-medium text-red-800">
                              Not in catalog · unpayable
                            </span>
                            {line.unlisted_note && (
                              <span className="mt-0.5 block text-[10px] text-gray-500">{line.unlisted_note}</span>
                            )}
                            {canLink && (
                              <button
                                type="button"
                                onClick={() => {
                                  setLinkTarget(line)
                                  setLinkOrderLine('')
                                }}
                                className="mt-0.5 block text-[10px] text-core hover:underline"
                              >
                                Link to order line
                              </button>
                            )}
                          </>
                        ) : (
                          <DeliveryChip line={line} />
                        )}
                      </td>
                      <td className="px-2.5 py-1 text-right text-gray-600">{line.quantity}</td>
                      <td className="px-2.5 py-1 text-right text-gray-600">
                        {line.is_unlisted ? '—' : line.received.toLocaleString()}
                      </td>
                      <td className="px-2.5 py-1 text-right text-gray-600">
                        {line.is_unlisted ? '—' : line.inQuarantine > 0 ? (
                          <span className="rounded-sm bg-amber-100 px-1 py-0.5 text-[10px] font-medium text-amber-800">
                            {line.inQuarantine.toLocaleString()}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-2.5 py-1 text-right text-gray-600">
                        {line.is_unlisted ? '—' : line.returned.toLocaleString()}
                      </td>
                      <td className="px-2.5 py-1 text-right text-gray-600">
                        {money(line.unit_price_snapshot)}
                      </td>
                      <td className="px-2.5 py-1 text-gray-600">
                        {line.tax_code
                          ? `${line.tax_info?.code || 'Tax'} (${Number(line.tax_rate || 0)}%) · ${formatTaxAmount(line.tax_amount)}`
                          : '—'}
                      </td>
                      <td className="px-2.5 py-1 text-right font-medium text-gray-800">
                        {money(line.line_total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-gray-200 text-[11px]">
                  <tr>
                    <td colSpan={7} className="px-2.5 py-1 text-right text-gray-500">Subtotal</td>
                    <td className="px-2.5 py-1 text-right text-gray-700">{money(bill.subtotal)}</td>
                  </tr>
                  {bill.tax_is_legacy ? (
                    <tr>
                      <td colSpan={7} className="px-2.5 py-1 text-right text-gray-500">
                        Tax
                        <span className="ml-1.5 rounded-sm bg-amber-100 px-1.5 py-0.5 text-[9px] font-medium text-amber-800">
                          Legacy tax
                        </span>
                      </td>
                      <td className="px-2.5 py-1 text-right text-gray-700">{money(bill.tax)}</td>
                    </tr>
                  ) : taxByCode.length > 0 ? (
                    taxByCode.map((row) => (
                      <tr key={row.key}>
                        <td colSpan={7} className="px-2.5 py-1 text-right text-gray-500">{row.label}</td>
                        <td className="px-2.5 py-1 text-right text-gray-700">{money(row.amount)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="px-2.5 py-1 text-right text-gray-500">Tax</td>
                      <td className="px-2.5 py-1 text-right text-gray-700">{money(0)}</td>
                    </tr>
                  )}
                </tfoot>
              </table>
            </div>
            {bill.notes && <p className="text-[11px] text-gray-500">Notes: {bill.notes}</p>}
          </div>

          {(appliedCredits.length > 0 || (creditOptions.length > 0 && balance > 0 && bill.effective_status !== 'cancelled' && !isPending)) && (
            <div className="space-y-1">
              <h2 className="text-xs font-semibold text-gray-800">Supplier credit</h2>
              {appliedCredits.length > 0 && (
                <div className="overflow-hidden rounded-lg border border-gray-200">
                  <table className="w-full text-[11px]">
                    <tbody className="divide-y divide-gray-100">
                      {appliedCredits.map((row) => (
                        <tr key={row.id}>
                          <td className="px-2.5 py-1.5">
                            <Link
                              href={`${creditsBase}/${row.credit?.id}`}
                              className="text-core hover:underline"
                            >
                              {row.credit?.credit_number || 'Credit'}
                            </Link>
                            {row.credit?.kind === 'debit_note' && (
                              <span className="ml-1.5 rounded-sm bg-amber-50 px-1.5 py-0.5 text-[10px] text-amber-800">
                                our debit note
                              </span>
                            )}
                          </td>
                          <td className="px-2.5 py-1.5 text-gray-500">
                            {new Date(row.created_at).toLocaleDateString()}
                          </td>
                          <td className="px-2.5 py-1.5 text-right text-gray-800">- {money(row.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {creditOptions.length > 0 && balance > 0 && bill.effective_status !== 'cancelled' && !isPending && (
                <div className="flex flex-wrap items-end gap-2 rounded-lg border border-gray-200 p-2.5">
                  <label className="block text-[10px] text-gray-500">
                    Apply a credit
                    <select
                      value={creditId}
                      onChange={(event) => {
                        const next = creditOptions.find((credit) => credit.id === event.target.value)
                        setCreditId(event.target.value)
                        setCreditAmount(next ? String(Math.min(Number(next.remaining_amount), balance)) : '')
                      }}
                      className="mt-1 block h-8 w-56 rounded-sm border border-gray-200 bg-white px-2 text-xs text-gray-800"
                    >
                      <option value="">Choose a credit...</option>
                      {creditOptions.map((credit) => (
                        <option key={credit.id} value={credit.id}>
                          {credit.credit_number} - {money(credit.remaining_amount)} left
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-[10px] text-gray-500">
                    Amount
                    <Input
                      type="number"
                      min="0"
                      step="any"
                      value={creditAmount}
                      onChange={(event) => setCreditAmount(event.target.value)}
                      className="mt-1 h-8 w-28 text-xs"
                    />
                  </label>
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 bg-core text-xs text-white hover:bg-core/90"
                    disabled={
                      applyingCredit ||
                      !pickedCredit ||
                      !(Number(creditAmount) > 0) ||
                      Number(creditAmount) > Math.min(Number(pickedCredit?.remaining_amount || 0), balance)
                    }
                    onClick={applyCredit}
                  >
                    {applyingCredit ? 'Applying...' : 'Apply'}
                  </Button>
                  {creditError && <p className="w-full text-[11px] text-red-600">{creditError}</p>}
                </div>
              )}
            </div>
          )}

          <div className="space-y-1">
            <h2 className="text-xs font-semibold text-gray-800">Payment history</h2>
            {payments.length === 0 ? (
              <p className="rounded-md border border-dashed border-gray-200 px-3 py-2 text-center text-[11px] text-gray-400">
                No payments recorded yet.
              </p>
            ) : (
              <div className="overflow-hidden rounded-lg border border-gray-200">
                <table className="w-full text-[11px]">
                  <thead className="bg-gray-50 text-[10px] text-gray-600">
                    <tr>
                      <th className="px-2.5 py-1.5 text-left">Date</th>
                      <th className="px-2.5 py-1.5 text-left">Method</th>
                      <th className="px-2.5 py-1.5 text-left">Reference</th>
                      <th className="px-2.5 py-1.5 text-right">Amount</th>
                      <th className="px-2.5 py-1.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {payments.map((payment) => (
                      <tr key={payment.id}>
                        <td className="px-2.5 py-1 text-gray-700">
                          {new Date(payment.paid_at).toLocaleDateString()}
                        </td>
                        <td className="px-2.5 py-1 text-gray-700">{methodLabel(payment.method)}</td>
                        <td className="px-2.5 py-1 text-gray-700">{payment.reference || '—'}</td>
                        <td className="px-2.5 py-1 text-right font-medium text-gray-800">
                          {money(payment.amount)}
                        </td>
                        <td className="px-2.5 py-1 text-right">
                          {payment.supplier_remittance && (
                            <button
                              type="button"
                              onClick={() => {
                                setPayCancelTarget(payment)
                                setPayCancelReason('')
                              }}
                              className="text-[10px] text-red-600 hover:underline"
                            >
                              Cancel payment
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {cancelledPayments.length > 0 && (
              <div className="mt-2 overflow-hidden rounded-lg border border-gray-200">
                <p className="bg-gray-50 px-2.5 py-1 text-[10px] font-medium text-gray-600">Cancelled payments</p>
                <table className="w-full text-[11px]">
                  <tbody className="divide-y divide-gray-100 text-gray-500">
                    {cancelledPayments.map((payment) => (
                      <tr key={payment.id}>
                        <td className="px-2.5 py-1">{new Date(payment.paid_at).toLocaleDateString()}</td>
                        <td className="px-2.5 py-1">{methodLabel(payment.method)}</td>
                        <td className="px-2.5 py-1">{payment.cancel_reason || '—'}</td>
                        <td className="px-2.5 py-1 text-right line-through">{money(payment.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {balance > 0 && bill.effective_status !== 'cancelled' && !isPending && (
            <form onSubmit={handleRecordPayment} className="space-y-2 rounded-lg border border-gray-200 p-3">
              <h2 className="text-xs font-semibold text-gray-800">Record a payment</h2>

              {paymentError && <p className="text-[11px] text-red-600">{paymentError}</p>}

              <div className="grid grid-cols-2 gap-2">
                <label className="block text-[11px] font-medium text-gray-700">
                  Amount <span className="text-red-500">*</span>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    max={balance}
                    value={paymentAmount}
                    onChange={(event) => setPaymentAmount(event.target.value)}
                    className="mt-0.5 h-7 w-full text-xs"
                  />
                  <span className="mt-0.5 block text-[10px] font-normal text-gray-400">
                    Payable now: {money(balance)} (a part-payment is fine)
                  </span>
                </label>

                <label className="block text-[11px] font-medium text-gray-700">
                  Date
                  <Input
                    type="date"
                    value={paymentDate}
                    onChange={(event) => setPaymentDate(event.target.value)}
                    className="mt-0.5 h-7 w-full text-xs"
                  />
                </label>

                <PaymentMethodSelect
                  value={paymentMethod}
                  onChange={(value) => {
                    setPaymentMethod(value)
                    setPaymentAccount('')
                  }}
                />

                <label className="block text-[11px] font-medium text-gray-700">
                  Reference
                  <Input
                    value={paymentReference}
                    onChange={(event) => setPaymentReference(event.target.value)}
                    placeholder="Transfer ID, cheque no."
                    className="mt-0.5 h-7 w-full text-xs"
                  />
                </label>

                <PaymentAccountFields
                  className="col-span-2"
                  branchId={branchId}
                  setup={paymentSetup}
                  method={paymentMethod}
                  account={paymentAccount}
                  onAccount={setPaymentAccount}
                  note={paymentNote}
                  onNote={setPaymentNote}
                  amount={paymentAmount}
                />
              </div>

              <Button type="submit" className="h-6 bg-core text-xs text-white" disabled={recordingPayment}>
                {recordingPayment ? 'Recording...' : 'Record payment'}
              </Button>
            </form>
          )}
        </section>
      </div>

      <AlertDialog open={!!linkTarget} onOpenChange={(open) => !open && !linking && setLinkTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">Link to an order line</AlertDialogTitle>
            <AlertDialogDescription className="text-xs">
              {linkTarget ? `${linkTarget.quantity} × ${linkTarget.description_snapshot}. ` : ''}
              Do this once the product exists and purchasing has added it to the order. The amount then becomes
              payable. The same checks as billing apply: quantity left on the order line, goods received, and the
              price tolerance.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <select
            value={linkOrderLine}
            onChange={(event) => setLinkOrderLine(event.target.value)}
            className="h-8 w-full rounded-sm border border-gray-200 bg-white px-2 text-xs text-gray-800"
          >
            <option value="">Choose the order line...</option>
            {orderLines.map((line) => (
              <option key={line.id} value={line.id}>
                {(orderLineNames[line.variant]?.display || 'Item') + ' · ordered ' + line.quantity_ordered + ' · billed ' + line.quantity_billed}
              </option>
            ))}
          </select>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-7 text-xs" disabled={linking}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="h-7 bg-core text-xs text-white hover:bg-core/90"
              disabled={linking || !linkOrderLine}
              onClick={(event) => {
                event.preventDefault()
                handleLink()
              }}
            >
              {linking ? 'Linking...' : 'Link line'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!payCancelTarget} onOpenChange={(open) => !open && !payCancelling && setPayCancelTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">Cancel this payment?</AlertDialogTitle>
            <AlertDialogDescription className="text-xs">
              {payCancelTarget ? `${money(payCancelTarget.amount)} paid on ${new Date(payCancelTarget.paid_at).toLocaleDateString()}. ` : ''}
              The bill becomes payable again and the payment is reversed in the accounts. The payment stays on record as
              cancelled. If one payment was split across several bills, it is cancelled for all of them.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <label className="block text-[11px] font-medium text-gray-700">
            Reason (required)
            <Input
              value={payCancelReason}
              onChange={(event) => setPayCancelReason(event.target.value)}
              className="mt-0.5 h-8 w-full text-xs"
            />
          </label>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-7 text-xs" disabled={payCancelling}>Keep payment</AlertDialogCancel>
            <AlertDialogAction
              className="h-7 bg-red-600 text-xs text-white"
              disabled={payCancelling || !payCancelReason.trim()}
              onClick={(event) => {
                event.preventDefault()
                handleCancelPayment()
              }}
            >
              {payCancelling ? 'Cancelling...' : 'Cancel payment'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">Cancel this bill?</AlertDialogTitle>
            <AlertDialogDescription className="text-xs">
              {bill.bill_number} will be cancelled and its quantities become billable again on the
              purchase order. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-7 text-xs">Keep bill</AlertDialogCancel>
            <AlertDialogAction className="h-7 bg-red-600 text-xs text-white" onClick={handleCancel}>
              Cancel bill
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}