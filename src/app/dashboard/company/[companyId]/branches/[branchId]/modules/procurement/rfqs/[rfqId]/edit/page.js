'use client'

import { useContext, useEffect, useMemo, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { BranchContext } from '@/app/dashboard/company/[companyId]/branches/[branchId]/branchContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select'
import { usePurchaseCatalog, useSuppliers } from '@/components/modules/procurement/purchase-catalog'
import SupplierCreateSheet from '@/components/modules/procurement/supplier-create-sheet'
import { useBranchWarehouses } from '@/components/modules/procurement/use-branch-warehouses'
import RfqLineItemsTable from '@/components/modules/procurement/rfq-line-items-table'
import { callRfqRpc, getRfqId } from '@/components/modules/procurement/rfq-utils'
import supabase from '@/config/supabaseClient'

const blankLine = () => ({ variantId: '', quantity: 1, targetCost: '', notes: '' })
const CREATE_SUPPLIER_OPTION = '__create_supplier__'

export default function EditRfqPage() {
  const router = useRouter()
  const { companyId, branchId, rfqId } = useParams()
  const { currentBranch } = useContext(BranchContext) || {}
  const base = `/dashboard/company/${companyId}/branches/${branchId}/modules/procurement/rfqs`
  const [name, setName] = useState('')
  const [supplierId, setSupplierId] = useState('')
  // Branch currency only (company ruling): shown, not chosen.
  const [currency, setCurrency] = useState(currentBranch?.base_currency || '')
  const [deliveryWarehouse, setDeliveryWarehouse] = useState('')
  const { warehouses: branchWarehouses } = useBranchWarehouses(branchId)
  const [replyBy, setReplyBy] = useState('')
  const [neededBy, setNeededBy] = useState('')
  const [notes, setNotes] = useState('')
  const [items, setItems] = useState([blankLine()])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [rfqNumber, setRfqNumber] = useState('')
  const [supplierSheetOpen, setSupplierSheetOpen] = useState(false)
  const [createdSupplier, setCreatedSupplier] = useState(null)

  const { suppliers, loading: suppliersLoading, error: suppliersError } = useSuppliers(companyId)
  const { catalog, loading: catalogLoading, error: catalogError } = usePurchaseCatalog(branchId)
  const suppliersForSelect = useMemo(() => {
    if (!createdSupplier || suppliers.some((supplier) => supplier.id === createdSupplier.id)) return suppliers
    return [...suppliers, createdSupplier].sort((a, b) => a.name.localeCompare(b.name))
  }, [createdSupplier, suppliers])

  const duplicateProductKeys = useMemo(() => {
    const counts = new Map()
    items.forEach((item) => {
      if (!item.variantId) return
      counts.set(item.variantId, (counts.get(item.variantId) || 0) + 1)
    })
    return [...counts].filter(([, count]) => count > 1).map(([id]) => id)
  }, [items, catalog])

  useEffect(() => {
    if (!currency && currentBranch?.base_currency) setCurrency(currentBranch.base_currency)
  }, [currency, currentBranch?.base_currency])

  useEffect(() => {
    if (catalogError) toast.error(catalogError)
  }, [catalogError])

  useEffect(() => {
    if (suppliersError) {
      console.error('Failed to load RFQ suppliers:', suppliersError)
      toast.error(suppliersError)
    }
  }, [suppliersError])

  useEffect(() => {
    let cancelled = false

    async function loadDraft() {
      setLoading(true)
      try {
        const { data: row, error } = await supabase
          .from('rfqs')
          .select('*')
          .eq('id', rfqId)
          .eq('branch', branchId)
          .maybeSingle()
        if (error) throw error
        if (!row) throw new Error('RFQ not found.')
        if (row.status !== 'draft') {
          router.replace(`${base}/${rfqId}`)
          throw new Error('Only draft RFQs can be edited.')
        }

        const { data: lineRows, error: linesError } = await supabase
          .from('rfq_line_items')
          .select('*')
          .eq('rfq', rfqId)
        if (linesError) throw linesError
        if (cancelled) return

        setRfqNumber(row.rfq_number || '')
        setName(row.name || '')
        setDeliveryWarehouse(row.delivery_warehouse || '')
        setSupplierId(row.supplier || '')
        setCurrency(row.currency || currentBranch?.base_currency || '')
        setReplyBy(row.reply_by ? String(row.reply_by).slice(0, 10) : '')
        setNeededBy(row.needed_by ? String(row.needed_by).slice(0, 10) : '')
        setNotes(row.notes || '')
        setItems((lineRows || []).length
          ? lineRows.map((line) => ({
              variantId: line.variant || '',
              quantity: line.quantity ?? 1,
              targetCost: line.target_unit_cost == null ? '' : String(line.target_unit_cost),
              notes: line.notes || '',
            }))
          : [blankLine()])
      } catch (error) {
        console.error('Failed to load RFQ draft:', error)
        if (!cancelled) {
          const message = error.message || 'Could not load this RFQ draft.'
          setSubmitError(message)
          toast.error(message)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadDraft()
    return () => {
      cancelled = true
    }
  }, [rfqId, branchId, base, currentBranch?.base_currency, router])

  const submit = async (complete) => {
    setSubmitError('')
    if (complete && suppliersForSelect.length === 0) {
      if (suppliersLoading) {
        const message = 'Suppliers are still loading. Please try again.'
        setSubmitError(message)
        toast.error(message)
        return
      }
      setSupplierSheetOpen(true)
      return
    }
    if (complete && !supplierId) {
      const message = 'Select a supplier.'
      setSubmitError(message)
      toast.error(message)
      return
    }
    if (duplicateProductKeys.length > 0) {
      const message = 'Each variant can appear only once on an RFQ.'
      setSubmitError(message)
      toast.error(message)
      return
    }

    setSaving(true)
    try {
      const result = await callRfqRpc('rfq_save', {
        p_branch: branchId,
        p_rfq: rfqId,
        p_fields: {
          name: name.trim() || null,
          supplier: supplierId || null,
          currency: currency || null,
          delivery_warehouse: deliveryWarehouse || null,
          reply_by: replyBy || null,
          needed_by: neededBy || null,
          notes: notes || null,
        },
        p_lines: items
          .filter((item) => item.variantId)
          .map((item) => ({
            variant: item.variantId,
            quantity: Number(item.quantity),
            target_unit_cost: item.targetCost === '' || item.targetCost == null ? null : Number(item.targetCost),
            notes: item.notes || null,
          })),
        p_complete: complete,
      })

      const savedId = getRfqId(result) || rfqId
      if (!savedId) throw new Error('The saved RFQ did not return an RFQ ID.')

      if (complete) {
        toast.success('RFQ created')
        router.push(`${base}/${savedId}`)
      } else {
        toast.success('Draft saved')
      }
    } catch (error) {
      console.error('Failed to save RFQ:', error)
      const message = error.message || 'Could not save this RFQ.'
      setSubmitError(message)
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p className="p-4 text-xs text-muted-foreground">Loading RFQ draft...</p>

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-sm font-bold tracking-tight text-foreground">Edit RFQ draft</h1>
          <p className="text-xs text-muted-foreground">{rfqNumber ? `${rfqNumber} · ` : ''}Request prices from one supplier.</p>
        </div>
        <Button type="button" variant="outline" className="h-7 text-xs" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>

      {submitError && <p className="text-xs text-red-600">{submitError}</p>}

      <form
        className="flex min-h-0 grow flex-col gap-3 overflow-hidden"
        onSubmit={(event) => {
          event.preventDefault()
          submit(true)
        }}
      >
        <div className="grid shrink-0 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-xs font-medium text-foreground">
            Title / reference <span className="font-normal text-muted-foreground">(optional)</span>
            <Input value={name} onChange={(event) => setName(event.target.value)} className="mt-1 h-8 text-xs" placeholder="e.g. January restock" />
          </label>
          <label className="text-xs font-medium text-foreground">
            Supplier <span className="text-red-500">*</span>
            <Select
              value={supplierId || undefined}
              onValueChange={(value) => {
                if (value === CREATE_SUPPLIER_OPTION) {
                  setSupplierSheetOpen(true)
                  return
                }
                setSupplierId(value)
              }}
            >
              <SelectTrigger className="mt-1 h-8 w-full px-2 text-xs">
                <SelectValue placeholder={suppliersLoading ? 'Loading suppliers...' : 'Select supplier'} />
              </SelectTrigger>
              <SelectContent>
                {suppliersForSelect.map((supplier) => (
                  <SelectItem key={supplier.id} value={supplier.id}>{supplier.name}</SelectItem>
                ))}
                <SelectSeparator />
                <SelectItem
                  value={CREATE_SUPPLIER_OPTION}
                  className="h-6 rounded-sm py-0 text-[11px] font-normal text-muted-foreground"
                >
                  Create one
                </SelectItem>
              </SelectContent>
            </Select>
          </label>
          <label className="text-xs font-medium text-foreground">
            Delivery warehouse
            <select
              value={deliveryWarehouse}
              onChange={(event) => setDeliveryWarehouse(event.target.value)}
              className="mt-1 h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="">Not specified</option>
              {branchWarehouses.map((warehouse) => (
                <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>
              ))}
            </select>
          </label>
          <div className="text-xs font-medium text-foreground">
            Currency
            <p className="mt-1 flex h-8 items-center rounded-md border border-input bg-muted px-2 text-xs text-muted-foreground">{currency || '—'}</p>
          </div>
          <label className="text-xs font-medium text-foreground">
            Reply by
            <Input type="date" value={replyBy} onChange={(event) => setReplyBy(event.target.value)} className="mt-1 h-8 text-xs" />
          </label>
          <label className="text-xs font-medium text-foreground">
            Needed by
            <Input type="date" value={neededBy} onChange={(event) => setNeededBy(event.target.value)} className="mt-1 h-8 text-xs" />
          </label>
        </div>

        <div className="flex min-h-0 grow flex-col overflow-hidden">
          {catalogError ? (
            <p className="text-xs text-red-600">{catalogError}</p>
          ) : catalogLoading ? (
            <p className="text-xs text-muted-foreground">Loading products...</p>
          ) : (
            <RfqLineItemsTable
              items={items}
              setItems={setItems}
              catalog={catalog}
              currency={currency}
              branchId={branchId}
              warehouseId={deliveryWarehouse}
              warehouseLabel={branchWarehouses.find((warehouse) => warehouse.id === deliveryWarehouse)?.name || 'this branch'}
            />
          )}
        </div>

        <div className="flex shrink-0 flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
          <Input
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Notes (optional)"
            aria-label="Notes"
            className="h-8 w-full text-xs sm:max-w-md"
          />
          <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" className="h-8 text-xs" disabled={saving} onClick={() => submit(false)}>
            {saving ? 'Saving...' : 'Save draft'}
          </Button>
          <Button type="submit" className="h-8 bg-core text-xs text-white" disabled={saving || catalogLoading}>
            {saving ? 'Saving...' : 'Save RFQ'}
          </Button>
          </div>
        </div>
      </form>

      <SupplierCreateSheet
        open={supplierSheetOpen}
        onOpenChange={setSupplierSheetOpen}
        companyId={companyId}
        branchId={branchId}
        onCreated={(supplier) => {
          setCreatedSupplier(supplier)
          setSupplierId(supplier.id)
        }}
      />
    </div>
  )
}