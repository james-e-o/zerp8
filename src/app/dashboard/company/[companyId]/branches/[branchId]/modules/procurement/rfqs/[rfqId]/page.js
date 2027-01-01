'use client'

import { useCallback, useContext, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { BranchContext } from '@/app/dashboard/company/[companyId]/branches/[branchId]/branchContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatCurrency } from '@/components/modules/procurement/dummy-data'
import { useVariantNames } from '@/components/modules/procurement/purchase-catalog'
import RfqStatusBadge from '@/components/modules/procurement/rfq-status-badge'
import { useBranchCurrencySymbol } from '@/components/modules/sales/branch-currency'
import {
  callRfqRpc,
  formatRfqDate,
  getRfqId,
  isRfqReadyToConvert,
} from '@/components/modules/procurement/rfq-utils'
import supabase from '@/config/supabaseClient'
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

export default function RfqDetailPage() {
  const { u, companyId, branchId, rfqId } = useParams()
  const router = useRouter()
  const { currentBranch } = useContext(BranchContext) || {}
  const base = `/dashboard/company/${companyId}/branches/${branchId}/modules/procurement/rfqs`
  const ordersBase = `/dashboard/company/${companyId}/branches/${branchId}/modules/procurement/orders`
  const [rfq, setRfq] = useState(null)
  const [lines, setLines] = useState([])
  const [supplier, setSupplier] = useState(null)
  const [convertedOrder, setConvertedOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [editingPrices, setEditingPrices] = useState(false)
  const [prices, setPrices] = useState({})
  const [quoteFields, setQuoteFields] = useState({
    quote_reference: '',
    valid_until: '',
    lead_time_days: '',
    payment_terms: '',
  })
  const [savingQuote, setSavingQuote] = useState(false)
  const [readyToConvert, setReadyToConvert] = useState(null)
  const [reopenDialogOpen, setReopenDialogOpen] = useState(false)
  const [replyBy, setReplyBy] = useState('')
  const [reopening, setReopening] = useState(false)
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const [duplicating, setDuplicating] = useState(false)
  const [convertOpen, setConvertOpen] = useState(false)
  const [convertPrices, setConvertPrices] = useState({})
  const [converting, setConverting] = useState(false)

  const variantIds = useMemo(() => lines.map((line) => line.variant).filter(Boolean), [lines])
  const { names: variantNames } = useVariantNames(variantIds)
  // Product names print in capitals everywhere on this page and in the PDF.
  const productName = (variantId, fallback = 'Product unavailable') =>
    (variantNames[variantId]?.display || fallback).toUpperCase()
  const unitOf = (variantId) => variantNames[variantId]?.unitLabel || ''
  const currentCurrency = rfq?.currency || currentBranch?.base_currency || ''
  const currencySymbol = useBranchCurrencySymbol(currentCurrency)
  const canConvert = readyToConvert ?? isRfqReadyToConvert(lines)

  const loadRfq = useCallback(async (showLoading = true) => {
    if (!rfqId || !branchId) return
    if (showLoading) setLoading(true)
    setErrorMessage('')

    try {
      await callRfqRpc('rfq_sweep', { p_branch: branchId })
      const { data: row, error: rfqError } = await supabase
        .from('rfqs')
        .select('*')
        .eq('id', rfqId)
        .eq('branch', branchId)
        .maybeSingle()
      if (rfqError) throw rfqError
      if (!row) throw new Error('RFQ not found.')

      const { data: lineRows, error: linesError } = await supabase
        .from('rfq_line_items')
        .select('*')
        .eq('rfq', rfqId)
      if (linesError) throw linesError

      let supplierRow = null
      if (row.supplier) {
        const { data, error } = await supabase
          .from('suppliers')
          .select('id, name, email, phone, address')
          .eq('id', row.supplier)
          .maybeSingle()
        if (error) throw error
        supplierRow = data || null
      }

      let orderRow = null
      const convertedOrderId = typeof row.converted_order === 'object'
        ? row.converted_order?.id
        : row.converted_order
      if (convertedOrderId) {
        const { data, error } = await supabase
          .from('purchase_orders')
          .select('id, order_number')
          .eq('id', convertedOrderId)
          .maybeSingle()
        if (error) throw error
        orderRow = data || null
      }

      setRfq(row)
      setLines(lineRows || [])
      setSupplier(supplierRow)
      setConvertedOrder(orderRow)
      setPrices(Object.fromEntries((lineRows || []).map((line) => [
        line.id,
        line.quoted_unit_cost == null ? '' : String(line.quoted_unit_cost),
      ])))
      setQuoteFields({
        quote_reference: row.quote_reference || '',
        valid_until: row.valid_until ? String(row.valid_until).slice(0, 10) : '',
        lead_time_days: row.lead_time_days == null ? '' : String(row.lead_time_days),
        payment_terms: row.payment_terms || '',
      })
      setReadyToConvert(isRfqReadyToConvert(lineRows || []))
    } catch (error) {
      console.error('Failed to load RFQ:', error)
      const message = error.message || 'Could not load this RFQ.'
      setErrorMessage(message)
      toast.error(message)
    } finally {
      if (showLoading) setLoading(false)
    }
  }, [rfqId, branchId])

  useEffect(() => {
    loadRfq()
  }, [loadRfq])

  const updateQuoteField = (key, value) => {
    setQuoteFields((current) => ({ ...current, [key]: value }))
  }

  const saveQuote = async () => {
    setSavingQuote(true)
    try {
      const result = await callRfqRpc('rfq_enter_quote', {
        p_rfq: rfq.id,
        p_prices: lines.map((line) => ({
          line_id: line.id,
          quoted_unit_cost: prices[line.id] === '' ? null : Number(prices[line.id]),
        })),
        p_fields: {
          quote_reference: quoteFields.quote_reference || null,
          valid_until: quoteFields.valid_until || null,
          lead_time_days: quoteFields.lead_time_days === '' ? null : Number(quoteFields.lead_time_days),
          payment_terms: quoteFields.payment_terms || null,
        },
      })
      await loadRfq(false)
      if (typeof result?.ready_to_convert === 'boolean') {
        setReadyToConvert(result.ready_to_convert)
      }
      setEditingPrices(false)
      toast.success('Quoted prices saved')
    } catch (error) {
      console.error('Failed to save RFQ quote:', error)
      toast.error(error.message || 'Could not save quoted prices.')
    } finally {
      setSavingQuote(false)
    }
  }

  // Convert to PO: the person confirms (or corrects) the price the supplier quoted on each line.
  // The prices start at the suggested prices (or the quoted ones if they were already entered).
  const openConvertDialog = () => {
    setConvertPrices(Object.fromEntries(lines.map((line) => {
      const start = line.quoted_unit_cost ?? line.target_unit_cost
      return [line.id, start == null ? '' : String(start)]
    })))
    setConvertOpen(true)
  }

  const convertTotal = lines.reduce(
    (total, line) => total + Number(convertPrices[line.id] || 0) * Number(line.quantity || 0),
    0
  )

  const getCreatorId = async () => {
    const { data: auth, error: authError } = await supabase.auth.getUser()
    if (authError) throw authError
    if (!auth?.user) throw new Error('Could not identify the signed-in user.')
    const { data: company, error: companyError } = await supabase.from('companies').select('owner').eq('id', companyId).single()
    if (companyError) throw companyError
    if (company.owner === auth.user.id) return auth.user.id
    const { data: staff, error: staffError } = await supabase
      .from('staff')
      .select('id')
      .eq('user', auth.user.id)
      .eq('company', companyId)
      .maybeSingle()
    if (staffError) throw staffError
    if (!staff) throw new Error('Could not find your staff record for this company.')
    return staff.id
  }

  // Saves the confirmed prices on the RFQ, then makes (or refreshes) a purchase order DRAFT from it and
  // opens that draft. The RFQ turns Converted only when the order itself is created from the draft.
  const confirmConvert = async () => {
    const missing = lines.some((line) => convertPrices[line.id] === '' || convertPrices[line.id] == null || Number(convertPrices[line.id]) < 0)
    if (missing) {
      toast.error('Enter a price for every line.')
      return
    }
    setConverting(true)
    try {
      await callRfqRpc('rfq_enter_quote', {
        p_rfq: rfq.id,
        p_prices: lines.map((line) => ({ line_id: line.id, quoted_unit_cost: Number(convertPrices[line.id]) })),
        p_fields: {
          quote_reference: quoteFields.quote_reference || null,
          valid_until: quoteFields.valid_until || null,
          lead_time_days: quoteFields.lead_time_days === '' ? null : Number(quoteFields.lead_time_days),
          payment_terms: quoteFields.payment_terms || null,
        },
      })

      const creatorId = await getCreatorId()
      const stamp = new Date()
      const orderNumber = `PO-${String(stamp.getFullYear()).slice(2)}${String(stamp.getMonth() + 1).padStart(2, '0')}${String(stamp.getDate()).padStart(2, '0')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`

      const { data: existing, error: existingError } = await supabase
        .from('purchase_order_drafts')
        .select('id, title, payload')
        .eq('branch', branchId)
        .eq('payload->>sourceRfqId', rfq.id)
        .limit(1)
        .maybeSingle()
      if (existingError) throw existingError

      const payload = {
        orderNumber: existing?.payload?.orderNumber || orderNumber,
        supplierId: rfq.supplier || '',
        neededBy: rfq.needed_by ? String(rfq.needed_by).slice(0, 10) : '',
        notes: existing?.payload?.notes || '',
        items: lines.map((line) => ({
          variantId: line.variant,
          qty: Number(line.quantity),
          standardCostPrice: 0,
          unitCost: Number(convertPrices[line.id]),
          costCurrency: rfq.currency || currentBranch?.base_currency || '',
          deliveryWarehouse: '',
        })),
        sourceRfqId: rfq.id,
        sourceRfqNumber: rfq.rfq_number || '',
        manualRates: {},
        titleIsCustom: Boolean(rfq.name),
        deliveryWarehouse: '',
      }
      const title = (rfq.name || payload.orderNumber).trim()

      let draftId = existing?.id
      if (draftId) {
        const { error } = await supabase
          .from('purchase_order_drafts')
          .update({ title, payload, updated_by: creatorId, updated_at: new Date().toISOString() })
          .eq('id', draftId)
          .eq('branch', branchId)
        if (error) throw error
      } else {
        const { data, error } = await supabase
          .from('purchase_order_drafts')
          .insert({ company: companyId, branch: branchId, title, payload, created_by: creatorId, updated_by: creatorId })
          .select('id')
          .single()
        if (error) throw error
        draftId = data.id
      }

      setConvertOpen(false)
      toast.success('Purchase order draft ready. Review it, then create the order.')
      router.push(`${ordersBase}/new?draft=${draftId}`)
    } catch (error) {
      console.error('Failed to convert RFQ:', error)
      toast.error(error.message || 'Could not create the purchase order draft.')
    } finally {
      setConverting(false)
    }
  }

  const deleteDraft = async () => {
    if (!window.confirm('Delete this draft RFQ? This cannot be undone.')) return
    try {
      await callRfqRpc('rfq_delete_draft', { p_rfq: rfq.id })
      toast.success('Draft deleted')
      router.push(base)
    } catch (error) {
      console.error('Failed to delete RFQ draft:', error)
      toast.error(error.message || 'Could not delete the draft.')
    }
  }

  const duplicateRfq = async () => {
    setDuplicating(true)
    try {
      const result = await callRfqRpc('rfq_duplicate', { p_rfq: rfq.id })
      const newRfqId = getRfqId(result)
      if (!newRfqId) throw new Error('The duplicated RFQ did not return an RFQ ID.')
      toast.success('Copied to a new draft')
      router.push(`${base}/${newRfqId}/edit`)
    } catch (error) {
      console.error('Failed to duplicate RFQ:', error)
      toast.error(error.message || 'Could not duplicate this RFQ.')
    } finally {
      setDuplicating(false)
    }
  }

  const reopenRfq = async (event) => {
    event.preventDefault()
    setReopening(true)
    try {
      await callRfqRpc('rfq_reopen', { p_rfq: rfq.id, p_reply_by: replyBy || null })
      setReopenDialogOpen(false)
      setReplyBy('')
      toast.success('RFQ reopened')
      await loadRfq(false)
    } catch (error) {
      console.error('Failed to reopen RFQ:', error)
      toast.error(error.message || 'Could not reopen this RFQ.')
    } finally {
      setReopening(false)
    }
  }

  const cancelRfq = async (event) => {
    event.preventDefault()
    if (!cancelReason.trim()) {
      toast.error('Enter a cancellation reason.')
      return
    }
    setCancelling(true)
    try {
      await callRfqRpc('rfq_cancel', { p_rfq: rfq.id, p_reason: cancelReason.trim() })
      setCancelDialogOpen(false)
      toast.success('RFQ cancelled')
      await loadRfq(false)
    } catch (error) {
      console.error('Failed to cancel RFQ:', error)
      toast.error(error.message || 'Could not cancel this RFQ.')
    } finally {
      setCancelling(false)
    }
  }

  const downloadPdf = async () => {
    if (!rfq) return
    try {
      const context = await loadDocumentContext({ companyId, branchId, createdBy: rfq.created_by || rfq.requested_by || null })
      const doc = newDocument()
      const statusLabel = rfq.status ? rfq.status.charAt(0).toUpperCase() + rfq.status.slice(1) : ''
      let y = drawHeader(doc, context, { title: 'Request for Quotation', number: rfq.rfq_number || '', status: statusLabel })

      y = drawInfoBlocks(doc, y, [
        { label: 'Supplier', lines: [supplier?.name || '—', supplier?.address, supplier?.email, supplier?.phone] },
        {
          label: 'Details',
          plain: true,
          lines: [
            `Issued: ${formatDate(rfq.created_at)}`,
            `Reply by: ${formatDate(rfq.reply_by)}`,
            `Needed by: ${formatDate(rfq.needed_by)}`,
            `Currency: ${currentCurrency || '—'}`,
            context.preparedBy ? `Prepared by: ${context.preparedBy}` : null,
          ],
        },
      ])
      y = drawLabelledText(doc, y + 1, 'Reference', rfq.name)

      const hasSuggested = lines.some((line) => line.target_unit_cost != null)
      const estimated = lines.reduce((total, line) => total + Number(line.target_unit_cost || 0) * Number(line.quantity || 0), 0)
      autoTable(doc, tableStyles({
        startY: y + 1,
        head: [['#', 'Product / variant', 'Qty', 'Suggested price', 'Est. total']],
        body: lines.map((line, index) => [
          String(index + 1),
          productName(line.variant),
          `${Number(line.quantity || 0).toLocaleString()} ${unitOf(line.variant)}`.trim(),
          line.target_unit_cost == null ? '—' : formatMoney(line.target_unit_cost, currentCurrency, currencySymbol),
          line.target_unit_cost == null ? '—' : formatMoney(Number(line.target_unit_cost) * Number(line.quantity || 0), currentCurrency, currencySymbol),
        ]),
        foot: hasSuggested ? [['', '', '', 'Estimated total (before tax)', formatMoney(estimated, currentCurrency, currencySymbol)]] : undefined,
        columnStyles: { 0: { cellWidth: 9 }, 2: { halign: 'right', cellWidth: 24 }, 3: { halign: 'right', cellWidth: 32 }, 4: { halign: 'right', cellWidth: 32 } },
        didParseCell: (data) => {
          // Suggested prices and the estimated total are only estimates: light grey italic,
          // so the supplier can write a real price over them.
          if (data.section === 'body' && [3, 4].includes(data.column.index)) {
            data.cell.styles.textColor = [165, 165, 170]
            data.cell.styles.fontStyle = 'italic'
          }
          if (data.section === 'foot' && data.column.index === 4) {
            data.cell.styles.textColor = [150, 150, 155]
            data.cell.styles.fontStyle = 'italic'
          }
          if (data.section === 'body') data.cell.styles.valign = 'top'
          if (data.section === 'body' && data.column.index === 1) data.cell.styles.fontSize = 7.5
          if (data.section === 'head' && [2, 3, 4].includes(data.column.index)) data.cell.styles.halign = 'right'
          if (data.section === 'foot' && [3, 4].includes(data.column.index)) data.cell.styles.halign = 'right'
        },
      }))

      let finalY = (doc.lastAutoTable?.finalY || y) + 5
      if (hasSuggested) {
        doc.setFont('helvetica', 'italic')
        doc.setFontSize(8)
        doc.setTextColor(110, 110, 115)
        doc.text('Prices shown are estimates. Please write your quoted price over them or attach your own quotation.', 14, finalY)
        doc.setFont('helvetica', 'normal')
        doc.setTextColor(0, 0, 0)
        finalY += 7
      }

      // Line notes, when any line has one.
      const noted = lines.filter((line) => line.notes)
      if (noted.length > 0) {
        finalY = drawLabelledText(
          doc,
          finalY,
          'Line notes',
          noted.map((line) => `${productName(line.variant, 'Product')}: ${line.notes}`).join('\n')
        )
      }
      finalY = drawLabelledText(doc, finalY, 'Notes', rfq.notes)
      drawSignatureLines(doc, finalY, ['Supplier signature / date', 'Authorised by'])
      drawFooters(doc, context, rfq.rfq_number)

      doc.save(`${rfq.rfq_number || 'rfq'}.pdf`)
      toast.success('RFQ PDF downloaded')
    } catch (error) {
      console.error('Failed to generate RFQ PDF:', error)
      toast.error(error.message || 'Could not generate the RFQ PDF.')
    }
  }

  if (loading) return <p className="p-4 text-xs text-muted-foreground">Loading RFQ...</p>
  if (errorMessage || !rfq) return <p className="p-4 text-xs text-red-600">{errorMessage || 'RFQ not found.'}</p>

  const currency = currentCurrency
  const quotedTotal = lines.reduce(
    (total, line) => total + (line.quoted_unit_cost == null ? 0 : Number(line.quoted_unit_cost) * Number(line.quantity || 0)),
    0
  )

  return (
    <div className="flex h-full min-h-0 mt-3 flex-col gap-3 overflow-auto">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-bold ml-2 tracking-tight text-foreground">{rfq.rfq_number || 'RFQ'}</h1>
            <RfqStatusBadge status={rfq.status} />
          </div>
          {rfq.name && <p className="mt-1 text-xs text-muted-foreground">{rfq.name}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {rfq.status === 'draft' && (
            <>
              <Button variant="outline" className="h-7 text-xs" onClick={() => router.push(`${base}/${rfq.id}/edit`)}>Edit</Button>
              <Button variant="destructive" className="h-7 text-xs" onClick={deleteDraft}>Delete</Button>
            </>
          )}
          {rfq.status === 'open' && (
            <>
              <Button variant="outline" className="h-7 text-xs" onClick={downloadPdf}>Download PDF</Button>
              <Button variant="outline" className="h-7 text-xs" onClick={() => setEditingPrices((current) => !current)}>
                {editingPrices ? 'Close prices' : 'Enter prices'}
              </Button>
              <Button
                className="h-7 bg-core text-xs text-white"
                disabled={editingPrices || lines.length === 0}
                title={editingPrices ? 'Save or discard the prices you are editing first.' : undefined}
                onClick={openConvertDialog}
              >
                Convert to PO
              </Button>
              <Button variant="outline" className="h-7 text-xs" onClick={duplicateRfq} disabled={duplicating}>
                {duplicating ? 'Copying...' : 'Duplicate'}
              </Button>
              <Button variant="outline" className="h-7 text-xs" onClick={() => setCancelDialogOpen(true)}>Cancel</Button>
              <Button variant="outline" className="h-7 text-xs" disabled title="Coming soon">Send</Button>
            </>
          )}
          {rfq.status === 'lost' && (
            <>
              <Button variant="outline" className="h-7 text-xs" onClick={() => setReopenDialogOpen(true)}>Reopen</Button>
              <Button variant="outline" className="h-7 text-xs" onClick={duplicateRfq} disabled={duplicating}>Duplicate</Button>
              <Button variant="outline" className="h-7 text-xs" onClick={() => setCancelDialogOpen(true)}>Cancel</Button>
            </>
          )}
          {['converted', 'cancelled'].includes(rfq.status) && (
            <Button variant="outline" className="h-7 text-xs" onClick={duplicateRfq} disabled={duplicating}>Duplicate</Button>
          )}
        </div>
      </header>

      <section className="rounded-sm border border-border bg-card">
        <dl className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div><dt className="text-[10px] text-muted-foreground">Supplier</dt><dd className="mt-1 text-xs font-medium text-foreground">{supplier?.name || '—'}</dd></div>
          <div><dt className="text-[10px] text-muted-foreground">Reply by</dt><dd className="mt-1 text-xs font-medium text-foreground">{formatRfqDate(rfq.reply_by)}</dd></div>
          <div><dt className="text-[10px] text-muted-foreground">Needed by</dt><dd className="mt-1 text-xs font-medium text-foreground">{formatRfqDate(rfq.needed_by)}</dd></div>
          <div><dt className="text-[10px] text-muted-foreground">Currency</dt><dd className="mt-1 text-xs font-medium text-foreground">{currency || '—'}</dd></div>
          <div><dt className="text-[10px] text-muted-foreground">Created</dt><dd className="mt-1 text-xs font-medium text-foreground">{formatRfqDate(rfq.created_at)}</dd></div>
          {rfq.status === 'lost' && (
            <div><dt className="text-[10px] text-muted-foreground">Lost on</dt><dd className="mt-1 text-xs font-medium text-foreground">{formatRfqDate(rfq.lost_at || rfq.updated_at)}</dd></div>
          )}
          {rfq.status === 'cancelled' && (
            <div className="sm:col-span-2"><dt className="text-[10px] text-muted-foreground">Cancel reason</dt><dd className="mt-1 whitespace-pre-wrap text-xs text-foreground">{rfq.cancel_reason || rfq.cancellation_reason || '—'}</dd></div>
          )}
          {rfq.status === 'converted' && convertedOrder && (
            <div><dt className="text-[10px] text-muted-foreground">Purchase order</dt><dd className="mt-1 text-xs font-medium">
              <Link href={`${ordersBase}/${convertedOrder.id}`} className="text-core hover:underline">
                {convertedOrder.order_number || convertedOrder.id}
              </Link>
            </dd></div>
          )}
          <div><dt className="text-[10px] text-muted-foreground">Quoted total</dt><dd className="mt-1 text-xs font-medium text-foreground">{lines.some((line) => line.quoted_unit_cost != null) ? formatCurrency(quotedTotal, currency) : '—'}</dd></div>
        </dl>
        {rfq.notes && (
          <div className="border-t border-border p-4">
            <p className="text-[10px] text-muted-foreground">Notes</p><p className="mt-1 whitespace-pre-wrap text-xs text-foreground">{rfq.notes}</p>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-sm border border-border bg-card">
        <h2 className="border-b border-border bg-muted px-4 py-2.5 text-xs font-semibold text-foreground">RFQ lines</h2>
        <div className="overflow-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead className="bg-muted text-[10px] font-semibold uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Product</th>
                <th className="px-3 py-2">Quantity</th>
                <th className="px-3 py-2">Suggested price</th>
                <th className="px-3 py-2">Notes</th>
                <th className="px-3 py-2">Quoted price</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {lines.map((line) => (
                <tr key={line.id}>
                  <td className="max-w-[320px] whitespace-normal break-words px-3 py-2 align-top text-[11px] font-medium uppercase text-foreground">{variantNames[line.variant] ? productName(line.variant) : 'Loading product...'}</td>
                  <td className="px-3 py-2 align-top text-foreground">{Number(line.quantity || 0).toLocaleString()} <span className="text-[10px] text-muted-foreground">{unitOf(line.variant)}</span></td>
                  <td className="px-3 py-2 text-muted-foreground">{line.target_unit_cost == null ? '—' : formatCurrency(Number(line.target_unit_cost), currency)}</td>
                  <td className="px-3 py-2 text-muted-foreground">{line.notes || '—'}</td>
                  <td className="px-3 py-2">
                    {editingPrices && rfq.status === 'open' ? (
                      <div className="flex items-center gap-1">
                        <span className="text-muted-foreground">{currency}</span>
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          value={prices[line.id] ?? ''}
                          onChange={(event) => setPrices((current) => ({ ...current, [line.id]: event.target.value }))}
                          className="h-7 w-32 text-xs"
                          aria-label={`Quoted price for ${variantNames[line.variant]?.display || 'line'}`}
                        />
                      </div>
                    ) : line.quoted_unit_cost == null ? '—' : formatCurrency(Number(line.quoted_unit_cost), currency)}
                  </td>
                </tr>
              ))}
              {lines.length === 0 && <tr><td colSpan={5} className="px-3 py-5 text-center text-muted-foreground">No lines.</td></tr>}
            </tbody>
          </table>
        </div>
        {editingPrices && rfq.status === 'open' && (
          <div className="grid gap-3 border-t border-border p-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-[11px] font-medium text-foreground">Quote reference
              <Input value={quoteFields.quote_reference} onChange={(event) => updateQuoteField('quote_reference', event.target.value)} className="mt-1 h-8 text-xs" />
            </label>
            <label className="text-[11px] font-medium text-foreground">Valid until
              <Input type="date" value={quoteFields.valid_until} onChange={(event) => updateQuoteField('valid_until', event.target.value)} className="mt-1 h-8 text-xs" />
            </label>
            <label className="text-[11px] font-medium text-foreground">Lead time (days)
              <Input type="number" min="0" step="1" value={quoteFields.lead_time_days} onChange={(event) => updateQuoteField('lead_time_days', event.target.value)} className="mt-1 h-8 text-xs" />
            </label>
            <label className="text-[11px] font-medium text-foreground">Payment terms
              <Input value={quoteFields.payment_terms} onChange={(event) => updateQuoteField('payment_terms', event.target.value)} className="mt-1 h-8 text-xs" />
            </label>
            <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-4">
              <Button variant="outline" className="h-7 text-xs" disabled={savingQuote} onClick={() => setEditingPrices(false)}>Discard</Button>
              <Button className="h-7 bg-core text-xs text-white" disabled={savingQuote} onClick={saveQuote}>
                {savingQuote ? 'Saving...' : 'Save prices'}
              </Button>
            </div>
          </div>
        )}
      </section>

      {rfq.status === 'lost' && (
        <p className="text-xs text-muted-foreground">Lost on {formatRfqDate(rfq.lost_at || rfq.updated_at)}.</p>
      )}

      {rfq.status === 'converted' && convertedOrder && (
        <p className="text-xs text-muted-foreground">
          Converted to <Link href={`${ordersBase}/${convertedOrder.id}`} className="text-core hover:underline">{convertedOrder.order_number || 'purchase order'}</Link>.
        </p>
      )}

      <Dialog open={convertOpen} onOpenChange={(open) => { if (!converting) setConvertOpen(open) }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Convert to purchase order</DialogTitle>
            <DialogDescription>
              Confirm the price the supplier quoted for each line. Suggested prices are filled in - change any that differ.
              This creates a purchase order draft you can review before the order is created.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[55vh] divide-y divide-border overflow-auto rounded-sm border border-border">
            {lines.map((line) => (
              <div key={line.id} className="flex items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="whitespace-normal break-words text-[10px] font-medium uppercase text-muted-foreground">{variantNames[line.variant] ? productName(line.variant) : 'Loading product...'}</p>
                  <p className="text-[10px] text-muted-foreground">Qty {Number(line.quantity || 0).toLocaleString()}</p>
                </div>
                <div className="flex w-56 shrink-0 items-center gap-1.5">
                  <span className="text-xs text-muted-foreground">{currency}</span>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    value={convertPrices[line.id] ?? ''}
                    onChange={(event) => setConvertPrices((current) => ({ ...current, [line.id]: event.target.value }))}
                    className="h-9 flex-1 text-sm"
                    aria-label={`Quoted price for ${variantNames[line.variant]?.display || 'line'}`}
                  />
                </div>
                <p className="w-24 shrink-0 text-right text-xs font-medium text-foreground">
                  {convertPrices[line.id] === '' || convertPrices[line.id] == null
                    ? '—'
                    : formatCurrency(Number(convertPrices[line.id]) * Number(line.quantity || 0), currency)}
                </p>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">Total (before tax): <span className="font-semibold text-foreground">{formatCurrency(convertTotal, currency)}</span></p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" className="h-8 text-xs" disabled={converting} onClick={() => setConvertOpen(false)}>Cancel</Button>
              <Button type="button" className="h-8 bg-core text-xs text-white" disabled={converting} onClick={confirmConvert}>
                {converting ? 'Creating draft...' : 'Confirm and create draft'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={reopenDialogOpen} onOpenChange={setReopenDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reopen RFQ</DialogTitle>
            <DialogDescription>Choose a new reply-by date, or leave it blank to use the default period.</DialogDescription>
          </DialogHeader>
          <form onSubmit={reopenRfq} className="space-y-4">
            <label className="block text-xs font-medium text-foreground">Reply by
              <Input type="date" value={replyBy} onChange={(event) => setReplyBy(event.target.value)} className="mt-1 h-8 text-xs" />
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" className="h-7 text-xs" onClick={() => setReopenDialogOpen(false)}>Cancel</Button>
              <Button type="submit" className="h-7 bg-core text-xs text-white" disabled={reopening}>{reopening ? 'Reopening...' : 'Reopen RFQ'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel RFQ</DialogTitle>
            <DialogDescription>Enter a reason for cancelling this RFQ.</DialogDescription>
          </DialogHeader>
          <form onSubmit={cancelRfq} className="space-y-4">
            <label className="block text-xs font-medium text-foreground">Reason <span className="text-red-500">*</span>
              <Textarea value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} className="mt-1 text-xs" rows={3} />
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" className="h-7 text-xs" onClick={() => setCancelDialogOpen(false)}>Keep RFQ</Button>
              <Button type="submit" variant="destructive" className="h-7 text-xs" disabled={cancelling || !cancelReason.trim()}>{cancelling ? 'Cancelling...' : 'Cancel RFQ'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}