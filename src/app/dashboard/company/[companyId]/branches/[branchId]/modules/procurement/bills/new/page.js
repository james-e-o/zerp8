'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { X, Upload, FileText, Maximize2, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import { calcTax, useMoney, usePurchaseTaxCodes } from '@/components/modules/procurement/supplier-credit-shared'
import {
  usePurchaseOrdersForBilling,
  useReceiptsForPurchaseOrder,
  usePoPurchaseBalance,
  useVariantNames,
} from '@/components/modules/procurement/purchase-catalog'
// ASSUMPTION: adjust this path to wherever company-files.js is placed.
import {
  ACCEPTED_FILE_TYPES,
  fileKindLabel,
  formatFileSize,
  isImage,
  isPdf,
  isPreviewable,
  useStagedFiles,
} from '@/components/company-files'
// ASSUMPTION: same folder as company-files.js.
import { AttachmentList } from '@/components/company-file-uploader'

const getEntryStatus = (entry) => {
  if (entry.uploading) return { label: 'Uploading...', dot: 'bg-amber-400', text: 'text-amber-600' }
  if (entry.error) return { label: entry.error, dot: 'bg-red-500', text: 'text-red-600' }
  if (entry.url) return { label: 'Uploaded', dot: 'bg-emerald-500', text: 'text-emerald-600' }
  return { label: 'Pending', dot: 'bg-gray-300', text: 'text-gray-500' }
}

// Local preview of a selected file, independent of whether the upload to
// storage has finished. The object URL is revoked on cleanup so previews
// don't leak memory as files are added/removed.
function useObjectUrl(file) {
  const [url, setUrl] = useState(null)

  useEffect(() => {
    if (!file) {
      setUrl(null)
      return undefined
    }
    const objectUrl = URL.createObjectURL(file)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [file])

  return url
}

// Images and PDFs preview inline; anything else (Word documents) can't be
// rendered by the browser, so it shows a file card instead.
function FileMedia({ file }) {
  const url = useObjectUrl(file)

  if (isPdf(file)) {
    if (!url) return null
    return <iframe src={url} title={file.name} className="h-full w-full border-0" />
  }
  if (isImage(file)) {
    if (!url) return null
    return <img src={url} alt={file.name} className="h-full w-full object-contain" />
  }
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-gray-500">
      <FileText className="h-8 w-8" />
      <span className="break-all text-xs text-gray-700">{file.name}</span>
      <span className="text-[11px]">
        {fileKindLabel(file)} · {formatFileSize(file.size)} · no preview available
      </span>
    </div>
  )
}

// A Bill always starts from a Purchase Order — never a Receipt. Whether
// a Receipt exists yet for that PO is informational only (shown once a
// PO is picked), because real supplier terms sometimes require a bill,
// and even a payment, BEFORE anything has been received (a deposit).
// Quantity/price matching against what's actually been received only
// kicks in per line, via create_purchase_bill on the backend, driven
// by this branch's Purchase Settings (bills_matching_mode etc) — this
// form doesn't duplicate that policy, it just shows the same numbers
// the backend will check against and surfaces whatever it reports back.
//
// Goods that arrived but are not on the order (excess / unexpected items)
// never change the purchase order. Once someone accepts them in Quarantine
// they appear here under "Accepted extras" and can be billed. While they
// are still held they are not billable; a notice says so.
//
// Items the supplier charged for that are NOT in the product catalog go on the
// same bill as flagged lines ("Items not in the catalog": name, quantity, price
// and a compulsory note). They count in the bill's total so it matches the
// supplier's invoice, but they cannot be paid until the product exists and
// purchasing has put it on the order (the bill page links the line then).
//
// Estimated cost prices are NOT changed from this page. Only Products >
// Pricing > Cost estimates does that.
//
// Real order goods are billable up to the ordered quantity whether or not
// they have arrived or are sitting in quarantine; the form flags which.
//
// Attachments: files are picked and previewed locally, then uploaded
// together AFTER the bill is created (there's no bill id to file them
// under before that) via the shared useStagedFiles() hook - they go to
// the company-documents bucket and are recorded in file_attachments.
// If a file fails to upload the bill is still saved, and you land on
// its page, where more files can be added.
//
// Layout (desktop): header inputs fixed at the top; below them the page
// is split into a fixed left panel (F4-proportioned supplier-invoice
// upload/preview) and a right column that is the ONLY scrollable region
// (PO balance, line items, then subtotal/tax/total and notes).
// Layout (mobile): everything stacks and the form scrolls as one page.
// On mobile the large file preview is hidden; only the file name/status
// row and the thumbnail strip are shown.

// A purchase tax code picker for one bill line. "No tax" is a real choice; a line the user
// has not touched follows the branch's default purchase tax code (when one is set).
function TaxSelect({ value, onChange, taxCodes, disabled }) {
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger className="h-7 w-32 text-xs">
        <SelectValue placeholder="No tax" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="none">No tax</SelectItem>
        {taxCodes.map((code) => (
          <SelectItem key={code.id} value={code.id}>
            {code.code} · {Number(code.rate)}%
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export default function BillForm() {
  const router = useRouter()
  const { u, companyId, branchId } = useParams()
  const searchParams = useSearchParams()
  const draftParam = searchParams.get('draft') // open an existing draft: .../bills/new?draft=<id>
  const base = `/dashboard/company/${companyId}/branches/${branchId}/modules/procurement/bills`
  const money = useMoney()

  const [purchaseOrderId, setPurchaseOrderId] = useState('')
  const [receiptId, setReceiptId] = useState('') // optional, informational
  const [supplierReference, setSupplierReference] = useState('')
  const [billDate, setBillDate] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [taxChoice, setTaxChoice] = useState({}) // { [line key]: tax code id | 'none' }; no entry = the branch's default purchase code
  const [notes, setNotes] = useState('')
  const [lineQuantities, setLineQuantities] = useState({}) // { [poLineItemId]: quantity }
  const [linePrices, setLinePrices] = useState({}) // { [poLineItemId]: billing price (blank = use estimated) }
  const [selectedLines, setSelectedLines] = useState({}) // { [poLineItemId]: true } - lines included in this bill
  const [selectedExtras, setSelectedExtras] = useState({}) // { [holdId]: true }
  const [extraQuantities, setExtraQuantities] = useState({}) // { [holdId]: quantity }
  const [extraPrices, setExtraPrices] = useState({}) // { [holdId]: price (blank = receipt cost) }
  const [holds, setHolds] = useState([]) // receipt holds on the selected PO
  const [unlistedItems, setUnlistedItems] = useState([]) // [{ key, name, quantity, price, note }] items not in the catalog
  const [saving, setSaving] = useState(false)
  // Purchase Settings > Supplier Bills: whether this branch makes the supplier's invoice number compulsory.
  const [requireInvoiceNumber, setRequireInvoiceNumber] = useState(false)
  // What this supplier holds for us in advance (an overpayment kept as credit).
  // The bill can use it when it is saved.
  const [advanceAvailable, setAdvanceAvailable] = useState(0)
  const [useAdvance, setUseAdvance] = useState(true)
  const [submitError, setSubmitErrorState] = useState('')
  // Every error shown inline is also shown as a toast.
  const setSubmitError = (message) => {
    setSubmitErrorState(message)
    if (message) toast.error(message)
  }
  const [fileError, setFileError] = useState('')
  const [draftId, setDraftId] = useState(draftParam || '')
  const [draftLoading, setDraftLoading] = useState(Boolean(draftParam))
  const [draftFilesKey, setDraftFilesKey] = useState(0)
  // The loaded draft's saved values, waiting until the purchase orders list
  // has loaded so the PO, its lines, quantities and prices can all be put
  // back together in one step. null once applied (or when there's no draft).
  const [pendingDraft, setPendingDraft] = useState(null)
  const totalsRef = useRef(null) // the subtotal / tax / total box, scrolled into view for a new bill
  const scrollToTotalsRef = useRef(false)
  const [reviewOpen, setReviewOpen] = useState(false) // "review before saving" dialog
  const [notice, setNotice] = useState(null) // { title, lines, redirectTo } shown after saving

  // { id, file, uploading, url, error } per picked file; nothing is sent
  // to storage until the bill itself has been saved.
  const {
    files: attachments,
    addFiles,
    removeFile: removeAttachment,
    uploadAll,
  } = useStagedFiles()

  const [activeFile, setActiveFile] = useState(null)
  const [previewOpen, setPreviewOpen] = useState(false)

  const {
    orders,
    loading: ordersLoading,
    error: ordersError,
  } = usePurchaseOrdersForBilling(branchId)
  const { receipts, loading: receiptsLoading } = useReceiptsForPurchaseOrder(purchaseOrderId)
  const { balance, loading: balanceLoading } = usePoPurchaseBalance(purchaseOrderId)
  // Tax codes this bill may use (purchase side, valid on the bill date). Tax is chosen per line.
  const { taxCodes } = usePurchaseTaxCodes(branchId, billDate)
  const defaultTaxId = taxCodes.find((code) => code.is_default_input)?.id || 'none'
  const taxChoiceFor = (key) => taxChoice[key] ?? defaultTaxId
  const taxCodeFor = (key) => {
    const choice = taxChoice[key] ?? defaultTaxId
    return choice === 'none' ? null : taxCodes.find((code) => code.id === choice) || null
  }
  const setTaxFor = (key, value) => setTaxChoice((prev) => ({ ...prev, [key]: value }))

  const selectedOrder = orders.find((order) => order.id === purchaseOrderId)
  const poLineItems = selectedOrder?.purchase_order_line_items || []
  const advanceSupplierId = selectedOrder?.supplier?.id

  useEffect(() => {
    let cancelled = false
    async function loadBillRules() {
      const { data, error } = await supabase
        .from('purchase_settings')
        .select('branch, require_supplier_invoice_number')
        .eq('company', companyId)
        .or(`branch.eq.${branchId},branch.is.null`)
      if (cancelled || error) return
      // The branch's own row wins over the company-wide one.
      const row = (data || []).find((r) => r.branch === branchId) || (data || []).find((r) => r.branch == null)
      setRequireInvoiceNumber(row?.require_supplier_invoice_number === true)
    }
    if (companyId && branchId) loadBillRules()
    return () => {
      cancelled = true
    }
  }, [companyId, branchId])

  useEffect(() => {
    let cancelled = false
    async function loadAdvance() {
      if (!advanceSupplierId || !branchId) {
        setAdvanceAvailable(0)
        return
      }
      const { data, error } = await supabase.rpc('supplier_payment_position', {
        p_branch: branchId,
        p_supplier: advanceSupplierId,
      })
      if (cancelled) return
      if (error) {
        // Not blocking: the bill can still be saved without the advance.
        console.error('Could not load the supplier advance:', error)
        setAdvanceAvailable(0)
        return
      }
      setAdvanceAvailable(Number(data?.advance || 0))
    }
    loadAdvance()
    return () => {
      cancelled = true
    }
  }, [advanceSupplierId, branchId])

  // Everything held or accepted from receipts on this order. Used for the
  // accepted-extras section, the held-goods notice, and to tell "in
  // quarantine" apart from "not delivered yet" on real order lines.
  useEffect(() => {
    let cancelled = false
    setHolds([])
    if (!purchaseOrderId) return undefined

    async function loadHolds() {
      const { data, error } = await supabase
        .from('quarantine_holds')
        .select(
          'id, hold_type, status, quantity, quantity_billed, variant, purchase_order_line_item, purchase_receipt_line_items(unit_cost_snapshot)'
        )
        .eq('purchase_order', purchaseOrderId)
      if (cancelled) return
      if (error) {
        // Not fatal: the bill still works for the order's own lines.
        console.error('Could not load receipt holds:', error)
        return
      }
      setHolds(data || [])
    }

    loadHolds()
    return () => {
      cancelled = true
    }
  }, [purchaseOrderId])

  const { names: variantNames } = useVariantNames([
    ...poLineItems.map((line) => line.variant),
    ...holds.map((hold) => hold.variant),
  ])

  // Goods that are on the order and sitting in quarantine, per order line.
  const quarantinedByLine = useMemo(() => {
    const map = {}
    holds.forEach((hold) => {
      if (hold.hold_type === 'normal' && ['awaiting_review', 'damaged'].includes(hold.status) && hold.purchase_order_line_item) {
        map[hold.purchase_order_line_item] = (map[hold.purchase_order_line_item] || 0) + Number(hold.quantity || 0)
      }
    })
    return map
  }, [holds])

  // Accepted excess / unexpected goods that can still be billed.
  const extraLines = useMemo(
    () =>
      holds
        .filter(
          (hold) =>
            (hold.hold_type === 'excess' || hold.hold_type === 'wrong_item') &&
            hold.status === 'accepted' &&
            Number(hold.quantity || 0) - Number(hold.quantity_billed || 0) > 0
        )
        .map((hold) => {
          const billable = Number(hold.quantity || 0) - Number(hold.quantity_billed || 0)
          const isSelected = Boolean(selectedExtras[hold.id])
          const quantity = Number(extraQuantities[hold.id] || 0)
          const priceRaw = extraPrices[hold.id]
          const receiptCost = Number(hold.purchase_receipt_line_items?.unit_cost_snapshot || 0)
          const hasPrice = priceRaw !== undefined && priceRaw !== ''
          const unitPrice = hasPrice ? Number(priceRaw) : receiptCost
          const lineTotal = isSelected ? quantity * unitPrice : 0
          const taxCode = taxCodeFor(hold.id)
          return {
            ...hold,
            billable,
            isSelected,
            quantity,
            receiptCost,
            unitPrice,
            overLimit: isSelected && quantity > billable,
            displayName: variantNames[hold.variant]?.display || '',
            lineTotal,
            taxCode,
            taxAmount: calcTax(lineTotal, taxCode?.rate),
          }
        }),
    [holds, selectedExtras, extraQuantities, extraPrices, variantNames, taxChoice, taxCodes]
  )

  // Extras still held in quarantine: received, but not billable yet.
  const heldExtras = holds.filter(
    (hold) =>
      (hold.hold_type === 'excess' || hold.hold_type === 'wrong_item') &&
      ['awaiting_review', 'damaged'].includes(hold.status)
  )

  // The user picked a different Purchase Order: start the per-PO state fresh,
  // so stale quantities/prices from a previously-selected order never leak
  // into this one. (This used to be an effect on purchaseOrderId, which also
  // fired while a draft was being restored and had to be worked around; doing
  // it here means it only ever runs for a real user change.)
  const handlePurchaseOrderChange = (value) => {
    // The PO is required and can't be cleared by the user, so an empty value
    // here is never a real choice. (Radix Select can report '' when its value
    // is set programmatically before its options exist; ignoring it stops a
    // restored draft from being wiped.)
    if (!value) return
    setPurchaseOrderId(value)
    setReceiptId('')
    setLinePrices({})
    setSelectedExtras({})
    setExtraQuantities({})
    setExtraPrices({})
    setUnlistedItems([])
    setTaxChoice({})

    // A new bill starts with every line that can still be billed selected, at
    // its full remaining quantity (ordered minus already billed). The user
    // unticks or lowers whatever this supplier invoice doesn't cover.
    const order = orders.find((candidate) => candidate.id === value)
    const nextSelected = {}
    const nextQuantities = {}
    ;(order?.purchase_order_line_items || []).forEach((line) => {
      const remaining = Math.max(
        Number(line.quantity_ordered || 0) - Number(line.quantity_billed || 0),
        0
      )
      if (remaining > 0) {
        nextSelected[line.id] = true
        nextQuantities[line.id] = String(remaining)
      }
    })
    setSelectedLines(nextSelected)
    setLineQuantities(nextQuantities)
    scrollToTotalsRef.current = true
  }

  // Load the draft being continued (if any). The simple header fields are
  // put back right away; the PO selection and its lines are applied by the
  // effect below, once the purchase orders list is available.
  useEffect(() => {
    if (!draftParam) return undefined
    let cancelled = false

    async function loadDraft() {
      const { data, error } = await supabase
        .from('purchase_bill_drafts')
        .select('id, payload')
        .eq('id', draftParam)
        .eq('branch', branchId)
        .maybeSingle()

      if (cancelled) return
      if (error || !data) {
        console.error('Could not load the draft:', error)
        setSubmitError(error?.message || 'That draft could not be found.')
        setDraftLoading(false)
        return
      }

      const payload = data.payload || {}
      setSupplierReference(payload.supplierReference || '')
      setBillDate(payload.billDate || '')
      setDueDate(payload.dueDate || '')
      setTaxChoice(payload.taxChoice || {})
      if (Number(payload.tax || 0) > 0) {
        toast.warning(
          'This draft had a typed tax amount, which bills no longer use. Choose a tax code on each line instead.'
        )
      }
      setNotes(payload.notes || '')
      setPendingDraft(payload)
      setDraftLoading(false)
    }

    loadDraft()
    return () => {
      cancelled = true
    }
  }, [draftParam, branchId])

  // Put the draft's Purchase Order, receipt, line selection, quantities and
  // prices back — all in one go, and only when BOTH the draft and the orders
  // list are ready, so it doesn't matter which one finishes loading first
  // (or whether you arrived by clicking a link or by reloading the page).
  useEffect(() => {
    if (!pendingDraft || ordersLoading) return

    const wanted = pendingDraft.purchaseOrderId
    if (!wanted) {
      setPendingDraft(null)
      return
    }

    // The list hasn't actually arrived yet (nothing in it, no error): keep waiting.
    if (orders.length === 0 && !ordersError) return

    if (!orders.some((order) => order.id === wanted)) {
      setPendingDraft(null)
      setSubmitError(
        'The purchase order on this draft is no longer available (it may have been cancelled). Pick another one to continue.'
      )
      return
    }

    setPurchaseOrderId(wanted)
    setReceiptId(pendingDraft.receiptId || '')
    setLineQuantities(pendingDraft.lineQuantities || {})
    setLinePrices(pendingDraft.linePrices || {})
    setSelectedLines(pendingDraft.selectedLines || {})
    setSelectedExtras(pendingDraft.selectedExtras || {})
    setExtraQuantities(pendingDraft.extraQuantities || {})
    setExtraPrices(pendingDraft.extraPrices || {})
    setUnlistedItems(
      (Array.isArray(pendingDraft.unlistedItems) ? pendingDraft.unlistedItems : []).map((item, index) => ({
        key: item.key || `unlisted-restored-${index}-${Date.now()}`,
        name: item.name ?? '',
        quantity: item.quantity ?? '',
        price: item.price ?? '',
        note: item.note ?? '',
      }))
    )
    setPendingDraft(null)
  }, [pendingDraft, orders, ordersLoading, ordersError])

  // Only SELECTED lines are part of this bill. Per line, the price used is
  // the Billing price if one was entered, otherwise the Estimated price from
  // the Purchase Order.
  const billableLines = useMemo(
    () =>
      poLineItems.map((line) => {
        const isSelected = Boolean(selectedLines[line.id])
        const quantity = Number(lineQuantities[line.id] || 0)
        const billingRaw = linePrices[line.id]
        const hasBillingPrice = billingRaw !== undefined && billingRaw !== ''
        const unitPrice = hasBillingPrice
          ? Number(billingRaw)
          : Number(line.unit_cost_snapshot || 0)

        // What can still be billed on this line: ordered minus what earlier
        // (non-cancelled) bills already cover. Billing more than that is
        // never allowed.
        const billable = Math.max(
          Number(line.quantity_ordered || 0) - Number(line.quantity_billed || 0),
          0
        )
        const fullyBilled = billable === 0
        const overLimit = isSelected && quantity > billable
        const lineTotal = isSelected ? quantity * unitPrice : 0
        const taxCode = taxCodeFor(line.id)

        // Paying ahead of delivery is allowed, but flagged: how much of this
        // bill's quantity is NOT yet covered by received goods.
        const billedAfter = Number(line.quantity_billed || 0) + quantity
        const aheadOfReceipts = isSelected
          ? Math.max(billedAfter - Number(line.quantity_received || 0), 0)
          : 0

        return {
          ...line,
          isSelected,
          hasBillingPrice,
          quantity,
          unitPrice,
          billable,
          fullyBilled,
          overLimit,
          aheadOfReceipts: Math.min(aheadOfReceipts, quantity),
          aheadInQuarantine: Math.min(
            Math.min(aheadOfReceipts, quantity),
            quarantinedByLine[line.id] || 0
          ),
          displayName: variantNames[line.variant]?.display || '',
          lineTotal,
          taxCode,
          taxAmount: calcTax(lineTotal, taxCode?.rate),
        }
      }),
    [poLineItems, lineQuantities, linePrices, selectedLines, variantNames, quarantinedByLine, taxChoice, taxCodes]
  )

  // After a purchase order is picked on a NEW bill, scroll down to the totals
  // so the bill's total is visible straight away. (Opening a draft restores
  // its own state and doesn't come through here.)
  useEffect(() => {
    if (!scrollToTotalsRef.current || billableLines.length === 0) return
    scrollToTotalsRef.current = false
    setTimeout(() => {
      totalsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }, 150)
  }, [billableLines.length, purchaseOrderId])

  const hasOverLimit = billableLines.some((line) => line.overLimit) || extraLines.some((line) => line.overLimit)
  const linesAheadOfReceipts = billableLines.filter((line) => line.aheadOfReceipts > 0)

  // Lines whose billing price differs from the Purchase Order's estimated
  // price, with the exact difference in money and in percent of the PO price.
  const priceDifferences = useMemo(
    () =>
      billableLines
        .filter((line) => line.isSelected && line.quantity > 0)
        .map((line) => {
          const estimated = Number(line.unit_cost_snapshot || 0)
          const billed = Number(line.unitPrice || 0)
          const difference = billed - estimated
          return {
            id: line.id,
            variant: line.variant,
            name: line.displayName || 'Item',
            currency: line.cost_currency || null,
            estimated,
            billed,
            difference,
            percent: estimated > 0 ? (difference / estimated) * 100 : null,
          }
        })
        .filter((row) => Math.abs(row.difference) > 0.000001),
    [billableLines]
  )
  const selectedExtraLines = extraLines.filter((line) => line.isSelected && line.quantity > 0)

  // Items that are not in the catalog: only rows that have been started count.
  const unlistedRows = unlistedItems.map((item) => {
    const name = item.name ?? ''
    const quantityValue = item.quantity ?? ''
    const priceValue = item.price ?? ''
    const note = item.note ?? ''
    const quantity = Number(quantityValue || 0)
    const price = Number(priceValue || 0)
    const lineTotal = quantity * price
    const taxCode = taxCodeFor(item.key)
    return {
      ...item,
      key: item.key,
      name,
      quantity: quantityValue,
      price: priceValue,
      note,
      quantityNumber: quantity,
      priceNumber: price,
      lineTotal,
      taxCode,
      taxAmount: calcTax(lineTotal, taxCode?.rate),
    }
  })
  const unlistedTotal = unlistedRows.reduce((sum, item) => sum + item.lineTotal, 0)
  const unlistedTax = unlistedRows.reduce((sum, item) => sum + item.taxAmount, 0)
  // What the supplier charges for these items, tax included. Not posted until they are linked to the order.
  const unlistedGross = unlistedTotal + unlistedTax
  const addUnlisted = () =>
    setUnlistedItems((prev) => [
      ...prev,
      { key: `unlisted-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name: '', quantity: '', price: '', note: '' },
    ])
  const updateUnlisted = (key, patch) =>
    setUnlistedItems((prev) => prev.map((item) => (item.key === key ? { ...item, ...patch } : item)))
  const removeUnlisted = (key) => setUnlistedItems((prev) => prev.filter((item) => item.key !== key))
  const unlistedProblem = () => {
    for (const item of unlistedRows) {
      const label = item.name.trim() || 'An item that is not in the catalog'
      if (!item.name.trim()) return 'Enter the name of every item that is not in the catalog.'
      if (!(item.quantityNumber > 0)) return `${label}: enter the quantity.`
      if (item.price === '' || !(item.priceNumber >= 0)) return `${label}: enter the price.`
      if (item.note.trim().length < 10) return `${label}: explain why it is not in the catalog (at least 10 characters).`
    }
    return ''
  }

  const needsReview =
    priceDifferences.length > 0 ||
    linesAheadOfReceipts.length > 0 ||
    selectedExtraLines.length > 0 ||
    unlistedRows.length > 0

  const subtotal =
    billableLines.reduce((sum, line) => sum + line.lineTotal, 0) +
    extraLines.reduce((sum, line) => sum + line.lineTotal, 0) +
    unlistedTotal
  // Tax is worked out per line from its tax code. The server repeats the same sum when it saves.
  const taxRows = [...billableLines, ...extraLines, ...unlistedRows].filter((line) => line.taxCode && line.taxAmount > 0)
  const taxTotal = Math.round(taxRows.reduce((sum, line) => sum + line.taxAmount, 0) * 100) / 100
  const taxByCode = Object.values(
    taxRows.reduce((groups, line) => {
      const id = line.taxCode.id
      groups[id] = groups[id] || { id, label: `${line.taxCode.code} (${Number(line.taxCode.rate)}%)`, amount: 0 }
      groups[id].amount += line.taxAmount
      return groups
    }, {})
  ).map((row) => ({ ...row, amount: Math.round(row.amount * 100) / 100 }))
  const total = subtotal + taxTotal
  // How much of this bill the supplier's advance would cover when it is saved.
  // Items not in the catalog are unpayable, so they are left out.
  const payableTotal = Math.max(total - unlistedGross, 0)
  const advanceCovered = useAdvance ? Math.min(advanceAvailable, payableTotal) : 0
  const leftToPay = Math.max(payableTotal - advanceCovered, 0)
  const hasAnySelected =
    billableLines.some((line) => line.isSelected) ||
    extraLines.some((line) => line.isSelected) ||
    unlistedRows.length > 0
  const hasAnyQuantity =
    billableLines.some((line) => line.isSelected && line.quantity > 0) ||
    extraLines.some((line) => line.isSelected && line.quantity > 0) ||
    unlistedRows.some((item) => item.quantityNumber > 0)
  const selectableLines = billableLines.filter((line) => !line.fullyBilled)
  const allLinesSelected =
    selectableLines.length > 0 && selectableLines.every((line) => line.isSelected)

  // Selecting a line pre-fills its quantity with what's still unbilled on
  // the PO (ordered - billed so far) so the total updates immediately;
  // the quantity stays editable for partial bills.
  const toggleLine = (line, checked) => {
    setSelectedLines((prev) => ({ ...prev, [line.id]: checked }))
    if (checked) {
      setLineQuantities((prev) => {
        if (prev[line.id] !== undefined && prev[line.id] !== '') return prev
        const remaining = Math.max(
          Number(line.quantity_ordered || 0) - Number(line.quantity_billed || 0),
          0
        )
        return { ...prev, [line.id]: String(remaining) }
      })
    }
  }

  const toggleExtra = (hold, checked) => {
    setSelectedExtras((prev) => ({ ...prev, [hold.id]: checked }))
    if (checked) {
      setExtraQuantities((prev) =>
        prev[hold.id] !== undefined && prev[hold.id] !== '' ? prev : { ...prev, [hold.id]: String(hold.billable) }
      )
    }
  }

  // Lines already billed in full can't be selected, so "select all" skips them.
  const isFullyBilled = (line) =>
    Number(line.quantity_ordered || 0) - Number(line.quantity_billed || 0) <= 0

  const toggleAllLines = (checked) => {
    poLineItems.filter((line) => !isFullyBilled(line)).forEach((line) => toggleLine(line, checked))
  }

  const hasAttachments = attachments.length > 0
  const activeEntry =
    attachments.find((item) => item.file === activeFile) || attachments[0] || null
  const activeStatus = activeEntry ? getEntryStatus(activeEntry) : null

  const handleFilesSelected = (event) => {
    const { accepted, rejected } = addFiles(event.target.files)
    setFileError(rejected.join('\n'))
    // Show the first newly-added file large; the rest sit in the thumbnail strip.
    if (accepted.length) setActiveFile(accepted[0])
    event.target.value = ''
  }

  // Save as Draft: the whole form goes into purchase_bill_drafts as jsonb,
  // and any NEW files are uploaded and filed under the draft. Files already
  // uploaded on an earlier save are never sent again (the staged list marks
  // them uploaded, and a reopened draft lists them from file_attachments).
  // Nothing here touches real bills or quantity_billed.
  const handleSaveDraft = async (event) => {
    event.preventDefault()
    setSubmitError('')

    if (!purchaseOrderId) {
      setSubmitError('Select a Purchase Order first.')
      return
    }
    if (!hasAnySelected) {
      setSubmitError('Select at least one line item to save this draft.')
      return
    }
    if (hasOverLimit) {
      setSubmitError('One or more lines are billed for more than what is still left to bill. Fix the lines shown in red.')
      return
    }

    setSaving(true)

    const payload = {
      purchaseOrderId,
      receiptId,
      supplierReference,
      billDate,
      dueDate,
      taxChoice,
      notes,
      selectedLines,
      lineQuantities,
      linePrices,
      selectedExtras,
      extraQuantities,
      extraPrices,
      unlistedItems,
    }
    const title = [selectedOrder?.order_number, selectedOrder?.supplier?.name, supplierReference]
      .filter(Boolean)
      .join(' · ')

    let id = draftId
    if (id) {
      const { error } = await supabase
        .from('purchase_bill_drafts')
        .update({ title, payload })
        .eq('id', id)
      if (error) {
        setSaving(false)
        setSubmitError(error.message || 'Could not save this draft.')
        return
      }
    } else {
      const { data, error } = await supabase
        .from('purchase_bill_drafts')
        .insert({ company: companyId, branch: branchId, title, payload })
        .select('id')
        .single()
      if (error) {
        setSaving(false)
        setSubmitError(error.message || 'Could not save this draft.')
        return
      }
      id = data.id
      setDraftId(id)
    }

    let failedUploads = []
    if (attachments.length > 0) {
      const results = await uploadAll({
        companyId,
        branchId,
        moduleKey: 'purchases-bills',
        entityType: 'purchase_bill_draft',
        entityId: id,
      })
      failedUploads = results.filter((result) => !result.ok)
    }

    setSaving(false)
    setDraftFilesKey((key) => key + 1)

    if (failedUploads.length > 0) {
      setSubmitError(
        `The draft was saved, but ${failedUploads.length} file(s) could not be uploaded: ` +
          failedUploads.map((result) => `${result.file.name} (${result.error})`).join(', ') +
          '. Press Save as Draft again to retry them.'
      )
      return
    }

    toast.success('Draft saved.')
    router.push(base)
  }

  // Checks that must pass before anything is saved. Returns the message to
  // show, or '' when the bill is fine to save.
  const validateBill = () => {
    if (!purchaseOrderId) return 'Select a Purchase Order to bill against.'
    if (requireInvoiceNumber && !supplierReference.trim()) return "Enter the supplier's invoice number. This branch requires it (Purchase Settings > Supplier Bills)."
    if (!hasAnySelected) return 'Select at least one line item to bill.'
    if (!hasAnyQuantity) return 'Enter a quantity against at least one selected line item.'
    if (hasOverLimit) {
      return 'One or more lines are billed for more than what is still left to bill. Fix the lines shown in red.'
    }
    return unlistedProblem()
  }

  // Save Bill button: if anything differs from the Purchase Order (price) or
  // is being billed ahead of delivery, show the review dialog first; the
  // bill is only saved once the user confirms there.
  const handleSaveClick = (event) => {
    event.preventDefault()
    setSubmitError('')
    const problem = validateBill()
    if (problem) {
      setSubmitError(problem)
      return
    }
    if (needsReview) {
      setReviewOpen(true)
      return
    }
    handleSubmit(event, 'unpaid')
  }

  const handleSubmit = async (event, submitStatus) => {
    event?.preventDefault?.()
    setSubmitError('')

    const problem = validateBill()
    if (problem) {
      setSubmitError(problem)
      return
    }

    setSaving(true)

    const lineItems = billableLines
      .filter((line) => line.isSelected && line.quantity > 0)
      .map((line) => ({
        purchase_order_line_item: line.id,
        variant: line.variant,
        description_snapshot:
          line.displayName || line.product_variants?.variant_label || line.product_variants?.sku || '',
        quantity: line.quantity,
        unit_price_snapshot: line.unitPrice,
        tax_code: line.taxCode?.id || null,
      }))

    // Accepted extras are billed against the receipt hold, not an order line.
    selectedExtraLines.forEach((line) => {
      lineItems.push({
        purchase_receipt_hold: line.id,
        variant: line.variant,
        description_snapshot: line.displayName || '',
        quantity: line.quantity,
        unit_price_snapshot: line.unitPrice,
        tax_code: line.taxCode?.id || null,
      })
    })

    // Items that are not in the catalog: flagged lines with no product.
    unlistedRows.forEach((item) => {
      lineItems.push({
        unlisted: true,
        unlisted_note: item.note.trim(),
        variant: null,
        description_snapshot: item.name.trim(),
        quantity: item.quantityNumber,
        unit_price_snapshot: item.priceNumber,
        tax_code: item.taxCode?.id || null,
      })
    })

    const { data, error } = await supabase.rpc('create_purchase_bill', {
      p_branch: branchId,
      p_supplier: selectedOrder?.supplier?.id,
      p_purchase_order: purchaseOrderId,
      p_purchase_receipt: receiptId || null,
      p_supplier_reference: supplierReference || null,
      p_bill_date: billDate || null,
      p_due_date: dueDate || null,
      p_notes: notes || null,
      p_line_items: lineItems,
      p_status: submitStatus,
    })

    if (error) {
      console.error('Could not create this bill:', error)
      setSaving(false)
      setSubmitError(error.message || 'Could not create this bill.')
      return
    }

    // Everything the user should still be told once the bill is saved.
    const noticeLines = []

    // The bill exists now, so the picked files can be filed under it.
    const billId = data?.bill?.id
    let failedUploads = []
    if (billId && attachments.length > 0) {
      const results = await uploadAll({
        companyId,
        branchId,
        moduleKey: 'purchases-bills',
        entityType: 'purchase_bill',
        entityId: billId,
      })
      failedUploads = results.filter((result) => !result.ok)
    }

    // The bill came from a draft: its already-uploaded files move across to
    // the bill (no re-upload) and the draft is removed.
    if (billId && draftId) {
      const { error: promoteError } = await supabase.rpc('promote_purchase_bill_draft', {
        p_draft: draftId,
        p_bill: billId,
      })
      if (promoteError) {
        console.error('Could not close the draft after saving the bill:', promoteError)
        noticeLines.push(
          `The draft could not be removed (${promoteError.message}). You can delete it from Draft Bills.`
        )
      }
    }

    // Use the supplier's advance on the new bill.
    if (billId && useAdvance && advanceAvailable > 0 && advanceCovered > 0) {
      const { data: advanceResult, error: advanceError } = await supabase.rpc(
        'apply_supplier_advance_to_bill',
        { p_bill: billId }
      )
      if (advanceError) {
        console.error('Could not apply the supplier advance:', advanceError)
        toast.error(advanceError.message || 'Could not apply the supplier advance.')
        noticeLines.push(
          `The supplier advance was not applied (${advanceError.message}). You can apply it from the bill page.`
        )
      } else if (Number(advanceResult?.applied || 0) > 0) {
        noticeLines.push(`${money(advanceResult.applied)} of the supplier advance was applied to this bill.`)
      } else if (advanceResult?.reason) {
        noticeLines.push(`The supplier advance was not applied: ${advanceResult.reason}.`)
      }
    }

    if (unlistedRows.length > 0) {
      noticeLines.push(
        `${money(unlistedGross)} of this bill is for items that are not in the catalog. It is not posted to the accounts and cannot be paid until the product is created and added to the order.`
      )
    }

    // Flags raised by the server's own price check.
    if (data?.warnings?.length) {
      data.warnings.forEach((w) => {
        noticeLines.push(`Billing price differs from the Purchase Order price by ${w.difference_percent}%.`)
      })
      if (data?.needs_approval) {
        noticeLines.push(
          'The bill was saved as Pending approval. It cannot be paid until an approver approves it and you confirm it from the bill page.'
        )
      } else {
        noticeLines.push('This bill has been flagged for review.')
      }
    }

    if (failedUploads.length > 0) {
      failedUploads.forEach((result) => {
        noticeLines.push(`File not uploaded: ${result.file.name} (${result.error}). Add it again from the bill's page.`)
      })
    }

    setSaving(false)

    const redirectTo = failedUploads.length > 0 ? `${base}/${billId}` : base
    if (data?.needs_approval) {
      toast.warning('Bill saved as Pending approval. Its price is outside the allowed tolerance.')
    } else {
      toast.success('Bill saved.')
    }
    if (noticeLines.length > 0) {
      setNotice({ title: 'Bill saved', lines: noticeLines, redirectTo })
      return
    }
    router.push(redirectTo)
  }

  // Plain-language split of a line's "ahead" quantity: sitting in quarantine
  // versus genuinely not delivered yet.
  const aheadText = (line) => {
    const inQuarantine = line.aheadInQuarantine || 0
    const notDelivered = line.aheadOfReceipts - inQuarantine
    const parts = []
    if (inQuarantine > 0) parts.push(`${inQuarantine} in quarantine`)
    if (notDelivered > 0) parts.push(`${notDelivered} not delivered yet`)
    return `${parts.join(', ')} (of ${line.quantity} billed; ${line.quantity_received || 0} available, ${line.quantity_ordered} ordered)`
  }

  // Shared file input, rendered inside whichever upload trigger is
  // currently visible (the empty-state F4 dropzone, or the "Add files"
  // button once something has been uploaded).
  const fileInput = (
    <input
      type="file"
      accept={ACCEPTED_FILE_TYPES}
      multiple
      onChange={handleFilesSelected}
      className="hidden"
    />
  )

  return (
    <div className="flex w-full max-w-none grow flex-col mt-4 md:mt-2 space-y-4 overflow-hidden">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-base font-bold tracking-tight text-slate-900">New Bill</h1>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button type="button" variant="outline" className="h-6 text-xs" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-6 text-xs"
            disabled={saving || hasOverLimit || draftLoading}
            onClick={handleSaveDraft}
          >
            Save as Draft
          </Button>
          <Button
            type="button"
            className="bg-core text-white h-6 text-xs hover:bg-core/90"
            disabled={saving || hasOverLimit || draftLoading}
            onClick={handleSaveClick}
          >
            {saving ? 'Saving...' : 'Save Bill'}
          </Button>
        </div>
      </div>

      {submitError && <p className="text-xs text-red-600">{submitError}</p>}

      <form className="flex min-h-0 grow flex-col gap-4 overflow-auto lg:overflow-hidden">
        {/* Header inputs. Desktop: 3 on the first line (PO, receipt, supplier
            reference), then bill date + due date on the second. Mobile: PO,
            receipt and reference stack full width; the two dates sit side by
            side to keep this block short. */}
        <div className="grid shrink-0 grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
          <label className="col-span-2 text-xs font-medium text-gray-800 lg:col-span-1">
            Purchase Order <span className="text-red-500">*</span>
            <Select value={purchaseOrderId} onValueChange={handlePurchaseOrderChange}>
              <SelectTrigger className="mt-1 h-auto w-full text-sm">
                <SelectValue
                  placeholder={ordersLoading ? 'Loading purchase orders...' : 'Select a purchase order to bill against'}
                />
              </SelectTrigger>
              <SelectContent>
                {orders.map((order) => (
                  <SelectItem key={order.id} value={order.id}>
                    {order.order_number} — {order.supplier?.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {ordersError && (
              <p role="alert" className="mt-1 text-xs text-red-600">
                Could not load purchase orders: {ordersError}
              </p>
            )}
          </label>

          <label
            className="col-span-2 text-xs font-medium text-gray-800 lg:col-span-1"
            title="Leave blank for a bill raised before delivery"
          >
            Receipt <span className="font-normal text-gray-400">(optional)</span>
            <Select value={receiptId} onValueChange={setReceiptId} disabled={!purchaseOrderId}>
              <SelectTrigger className="mt-1 h-auto w-full text-sm">
                <SelectValue
                  placeholder={
                    !purchaseOrderId
                      ? 'Select a purchase order first'
                      : receiptsLoading
                        ? 'Loading receipts...'
                        : receipts.length
                          ? 'No specific receipt (optional)'
                          : 'No receipts posted against this PO yet'
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {receipts.map((receipt) => (
                  <SelectItem key={receipt.id} value={receipt.id}>
                    {receipt.receipt_number}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>

          <label className="col-span-2 text-xs font-medium text-gray-800 lg:col-span-1">
            Supplier's invoice/reference number{' '}
            {requireInvoiceNumber ? <span className="text-red-500">*</span> : <span className="font-normal text-gray-400">(optional)</span>}
            <Input
              value={supplierReference}
              onChange={(event) => setSupplierReference(event.target.value)}
              placeholder="As printed on the supplier's invoice"
              className="mt-1 h-auto w-full text-sm"
            />
          </label>

          <label className="text-xs font-medium text-gray-800">
            Bill date
            <Input
              type="date"
              value={billDate}
              onChange={(event) => setBillDate(event.target.value)}
              className="mt-1 h-auto w-full text-sm"
            />
          </label>

          <label className="text-xs font-medium text-gray-800">
            Due date
            <Input
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              className="mt-1 h-auto w-full text-sm"
            />
          </label>
        </div>

        {/* Body. Desktop: fixed left panel (~25%) + the one scrollable right
            column (~75%). Mobile: stacked, page scrolls as a whole. */}
        <div className="flex flex-col gap-4 lg:grid lg:min-h-0 lg:grow lg:grid-cols-[minmax(0,1fr)_minmax(0,4fr)] lg:grid-rows-[minmax(0,1fr)]">
          {/* LEFT - supplier invoice / screenshot (fixed, F4 proportions) */}
          <section className="flex flex-col gap-2 lg:min-h-0">
            <div className="flex shrink-0 flex-col items-start gap-2">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-gray-800">Supplier invoice / screenshot</h2>
                <p className="mt-0.5 text-[11px] leading-4 text-gray-500">
                  Upload supplier documents (image, PDF or docs)
                </p>
              </div>

              {hasAttachments && (
                <label className="flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-dashed border-gray-300 px-2 py-1 text-[11px] text-gray-600 hover:bg-gray-50">
                  <Upload className="h-3.5 w-3.5" />
                  Add files
                  {fileInput}
                </label>
              )}
            </div>

            {fileError && (
              <p className="shrink-0 whitespace-pre-line text-[11px] text-red-600">{fileError}</p>
            )}

            {/* F4 (210 x 330) page. On desktop its height fills whatever the
                panel has left and the width follows from the ratio, pinned to
                the left. On mobile, once a file is added, the large preview is
                hidden (only the name row and thumbnails below are shown). */}
            <div className="relative lg:min-h-0 lg:flex-1">
              {!hasAttachments ? (
                <label className="flex h-32 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 bg-muted/40 px-4 text-center hover:bg-gray-50 sm:h-40 lg:absolute lg:inset-y-0 lg:left-0 lg:h-auto lg:aspect-[210/330] lg:w-auto lg:max-w-full">
                  <Upload className="h-5 w-5 text-gray-400" />
                  <span className="text-xs text-gray-600">
                    Click to upload one or more files (images, PDF or Word)
                  </span>
                  {fileInput}
                </label>
              ) : (
                activeEntry && (
                  <div className="relative hidden h-48 w-full overflow-hidden rounded-lg border border-gray-200 bg-gray-50 sm:h-64 lg:absolute lg:inset-y-0 lg:left-0 lg:block lg:h-auto lg:aspect-[210/330] lg:w-auto lg:max-w-full">
                    {!isImage(activeEntry.file) ? (
                      <FileMedia file={activeEntry.file} />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPreviewOpen(true)}
                        className="block h-full w-full cursor-zoom-in"
                        aria-label="View larger"
                      >
                        <FileMedia file={activeEntry.file} />
                      </button>
                    )}

                    <div className="absolute right-2 top-2 flex gap-1.5">
                      {isPreviewable(activeEntry.file) && (
                        <button
                          type="button"
                          onClick={() => setPreviewOpen(true)}
                          className="rounded-md bg-white/90 p-1.5 text-gray-600 shadow-sm hover:text-gray-900"
                          aria-label="View larger"
                          title="View larger"
                        >
                          <Maximize2 className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeAttachment(activeEntry.file)}
                        className="rounded-md bg-white/90 p-1.5 text-gray-600 shadow-sm hover:text-red-600"
                        aria-label="Remove attachment"
                        title="Remove attachment"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )
              )}
            </div>

            {hasAttachments && activeEntry && (
              <div className="flex shrink-0 flex-col gap-2">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="truncate text-gray-700" title={activeEntry.file.name}>
                    {activeEntry.file.name}
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className={`truncate ${activeStatus.text}`} title={activeStatus.label}>
                      {activeStatus.label}
                    </span>
                    {/* Mobile only: the remove button inside the (hidden) large preview isn't reachable here. */}
                    <button
                      type="button"
                      onClick={() => removeAttachment(activeEntry.file)}
                      className="text-gray-400 hover:text-red-600 lg:hidden"
                      aria-label="Remove attachment"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </span>
                </div>

                {/* Thumbnail strip: on desktop only with 2+ files; on mobile always
                    (even for a single file), since it replaces the large preview. */}
                <div
                  className={`gap-2 overflow-x-auto pb-1 ${
                    attachments.length > 1 ? 'flex' : 'flex lg:hidden'
                  }`}
                >
                  {attachments.map((entry) => {
                    const isActive = entry.file === activeEntry.file
                    const status = getEntryStatus(entry)
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => setActiveFile(entry.file)}
                        title={entry.file.name}
                        className={`relative h-12 w-12 shrink-0 overflow-hidden rounded-md border bg-gray-50 ${
                          isActive ? 'border-core ring-2 ring-core/30' : 'border-gray-200 opacity-80 hover:opacity-100'
                        }`}
                      >
                        {isImage(entry.file) ? (
                          <FileMedia file={entry.file} />
                        ) : (
                          <span className="flex h-full w-full flex-col items-center justify-center gap-0.5 px-1 text-gray-500">
                            <FileText className="h-4 w-4" />
                            <span className="w-full truncate text-center text-[8px]">{entry.file.name}</span>
                          </span>
                        )}
                        <span className={`absolute bottom-1 right-1 h-2 w-2 rounded-full ring-1 ring-white ${status.dot}`} />
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {draftId && (
              <div className="flex shrink-0 flex-col gap-1">
                <p className="text-[11px] font-medium text-gray-700">Already saved with this draft</p>
                <AttachmentList
                  entityType="purchase_bill_draft"
                  entityId={draftId}
                  companyId={companyId}
                  branchId={branchId}
                  moduleKey="purchases-bills"
                  canDelete
                  reloadKey={draftFilesKey}
                />
              </div>
            )}
          </section>

          {/* RIGHT - the only scrollable region on desktop: PO balance, line
              items, then subtotal/tax/total and notes at the end. */}
          <section className="flex flex-col gap-4 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
            {purchaseOrderId && (
              <div className="rounded-lg border border-gray-200 bg-muted/40 p-4">
                <h2 className="text-xs font-semibold text-gray-800">This Purchase Order's balance</h2>
                {balanceLoading || !balance ? (
                  <p className="mt-2 text-xs text-gray-400">Loading balance...</p>
                ) : (
                  <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-5">
                    <div>
                      <p className="text-[11px] text-gray-500">Ordered</p>
                      <p className="text-sm font-medium text-gray-800">{money(balance.ordered_total)}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-gray-500">Received</p>
                      <p className="text-sm font-medium text-gray-800">{money(balance.received_total)}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-gray-500">Already billed</p>
                      <p className="text-sm font-medium text-gray-800">{money(balance.billed_total)}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-gray-500">Already paid</p>
                      <p className="text-sm font-medium text-gray-800">{money(balance.paid_total)}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-gray-500">Received, not billed (GRNI)</p>
                      <p className="text-sm font-medium text-amber-700">{money(balance.grni_total)}</p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {purchaseOrderId && (
              <div className="space-y-2">
                <h2 className="text-sm font-semibold text-gray-800">Line items</h2>
                <p className="text-xs text-gray-500">
                  Every line that can still be billed starts selected - untick any this supplier invoice doesn't cover. Leave Billing price blank to use the Estimated price.
                </p>
                <div className="overflow-x-auto rounded-lg border border-gray-200">
                  <table className="w-full min-w-[980px] text-xs">
                    <thead className="bg-gray-50 text-[11px] text-gray-600">
                      <tr>
                        <th className="w-9 px-3 py-2 text-left">
                          <Checkbox
                            checked={allLinesSelected ? true : hasAnySelected ? 'indeterminate' : false}
                            onCheckedChange={(checked) => toggleAllLines(checked === true)}
                            aria-label="Select all line items"
                          />
                        </th>
                        <th className="px-3 py-2 text-left">Item</th>
                        <th className="px-3 py-2 text-right">Ordered</th>
                        <th className="px-3 py-2 text-right">Received</th>
                        <th className="px-3 py-2 text-right">Billed so far</th>
                        <th className="px-3 py-2 text-right">Billing qty</th>
                        <th className="px-3 py-2 text-right">Estimated price</th>
                        <th className="px-3 py-2 text-right">Billing price</th>
                        <th className="px-3 py-2 text-left">Tax</th>
                        <th className="px-3 py-2 text-right">Line total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {billableLines.map((line) => (
                        <tr
                          key={line.id}
                          className={
                            line.fullyBilled ? 'bg-gray-50/70 opacity-60' : line.isSelected ? 'bg-core/5' : ''
                          }
                        >
                          <td className="px-3 py-2">
                            <Checkbox
                              checked={line.isSelected}
                              disabled={line.fullyBilled}
                              onCheckedChange={(checked) => toggleLine(line, checked === true)}
                              aria-label="Select line item to bill"
                            />
                          </td>
                          <td className="max-w-[220px] px-3 py-2">
                            <p
                              className="text-[10px] leading-[1.15] text-gray-800"
                              title={line.displayName}
                            >
                              {line.displayName || '—'}
                            </p>
                            {line.fullyBilled && (
                              <p className="text-[9px] leading-[1.15] text-gray-500">Fully billed</p>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right text-gray-600">{line.quantity_ordered}</td>
                          <td className="px-3 py-2 text-right text-gray-600">{line.quantity_received}</td>
                          <td className="px-3 py-2 text-right text-gray-600">{line.quantity_billed}</td>
                          <td className="px-3 py-2 text-right">
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              max={line.billable}
                              disabled={!line.isSelected}
                              value={lineQuantities[line.id] ?? ''}
                              onChange={(event) =>
                                setLineQuantities((prev) => ({ ...prev, [line.id]: event.target.value }))
                              }
                              aria-invalid={line.overLimit}
                              title={
                                line.overLimit
                                  ? `Only ${line.billable} left to bill on this line`
                                  : undefined
                              }
                              className={`h-7 w-24 text-right text-xs ${
                                line.overLimit
                                  ? 'border-red-500 text-red-600 focus-visible:ring-red-500'
                                  : ''
                              }`}
                            />
                            {line.overLimit && (
                              <p className="mt-0.5 text-[10px] text-red-600">Max {line.billable}</p>
                            )}
                          </td>
                          <td
                            className={`px-3 py-2 text-right ${
                              line.isSelected && line.hasBillingPrice
                                ? 'text-gray-400 line-through'
                                : 'text-gray-600'
                            }`}
                          >
                            {money(line.unit_cost_snapshot || 0)}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              disabled={!line.isSelected}
                              value={linePrices[line.id] ?? ''}
                              placeholder={String(line.unit_cost_snapshot ?? '')}
                              onChange={(event) =>
                                setLinePrices((prev) => ({ ...prev, [line.id]: event.target.value }))
                              }
                              className="h-7 w-28 text-right text-xs"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <TaxSelect
                              value={taxChoiceFor(line.id)}
                              onChange={(value) => setTaxFor(line.id, value)}
                              taxCodes={taxCodes}
                              disabled={!line.isSelected}
                            />
                          </td>
                          <td className="px-3 py-2 text-right font-medium text-gray-800">
                            {line.isSelected ? money(line.lineTotal) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {linesAheadOfReceipts.length > 0 && (
                  <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-4 text-amber-800">
                    <p className="font-medium">Billing ahead of available stock</p>
                    <ul className="mt-0.5 list-disc pl-4">
                      {linesAheadOfReceipts.map((line) => (
                        <li key={line.id}>
                          {line.displayName || 'Item'}: {aheadText(line)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Accepted excess / unexpected goods: billable extras, outside
                the order's own lines. */}
            {purchaseOrderId && extraLines.length > 0 && (
              <div className="space-y-2">
                <h2 className="text-sm font-semibold text-gray-800">Accepted extras</h2>
                <p className="text-xs text-gray-500">
                  Goods that arrived beyond or outside this order and have been accepted from quarantine.
                  They are not part of the order; tick any this supplier invoice charges for. Leave Billing
                  price blank to use the cost on the receipt.
                </p>
                <div className="overflow-x-auto rounded-lg border border-gray-200">
                  <table className="w-full min-w-[880px] text-xs">
                    <thead className="bg-gray-50 text-[11px] text-gray-600">
                      <tr>
                        <th className="w-9 px-3 py-2" />
                        <th className="px-3 py-2 text-left">Item</th>
                        <th className="px-3 py-2 text-left">Type</th>
                        <th className="px-3 py-2 text-right">Accepted</th>
                        <th className="px-3 py-2 text-right">Billing qty</th>
                        <th className="px-3 py-2 text-right">Receipt cost</th>
                        <th className="px-3 py-2 text-right">Billing price</th>
                        <th className="px-3 py-2 text-left">Tax</th>
                        <th className="px-3 py-2 text-right">Line total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {extraLines.map((line) => (
                        <tr key={line.id} className={line.isSelected ? 'bg-core/5' : ''}>
                          <td className="px-3 py-2">
                            <Checkbox
                              checked={line.isSelected}
                              onCheckedChange={(checked) => toggleExtra(line, checked === true)}
                              aria-label="Select extra to bill"
                            />
                          </td>
                          <td className="max-w-[220px] px-3 py-2">
                            <p className="text-[10px] leading-[1.15] text-gray-800" title={line.displayName}>
                              {line.displayName || '—'}
                            </p>
                          </td>
                          <td className="px-3 py-2">
                            <span
                              className={`inline-flex rounded-sm px-1.5 py-0.5 text-[10px] font-medium ${
                                line.hold_type === 'excess' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {line.hold_type === 'excess' ? 'Excess' : 'Not on order'}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right text-gray-600">{line.billable}</td>
                          <td className="px-3 py-2 text-right">
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              max={line.billable}
                              disabled={!line.isSelected}
                              value={extraQuantities[line.id] ?? ''}
                              onChange={(event) =>
                                setExtraQuantities((prev) => ({ ...prev, [line.id]: event.target.value }))
                              }
                              aria-invalid={line.overLimit}
                              className={`h-7 w-24 text-right text-xs ${
                                line.overLimit ? 'border-red-500 text-red-600 focus-visible:ring-red-500' : ''
                              }`}
                            />
                            {line.overLimit && (
                              <p className="mt-0.5 text-[10px] text-red-600">Max {line.billable}</p>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right text-gray-600">{money(line.receiptCost)}</td>
                          <td className="px-3 py-2 text-right">
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              disabled={!line.isSelected}
                              value={extraPrices[line.id] ?? ''}
                              placeholder={String(line.receiptCost)}
                              onChange={(event) =>
                                setExtraPrices((prev) => ({ ...prev, [line.id]: event.target.value }))
                              }
                              className="h-7 w-28 text-right text-xs"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <TaxSelect
                              value={taxChoiceFor(line.id)}
                              onChange={(value) => setTaxFor(line.id, value)}
                              taxCodes={taxCodes}
                              disabled={!line.isSelected}
                            />
                          </td>
                          <td className="px-3 py-2 text-right font-medium text-gray-800">
                            {line.isSelected ? money(line.lineTotal) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Items the supplier charged for that are not in the product catalog. */}
            {purchaseOrderId && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-gray-800">Items not in the catalog</h2>
                  <Button type="button" variant="outline" className="h-7 text-xs" onClick={addUnlisted}>
                    <Plus className="mr-1 size-3.5" /> Add item not in catalog
                  </Button>
                </div>
                {unlistedRows.length === 0 ? (
                  <p className="text-xs text-gray-500">
                    If this invoice charges for something we have no product for, add it here. It stays on the bill
                    but cannot be paid until the product exists and is on the order.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {unlistedRows.map((item) => (
                      <div key={item.key} className="grid grid-cols-2 items-end gap-2 rounded-lg border border-red-200 bg-red-50/40 p-3 sm:grid-cols-12">
                        <label className="col-span-2 text-[11px] text-gray-600 sm:col-span-4">
                          Item name
                          <Input
                            value={item.name}
                            onChange={(event) => updateUnlisted(item.key, { name: event.target.value })}
                            className="mt-1 h-7 bg-white text-xs"
                          />
                        </label>
                        <label className="text-[11px] text-gray-600 sm:col-span-2">
                          Quantity
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.quantity}
                            onChange={(event) => updateUnlisted(item.key, { quantity: event.target.value })}
                            className="mt-1 h-7 bg-white text-right text-xs"
                          />
                        </label>
                        <label className="text-[11px] text-gray-600 sm:col-span-2">
                          Price
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.price}
                            onChange={(event) => updateUnlisted(item.key, { price: event.target.value })}
                            className="mt-1 h-7 bg-white text-right text-xs"
                          />
                        </label>
                        <div className="col-span-2 flex items-center justify-between gap-2 sm:col-span-4 sm:justify-end">
                          <TaxSelect
                            value={taxChoiceFor(item.key)}
                            onChange={(value) => setTaxFor(item.key, value)}
                            taxCodes={taxCodes}
                          />
                          <span className="text-xs font-medium text-gray-800">{money(item.lineTotal)}</span>
                          <button
                            type="button"
                            onClick={() => removeUnlisted(item.key)}
                            className="text-gray-400 hover:text-red-600"
                            aria-label="Remove item"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                        <label className="col-span-2 text-[11px] text-gray-600 sm:col-span-12">
                          Why is it not in the catalog? (compulsory)
                          <Input
                            value={item.note}
                            onChange={(event) => updateUnlisted(item.key, { note: event.target.value })}
                            className="mt-1 h-7 bg-white text-xs"
                            placeholder="Where it came from and why we have no product for it"
                          />
                        </label>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {purchaseOrderId && heldExtras.length > 0 && (
              <div className="rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-[11px] leading-4 text-gray-700">
                <p className="font-medium">Received but held in quarantine - not billable yet</p>
                <ul className="mt-0.5 list-disc pl-4">
                  {heldExtras.map((hold) => (
                    <li key={hold.id}>
                      {variantNames[hold.variant]?.display || 'Item'}: {Number(hold.quantity)}{' '}
                      {hold.hold_type === 'excess' ? 'excess' : 'not on the order'}. Accept it in Quarantine to bill it.
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div
              ref={totalsRef}
              className="grid grid-cols-1 gap-3 rounded-lg border border-gray-200 bg-muted/40 p-3 sm:grid-cols-3 sm:items-end sm:gap-4"
            >
              <div>
                <p className="text-xs font-medium text-gray-700">Subtotal (from selected line items)</p>
                <p className="mt-1 text-sm text-gray-800">{money(subtotal)}</p>
              </div>

              <div>
                <p className="text-xs font-medium text-gray-700">Tax (from the tax code on each line)</p>
                {taxByCode.length === 0 ? (
                  <p className="mt-1 text-sm text-gray-800">{money(0)}</p>
                ) : (
                  <div className="mt-1 space-y-0.5">
                    {taxByCode.map((row) => (
                      <p key={row.id} className="flex justify-between gap-3 text-sm text-gray-800">
                        <span>{row.label}</span>
                        <span>{money(row.amount)}</span>
                      </p>
                    ))}
                    {taxByCode.length > 1 && (
                      <p className="flex justify-between gap-3 border-t border-gray-200 pt-0.5 text-sm font-medium text-gray-800">
                        <span>Total tax</span>
                        <span>{money(taxTotal)}</span>
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-0.5 border-t border-gray-200 pt-3 sm:border-t-0 sm:pt-0 sm:text-right">
                <span className="text-xs font-medium text-gray-700">Total</span>
                <span className="text-xl font-bold tracking-tight text-slate-900">{money(total)}</span>
                {unlistedTotal > 0 && (
                  <>
                    <span className="text-xs font-medium text-red-700">Not yet posted: {money(unlistedGross)}</span>
                    <span className="text-[11px] leading-4 text-gray-500 sm:max-w-xs sm:self-end">
                      For items that are not in the product catalog and were never on the purchase order. It
                      cannot be paid until the product exists and is on the order.
                    </span>
                  </>
                )}
              </div>
            </div>

            {advanceAvailable > 0 && (
              <div
                className={`rounded-lg border p-3 text-xs ${
                  payableTotal <= 0
                    ? 'border-gray-200 bg-muted/40'
                    : useAdvance && leftToPay <= 0.005
                      ? 'border-emerald-200 bg-emerald-50'
                      : useAdvance && advanceCovered > 0
                        ? 'border-amber-200 bg-amber-50'
                        : 'border-red-200 bg-red-50'
                }`}
              >
                <label className="flex cursor-pointer items-start gap-2">
                  <Checkbox
                    checked={useAdvance}
                    onCheckedChange={(checked) => setUseAdvance(checked === true)}
                    className="mt-0.5"
                  />
                  <span className="font-medium text-gray-800">
                    Use supplier advance ({money(advanceAvailable)} available)
                  </span>
                </label>
                {payableTotal > 0 && (
                  <p className="mt-1.5 leading-5 text-gray-700">
                    {useAdvance && leftToPay <= 0.005
                      ? `Covered: the advance pays this whole bill (${money(payableTotal)}).`
                      : useAdvance && advanceCovered > 0
                        ? `Part covered: ${money(advanceCovered)} comes from the advance. ${money(leftToPay)} is left to pay. The bill will be Partially paid.`
                        : `Not covered: ${money(payableTotal)} is left to pay.`}
                  </p>
                )}
                <p className="mt-1 text-[11px] leading-4 text-gray-500">
                  The advance is applied when the bill is saved. If the bill waits for approval, it is not applied
                  until then.
                </p>
              </div>
            )}

            <label className="text-xs font-medium text-gray-700">
              Notes
              <Textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Discrepancies against the receipt, payment instructions, etc..."
                className="mt-1 min-h-32 bg-white text-xs"
              />
            </label>
          </section>
        </div>
      </form>

      {/* Review before saving: shown when a price differs from the Purchase
          Order, or goods are being billed before they have arrived. */}
      <AlertDialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <AlertDialogContent className="max-w-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">Review before saving this bill</AlertDialogTitle>
            <AlertDialogDescription className="text-xs">
              This bill differs from the Purchase Order in the ways below. Nothing is saved until you
              press Save Bill.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="max-h-[55vh] space-y-4 overflow-y-auto pr-1 text-xs">
            {linesAheadOfReceipts.length > 0 && (
              <div>
                <p className="mb-1 font-semibold text-amber-800">Billing ahead of available stock</p>
                <p className="mb-1.5 text-[11px] text-gray-500">
                  Some of these goods are still in quarantine or have not been delivered yet.
                </p>
                <table className="w-full text-[11px]">
                  <thead className="text-gray-500">
                    <tr>
                      <th className="py-1 text-left font-medium">Item</th>
                      <th className="py-1 text-right font-medium">Billing on this bill</th>
                      <th className="py-1 text-right font-medium">Available so far</th>
                      <th className="py-1 text-right font-medium">In quarantine</th>
                      <th className="py-1 text-right font-medium">Not delivered</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {linesAheadOfReceipts.map((line) => (
                      <tr key={line.id}>
                        <td className="py-1 pr-2 text-gray-800">{line.displayName || 'Item'}</td>
                        <td className="py-1 text-right">{line.quantity}</td>
                        <td className="py-1 text-right">{line.quantity_received || 0}</td>
                        <td className="py-1 text-right">{line.aheadInQuarantine || 0}</td>
                        <td className="py-1 text-right font-medium text-amber-700">
                          {line.aheadOfReceipts - (line.aheadInQuarantine || 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {selectedExtraLines.length > 0 && (
              <div>
                <p className="mb-1 font-semibold text-gray-800">Extras outside the purchase order</p>
                <p className="mb-1.5 text-[11px] text-gray-500">
                  These accepted goods are not on the order. Billing them does not change the order.
                </p>
                <table className="w-full text-[11px]">
                  <thead className="text-gray-500">
                    <tr>
                      <th className="py-1 text-left font-medium">Item</th>
                      <th className="py-1 text-left font-medium">Type</th>
                      <th className="py-1 text-right font-medium">Quantity</th>
                      <th className="py-1 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {selectedExtraLines.map((line) => (
                      <tr key={line.id}>
                        <td className="py-1 pr-2 text-gray-800">{line.displayName || 'Item'}</td>
                        <td className="py-1">{line.hold_type === 'excess' ? 'Excess' : 'Not on order'}</td>
                        <td className="py-1 text-right">{line.quantity}</td>
                        <td className="py-1 text-right">{money(line.lineTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {unlistedRows.length > 0 && (
              <div>
                <p className="mb-1 font-semibold text-red-800">Items not in the catalog</p>
                <p className="mb-1.5 text-[11px] text-gray-500">
                  These were never on the purchase order and have no product. They are on the bill so it matches the
                  supplier's invoice, but they cannot be paid until the product is created and added to the order.
                </p>
                <table className="w-full text-[11px]">
                  <thead className="text-gray-500">
                    <tr>
                      <th className="py-1 text-left font-medium">Item</th>
                      <th className="py-1 text-right font-medium">Quantity</th>
                      <th className="py-1 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {unlistedRows.map((item) => (
                      <tr key={item.key}>
                        <td className="py-1 pr-2 text-gray-800">
                          {item.name}
                          <span className="block text-[10px] text-gray-500">{item.note}</span>
                        </td>
                        <td className="py-1 text-right">{item.quantityNumber}</td>
                        <td className="py-1 text-right">{money(item.lineTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {priceDifferences.length > 0 && (
              <div>
                <p className="mb-1 font-semibold text-gray-800">Price differs from the Purchase Order</p>
                <p className="mb-1.5 text-[11px] text-gray-500">
                  Difference is the billing price minus the Purchase Order price, per unit.
                </p>
                <table className="w-full text-[11px]">
                  <thead className="text-gray-500">
                    <tr>
                      <th className="py-1 text-left font-medium">Item</th>
                      <th className="py-1 text-right font-medium">PO price</th>
                      <th className="py-1 text-right font-medium">Billing price</th>
                      <th className="py-1 text-right font-medium">Difference</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {priceDifferences.map((row) => {
                      const higher = row.difference > 0
                      return (
                        <tr key={row.id}>
                          <td className="py-1 pr-2 text-gray-800">{row.name}</td>
                          <td className="py-1 text-right">{money(row.estimated)}</td>
                          <td className="py-1 text-right">{money(row.billed)}</td>
                          <td className={`py-1 text-right font-medium ${higher ? 'text-red-600' : 'text-emerald-600'}`}>
                            {higher ? '+' : '-'}
                            {money(Math.abs(row.difference))}
                            {row.percent === null
                              ? ''
                              : ` (${higher ? '+' : '-'}${Math.abs(row.percent).toFixed(2)}%)`}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel className="h-7 text-xs">Go back</AlertDialogCancel>
            <AlertDialogAction
              className="h-7 bg-core text-xs text-white hover:bg-core/90"
              disabled={saving}
              onClick={() => handleSubmit(null, 'unpaid')}
            >
              Save Bill
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Shown after the bill is saved, when there is something to tell the
          user (flags from the server, files that failed, estimate update). */}
      <AlertDialog
        open={!!notice}
        onOpenChange={(open) => {
          if (!open && notice) {
            const target = notice.redirectTo
            setNotice(null)
            router.push(target)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">{notice?.title}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <ul className="list-disc space-y-1 pl-4 text-xs text-gray-700">
                {(notice?.lines || []).map((line, index) => (
                  <li key={index}>{line}</li>
                ))}
              </ul>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction className="h-7 bg-core text-xs text-white hover:bg-core/90">
              OK
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={previewOpen && !!activeEntry} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle className="truncate pr-6 text-sm">{activeEntry?.file.name}</DialogTitle>
            <DialogDescription className="text-xs">
              {activeEntry
                ? [
                    fileKindLabel(activeEntry.file),
                    formatFileSize(activeEntry.file.size),
                    activeStatus?.label,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : ''}
            </DialogDescription>
          </DialogHeader>
          {activeEntry && (
            <div className="h-[70vh] w-full overflow-hidden rounded-md border border-gray-200 bg-gray-50">
              <FileMedia file={activeEntry.file} />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}