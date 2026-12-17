'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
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
import { calcTax, useMoney, usePurchaseTaxCodes } from '@/components/modules/procurement/supplier-credit-shared'
import { useVariantNames } from '@/components/modules/procurement/purchase-catalog'

// Edit a supplier bill: route .../procurement/bills/[billId]/edit
//
// What can be changed depends on the bill's state (the database enforces the
// same rules, this page just doesn't offer what it would refuse):
//
//   unpaid / overdue / pending approval, nothing paid, no credit applied
//        (saving a pending bill withdraws its old approval request; if the
//        price is still outside tolerance a fresh request is opened)
//        -> everything: reference, dates, notes, and each line's quantity,
//           price and tax code (lines can also be removed).
//        Only changes that affect posting (lines, quantities, prices, tax codes,
//        the bill date) are a real amendment: they ask for a reason and a
//        confirmation, and while Accounting is active the posted entry is
//        reversed and the corrected one posted in the same save. The supplier
//        reference, notes and due date save on their own.
//        Tax is chosen per line. An old bill with one typed tax figure keeps it
//        ("legacy tax") until its lines are given tax codes.
//   partially paid, or any credit applied
//        -> only supplier reference, dates and notes. Money has already been
//           applied to the bill's total, so the amounts are locked.
//   paid, cancelled, draft
//        -> not editable. Correct a paid bill with a debit or credit note.
//
// Lines come in three kinds: lines on the purchase order, accepted extras
// (excess / unexpected goods), and items not in the catalog (no product yet:
// name, quantity, price and a note, kept unpayable). The first two cannot bill
// more than what is left. Items not in the catalog are linked to an order line
// from the bill page once the product exists.

const EDITABLE = ['unpaid', 'overdue', 'partially_paid', 'pending_approval']

const toDateInput = (value) => (value ? String(value).slice(0, 10) : '')

export default function EditBillPage() {
  const router = useRouter()
  const { u, companyId, branchId, billId } = useParams()
  const base = `/dashboard/company/${companyId}/branches/${branchId}/modules/procurement/bills`

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [bill, setBill] = useState(null)
  const [lines, setLines] = useState([]) // { id, kind, refId, variant, description, quantity, price, cap, removed }
  const [supplierReference, setSupplierReference] = useState('')
  const [billDate, setBillDate] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [notes, setNotes] = useState('')
  const [reason, setReason] = useState('')
  const [original, setOriginal] = useState({ billDate: '', lines: {} }) // what the page loaded, to see what changed
  const [storedCodes, setStoredCodes] = useState([]) // tax codes already on the bill, even if no longer selectable
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [submitErrorState, setSubmitErrorState] = useState('')
  // Every error shown inline is also shown as a toast.
  const setSubmitError = (message) => {
    setSubmitErrorState(message)
    if (message) toast.error(message)
  }
  const submitError = submitErrorState
  const money = useMoney()

  const { names: variantNames } = useVariantNames(lines.map((line) => line.variant).filter(Boolean))
  const { taxCodes } = usePurchaseTaxCodes(branchId, billDate)
  // Codes on offer: the ones valid on the bill date, plus any the bill already carries.
  const taxOptions = useMemo(() => {
    const seen = new Set(taxCodes.map((code) => code.id))
    return [...taxCodes, ...storedCodes.filter((code) => !seen.has(code.id))]
  }, [taxCodes, storedCodes])

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')

    const [{ data: billData, error: billError }, { data: lineData, error: lineError }] = await Promise.all([
      supabase
        .from('purchase_bills_view')
        .select(
          'id, bill_number, effective_status, issued_at, due_date, total, subtotal, tax, tax_is_legacy, updated_at, paid, credit_applied, supplier_reference, notes, supplier:suppliers(id, name), purchase_order:purchase_orders(id, order_number)'
        )
        .eq('id', billId)
        .eq('branch', branchId)
        .single(),
      supabase
        .from('purchase_bill_line_items')
        .select('id, description_snapshot, quantity, unit_price_snapshot, variant, purchase_order_line_item, purchase_receipt_hold, is_unlisted, unlisted_note, tax_code, tax_rate, tax_amount')
        .eq('purchase_bill', billId),
    ])

    if (billError || lineError || !billData) {
      console.error('Could not load this bill:', billError || lineError)
      toast.error(billError?.message || lineError?.message || 'Bill not found.')
      setLoadError(billError?.message || lineError?.message || 'Bill not found.')
      setLoading(false)
      return
    }

    // Tax codes the bill already carries (they may have been switched off since).
    const usedCodeIds = [...new Set((lineData || []).map((l) => l.tax_code).filter(Boolean))]
    if (usedCodeIds.length) {
      const { data: usedCodes, error: usedCodesError } = await supabase
        .from('tax_codes')
        .select('id, code, rate')
        .in('id', usedCodeIds)
      if (usedCodesError) {
        console.error('Could not read the tax codes on this bill:', usedCodesError)
        toast.error(usedCodesError.message || 'Could not read the tax codes on this bill.')
      }
      setStoredCodes(usedCodes || [])
    } else {
      setStoredCodes([])
    }

    const poLineIds = (lineData || []).map((l) => l.purchase_order_line_item).filter(Boolean)
    const holdIds = (lineData || []).map((l) => l.purchase_receipt_hold).filter(Boolean)

    const [{ data: poLines }, { data: holds }] = await Promise.all([
      poLineIds.length
        ? supabase.from('purchase_order_line_items').select('id, quantity_ordered, quantity_billed').in('id', poLineIds)
        : Promise.resolve({ data: [] }),
      holdIds.length
        ? supabase.from('quarantine_holds').select('id, hold_type, quantity, quantity_billed').in('id', holdIds)
        : Promise.resolve({ data: [] }),
    ])

    const poById = Object.fromEntries((poLines || []).map((l) => [l.id, l]))
    const holdById = Object.fromEntries((holds || []).map((h) => [h.id, h]))

    setBill(billData)
    setSupplierReference(billData.supplier_reference || '')
    setBillDate(toDateInput(billData.issued_at))
    setDueDate(toDateInput(billData.due_date))
    setNotes(billData.notes || '')
    setReason('')
    const loadedLines = (lineData || []).map((l) => {
        const current = Number(l.quantity || 0)
        if (l.is_unlisted) {
          return {
            id: l.id,
            kind: 'unlisted',
            purchase_order_line_item: null,
            purchase_receipt_hold: null,
            variant: null,
            description: l.description_snapshot || '',
            note: l.unlisted_note || '',
            quantity: String(current),
            price: String(l.unit_price_snapshot ?? ''),
            cap: Number.POSITIVE_INFINITY,
            removed: false,
            taxChoice: l.tax_code || 'none',
          }
        }
        const isHold = Boolean(l.purchase_receipt_hold)
        const source = isHold ? holdById[l.purchase_receipt_hold] : poById[l.purchase_order_line_item]
        // What this bill may bill at most: what is left to bill, plus what
        // this bill itself already covers.
        const cap = source
          ? isHold
            ? Number(source.quantity || 0) - Number(source.quantity_billed || 0) + current
            : Number(source.quantity_ordered || 0) - Number(source.quantity_billed || 0) + current
          : current
        return {
          id: l.id,
          kind: isHold ? (holdById[l.purchase_receipt_hold]?.hold_type === 'excess' ? 'excess' : 'unexpected') : 'order',
          purchase_order_line_item: l.purchase_order_line_item,
          purchase_receipt_hold: l.purchase_receipt_hold,
          variant: l.variant,
          description: l.description_snapshot || '',
          quantity: String(current),
          price: String(l.unit_price_snapshot ?? ''),
          cap,
          removed: false,
          taxChoice: l.tax_code || 'none',
        }
      })
    setLines(loadedLines)
    setOriginal({
      billDate: toDateInput(billData.issued_at),
      lines: Object.fromEntries(
        loadedLines.map((line) => [
          line.id,
          { quantity: Number(line.quantity), price: Number(line.price), taxChoice: line.taxChoice, description: line.description, note: line.note || '' },
        ])
      ),
    })
    setLoading(false)
  }, [billId, branchId])

  useEffect(() => {
    load()
  }, [load])

  const status = bill?.effective_status
  const amountsLocked = Number(bill?.paid || 0) > 0 || Number(bill?.credit_applied || 0) > 0
  const editable = bill && EDITABLE.includes(status)

  const computed = useMemo(
    () =>
      lines.map((line) => {
        const quantity = Number(line.quantity || 0)
        const price = Number(line.price || 0)
        const total = line.removed ? 0 : quantity * price
        const taxCode = line.taxChoice === 'none' ? null : taxOptions.find((code) => code.id === line.taxChoice) || null
        return {
          ...line,
          q: quantity,
          p: price,
          total,
          taxCode,
          taxAmount: calcTax(total, taxCode?.rate),
          over: !line.removed && quantity > line.cap,
        }
      }),
    [lines, taxOptions]
  )

  const subtotal = computed.reduce((sum, line) => sum + line.total, 0)
  // An old bill keeps its one typed tax figure until a line is given a tax code.
  const anyCodeChosen = computed.some((line) => !line.removed && line.taxCode)
  const keepsLegacyTax = Boolean(bill?.tax_is_legacy) && !anyCodeChosen
  const taxTotal = amountsLocked || keepsLegacyTax
    ? Number(bill?.tax || 0)
    : Math.round(computed.reduce((sum, line) => sum + (line.removed ? 0 : line.taxAmount), 0) * 100) / 100
  const taxByCode = Object.values(
    computed
      .filter((line) => !line.removed && line.taxCode && line.taxAmount > 0)
      .reduce((groups, line) => {
        const id = line.taxCode.id
        groups[id] = groups[id] || { id, label: `${line.taxCode.code} (${Number(line.taxCode.rate)}%)`, amount: 0 }
        groups[id].amount += line.taxAmount
        return groups
      }, {})
  ).map((row) => ({ ...row, amount: Math.round(row.amount * 100) / 100 }))
  const total = amountsLocked ? Number(bill?.total || 0) : subtotal + taxTotal
  const hasOver = computed.some((line) => line.over)
  const unpayableTotal = computed
    .filter((line) => line.kind === 'unlisted' && !line.removed)
    .reduce((sum, line) => sum + line.total + line.taxAmount, 0)
  const activeLines = computed.filter((line) => !line.removed)

  const updateLine = (id, patch) =>
    setLines((prev) => prev.map((line) => (line.id === id ? { ...line, ...patch } : line)))

  // What differs from the loaded bill. Only lines, quantities, prices, tax codes and the bill
  // date affect posting; reference, notes and due date do not.
  const linesChanged =
    !amountsLocked &&
    computed.some((line) => {
      const before = original.lines[line.id]
      if (!before) return true
      return (
        line.removed ||
        line.q !== before.quantity ||
        line.p !== before.price ||
        line.taxChoice !== before.taxChoice ||
        (line.kind === 'unlisted' && (line.description !== before.description || String(line.note || '') !== before.note))
      )
    })
  const billDateChanged = billDate !== original.billDate
  const postingChanged = linesChanged || billDateChanged
  const removedCount = computed.filter((line) => line.removed).length

  const validateChanges = () => {
    if (!amountsLocked && linesChanged) {
      if (activeLines.length === 0) return 'A bill needs at least one line. To remove the whole bill, cancel it instead.'
      if (activeLines.some((line) => !(line.q > 0))) {
        return 'Every line needs a quantity above zero. Remove the line if it is not on this bill.'
      }
      const badUnlisted = activeLines.find(
        (line) => line.kind === 'unlisted' && (!line.description.trim() || String(line.note || '').trim().length < 10)
      )
      if (badUnlisted) return 'An item that is not in the catalog needs a name and a note of at least 10 characters.'
      if (hasOver) return 'One or more lines bill more than what is left to bill. Fix the lines shown in red.'
    }
    return ''
  }

  // Save changes: a change that affects posting asks for confirmation first.
  const handleSaveClick = () => {
    setSubmitError('')
    const problem = validateChanges()
    if (problem) {
      setSubmitError(problem)
      return
    }
    if (postingChanged) {
      setConfirmOpen(true)
      return
    }
    handleSave()
  }

  const handleSave = async () => {
    setSubmitError('')
    setConfirmOpen(false)

    const problem = validateChanges()
    if (problem) {
      setSubmitError(problem)
      return
    }

    setSaving(true)

    const payload = {
      p_bill: billId,
      p_supplier_reference: supplierReference || null,
      p_bill_date: billDate || null,
      p_due_date: dueDate || null,
      p_notes: notes || null,
      p_reason: reason.trim() || null,
      // The bill as this page loaded it: if somebody saved it since, the database refuses.
      p_expected_updated_at: bill.updated_at || null,
      // No lines sent = header only (reference, dates, notes). Lines are sent only when they changed.
      p_line_items: amountsLocked || !linesChanged
        ? null
        : activeLines.map((line) => ({
            ...(line.kind === 'unlisted' ? { unlisted: true, unlisted_note: String(line.note || '').trim() } : {}),
            purchase_order_line_item: line.purchase_order_line_item || null,
            purchase_receipt_hold: line.purchase_receipt_hold || null,
            variant: line.variant,
            description_snapshot: line.description,
            quantity: line.q,
            unit_price_snapshot: line.p,
            tax_code: line.taxCode?.id || null,
          })),
    }

    const { data, error } = await supabase.rpc('update_purchase_bill', payload)
    setSaving(false)

    if (error) {
      const message = error.message || 'Could not save this bill.'
      console.error('update_purchase_bill failed:', error)
      setSubmitError(message)
      toast.error(message)
      return
    }

    if (data?.needs_approval) {
      toast.warning('Bill saved and sent for approval. Its price is outside the allowed tolerance, so it cannot be paid until it is approved.')
    } else {
      toast.success('Bill saved.')
    }
    router.push(`${base}/${billId}`)
  }

  if (loading) return <p className="p-6 text-xs text-gray-400">Loading bill...</p>
  if (loadError || !bill) return <p className="p-6 text-xs text-red-600">{loadError || 'Bill not found.'}</p>

  if (!editable) {
    const why =
      status === 'paid'
        ? 'This bill is fully paid. To correct it, record a debit note or supplier credit.'
        : status === 'cancelled'
          ? 'This bill is cancelled and can no longer be changed.'
          : status === 'draft'
            ? 'This is a draft. Open it from Draft Bills to continue it.'
            : 'This bill cannot be edited in its current state.'
    return (
      <div className="space-y-3 p-6">
        <h1 className="text-base font-bold text-slate-900">{bill.bill_number}</h1>
        <p className="text-xs text-gray-600">{why}</p>
        <Button type="button" variant="outline" className="h-6 text-xs" onClick={() => router.push(`${base}/${billId}`)}>
          Back to bill
        </Button>
      </div>
    )
  }

  return (
    <div className="flex w-full max-w-none flex-col space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-base font-bold tracking-tight text-slate-900">Edit {bill.bill_number}</h1>
          <p className="text-xs text-gray-500">
            {bill.supplier?.name} · {bill.purchase_order?.order_number}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button type="button" variant="outline" className="h-6 text-xs" onClick={() => router.push(`${base}/${billId}`)}>
            Cancel
          </Button>
          <Button
            type="button"
            className="h-6 bg-core text-xs text-white hover:bg-core/90"
            disabled={saving || (!amountsLocked && hasOver)}
            onClick={handleSaveClick}
          >
            {saving ? 'Saving...' : 'Save changes'}
          </Button>
        </div>
      </div>

      {submitError && <p className="text-xs text-red-600">{submitError}</p>}

      {amountsLocked && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-4 text-amber-800">
          {Number(bill.paid || 0) > 0 ? 'Payments' : 'A credit'} {Number(bill.paid || 0) > 0 && Number(bill.credit_applied || 0) > 0 ? 'and credit have' : 'has'} already been applied to this bill, so
          its lines and amounts are locked. You can change the supplier reference, dates and notes. To correct
          the amounts, use a debit note or supplier credit.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
        <label className="col-span-2 text-xs font-medium text-gray-800 lg:col-span-1">
          Supplier's invoice/reference number
          <Input
            value={supplierReference}
            onChange={(event) => setSupplierReference(event.target.value)}
            className="mt-1 h-auto w-full text-sm"
          />
        </label>
        <label className="text-xs font-medium text-gray-800">
          Bill date
          <Input type="date" value={billDate} onChange={(e) => setBillDate(e.target.value)} className="mt-1 h-auto w-full text-sm" />
        </label>
        <label className="text-xs font-medium text-gray-800">
          Due date
          <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="mt-1 h-auto w-full text-sm" />
        </label>
      </div>

      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-gray-800">Line items</h2>
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full min-w-[820px] text-xs">
            <thead className="bg-gray-50 text-[11px] text-gray-600">
              <tr>
                <th className="px-3 py-2 text-left">Item</th>
                <th className="px-3 py-2 text-right">Quantity</th>
                <th className="px-3 py-2 text-right">Price</th>
                <th className="px-3 py-2 text-left">Tax</th>
                <th className="px-3 py-2 text-right">Line total</th>
                {!amountsLocked && <th className="w-9 px-3 py-2" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {computed.map((line) => (
                <tr key={line.id} className={line.removed ? 'bg-gray-50/70 opacity-50' : ''}>
                  <td className="max-w-[260px] px-3 py-2">
                    {line.kind === 'unlisted' && !amountsLocked ? (
                      <div className="space-y-1">
                        <Input
                          value={line.description}
                          disabled={line.removed}
                          onChange={(event) => updateLine(line.id, { description: event.target.value })}
                          className="h-7 text-xs"
                          aria-label="Item name"
                        />
                        <Input
                          value={line.note}
                          disabled={line.removed}
                          onChange={(event) => updateLine(line.id, { note: event.target.value })}
                          className="h-7 text-xs"
                          placeholder="Why it is not in the catalog"
                          aria-label="Note"
                        />
                      </div>
                    ) : (
                      <p className="text-[10px] leading-[1.15] text-gray-800">
                        {variantNames[line.variant]?.display || line.description || '—'}
                      </p>
                    )}
                    {line.kind === 'unlisted' && (
                      <span className="mt-0.5 inline-flex rounded-sm bg-red-100 px-1.5 py-0.5 text-[9px] font-medium text-red-800">
                        Not in catalog · unpayable
                      </span>
                    )}
                    {line.kind !== 'order' && line.kind !== 'unlisted' && (
                      <span className="mt-0.5 inline-flex rounded-sm bg-amber-100 px-1.5 py-0.5 text-[9px] font-medium text-amber-800">
                        {line.kind === 'excess' ? 'Excess' : 'Not on order'}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {amountsLocked ? (
                      line.q
                    ) : (
                      <>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          max={line.cap}
                          disabled={line.removed}
                          value={line.quantity}
                          onChange={(event) => updateLine(line.id, { quantity: event.target.value })}
                          aria-invalid={line.over}
                          className={`h-7 w-24 text-right text-xs ${
                            line.over ? 'border-red-500 text-red-600 focus-visible:ring-red-500' : ''
                          }`}
                        />
                        {line.over && <p className="mt-0.5 text-[10px] text-red-600">Max {line.cap}</p>}
                      </>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {amountsLocked ? (
                      money(line.p)
                    ) : (
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        disabled={line.removed}
                        value={line.price}
                        onChange={(event) => updateLine(line.id, { price: event.target.value })}
                        className="h-7 w-28 text-right text-xs"
                      />
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {amountsLocked ? (
                      <span className="text-gray-700">
                        {line.taxCode ? `${line.taxCode.code} (${Number(line.taxCode.rate)}%)` : 'No tax'}
                      </span>
                    ) : (
                      <Select
                        value={line.taxChoice}
                        onValueChange={(value) => updateLine(line.id, { taxChoice: value })}
                        disabled={line.removed}
                      >
                        <SelectTrigger className="h-7 w-32 text-xs">
                          <SelectValue placeholder="No tax" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No tax</SelectItem>
                          {taxOptions.map((code) => (
                            <SelectItem key={code.id} value={code.id}>
                              {code.code} · {Number(code.rate)}%
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right font-medium text-gray-800">
                    {amountsLocked ? money(line.q * line.p) : line.removed ? '—' : money(line.total)}
                  </td>
                  {!amountsLocked && (
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        onClick={() => updateLine(line.id, { removed: !line.removed })}
                        className="text-gray-400 hover:text-red-600"
                        aria-label={line.removed ? 'Keep this line' : 'Remove this line'}
                        title={line.removed ? 'Keep this line' : 'Remove this line'}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!amountsLocked && (
          <p className="text-[11px] text-gray-500">
            To add more goods to a bill, raise a separate bill for them.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-lg border border-gray-200 bg-gray-50/60 p-3 sm:grid-cols-3 sm:items-end sm:gap-4">
        <div>
          <p className="text-xs font-medium text-gray-700">Subtotal</p>
          <p className="mt-1 text-sm text-gray-800">{money(amountsLocked ? Number(bill.subtotal || 0) : subtotal)}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-gray-700">
            Tax
            {(amountsLocked || keepsLegacyTax) && bill.tax_is_legacy && (
              <span className="ml-1.5 rounded-sm bg-amber-100 px-1.5 py-0.5 text-[9px] font-medium text-amber-800">
                Legacy tax
              </span>
            )}
          </p>
          {amountsLocked || keepsLegacyTax ? (
            <div>
              <p className="mt-1 text-sm text-gray-800">{money(Number(bill.tax || 0))}</p>
              {bill.tax_is_legacy && (
                <p className="mt-0.5 text-[10px] leading-4 text-gray-500">
                  {amountsLocked
                    ? 'One tax figure typed on this bill before tax codes existed.'
                    : 'One tax figure typed on this bill before tax codes existed. Choose a tax code on the lines to replace it.'}
                </p>
              )}
            </div>
          ) : taxByCode.length === 0 ? (
            <p className="mt-1 text-sm text-gray-800">{money(0)}</p>
          ) : (
            <div className="mt-1 space-y-0.5">
              {taxByCode.map((row) => (
                <p key={row.id} className="flex justify-between gap-3 text-sm text-gray-800">
                  <span>{row.label}</span>
                  <span>{money(row.amount)}</span>
                </p>
              ))}
            </div>
          )}
        </div>
        <div className="flex flex-col gap-0.5 border-t border-gray-200 pt-3 sm:border-t-0 sm:pt-0 sm:text-right">
          <span className="text-xs font-medium text-gray-700">Total</span>
          <span className="text-xl font-bold tracking-tight text-slate-900">{money(total)}</span>
          {unpayableTotal > 0 && (
            <span className="text-xs font-medium text-red-700">Not yet posted: {money(unpayableTotal)}</span>
          )}
        </div>
      </div>

      <label className="text-xs font-medium text-gray-700">
        Notes
        <Textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className="mt-1 min-h-24 bg-white text-xs"
        />
      </label>

      {postingChanged && (
        <label className="text-xs font-medium text-gray-700">
          Reason for the change
          <Textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Why the lines, prices, tax or bill date are being changed. Kept on the bill's history."
            className="mt-1 min-h-16 bg-white text-xs"
          />
          <span className="mt-1 block text-[11px] font-normal leading-4 text-gray-500">
            Required while Accounting is active, because the posted entry for this bill is reversed and the
            corrected one is posted when you save.
          </span>
        </label>
      )}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">Save these changes to {bill.bill_number}?</AlertDialogTitle>
            <AlertDialogDescription className="text-xs">
              These changes affect what is posted for this bill. While Accounting is active, the posted entry is
              reversed and the corrected entry is posted together, when you press Save. Nothing changes until then.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1 text-xs text-gray-700">
            <p>
              Total: {money(Number(bill.total || 0))} → <span className="font-semibold">{money(total)}</span>
            </p>
            <p>
              Tax: {money(Number(bill.tax || 0))} → <span className="font-semibold">{money(taxTotal)}</span>
            </p>
            {removedCount > 0 && <p>{removedCount} line{removedCount === 1 ? '' : 's'} removed.</p>}
            {billDateChanged && <p>Bill date: {original.billDate || '—'} → {billDate || '—'}</p>}
            {reason.trim() ? <p>Reason: {reason.trim()}</p> : <p className="text-amber-700">No reason entered.</p>}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-7 text-xs">Go back</AlertDialogCancel>
            <AlertDialogAction
              className="h-7 bg-core text-xs text-white hover:bg-core/90"
              disabled={saving}
              onClick={handleSave}
            >
              Save changes
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}