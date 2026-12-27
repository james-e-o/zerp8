'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { getLineTotal } from '@/components/modules/sales/quotation-shared'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

// Tax per line. Every line of a quotation or sales order carries a SALES (output) tax code, chosen by the user,
// with no default. A pro forma and an invoice copy the code from the order line and show it read-only.

export const NO_TAX_MESSAGE =
  'Choose a tax code on every line. For an item that is not taxed, choose a 0% sales tax code. If there is none, create one under Tax codes first.'

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100

export function taxCodeById(taxCodes, id) {
  return (taxCodes || []).find((entry) => entry.id === id) || null
}

export function formatRate(rate) {
  const value = Number(rate || 0)
  return `${Number.isInteger(value) ? value : value.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}%`
}

// Quotations and orders have no discount, so a line's tax is simply its net amount times the rate.
export function lineTaxAmount(netAmount, taxCodes, taxCodeId) {
  const code = taxCodeById(taxCodes, taxCodeId)
  return code ? round2((Number(netAmount) || 0) * Number(code.rate || 0) / 100) : 0
}

// Loads the sales tax codes this branch can use on the given date (active, valid, output or both).
export function useOutputTaxCodes(branchId, onDate) {
  const [taxCodes, setTaxCodes] = useState([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!branchId) return
    let cancelled = false
    async function load() {
      const { data, error } = await supabase.rpc('get_selectable_tax_codes', { p_branch: branchId, p_direction: 'output', p_on_date: onDate || null })
      if (cancelled) return
      if (error) {
        console.error('Failed to load tax codes:', error)
        toast.error(error.message || 'Could not load the tax codes.')
        return
      }
      setTaxCodes(data || [])
      setLoaded(true)
    }
    load()
    return () => { cancelled = true }
  }, [branchId, onDate])

  return { taxCodes, loaded }
}

// The tax code dropdown of a line. No default: it starts empty and the user must choose.
export function TaxCodeSelect({ value, taxCodes, onChange, disabled = false }) {
  return (
    <Select value={value || undefined} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger className={`h-8 min-w-32 px-2 text-[10px] ${value ? '' : 'border-amber-400'}`}><SelectValue placeholder="Choose tax" /></SelectTrigger>
      <SelectContent>
        {taxCodes.length === 0 && <div className="px-2 py-1.5 text-[11px] text-muted-foreground">No sales tax codes. Create one under Tax codes.</div>}
        {taxCodes.map((entry) => <SelectItem key={entry.id} value={entry.id}>{entry.code} ({formatRate(entry.rate)})</SelectItem>)}
      </SelectContent>
    </Select>
  )
}

// The first line without a tax code, as a message the page can toast; '' when every line has one.
export function missingTaxMessage(rows, hasProduct = (row) => Boolean(row.variantId)) {
  return rows.some((row) => hasProduct(row) && !row.taxCodeId) ? NO_TAX_MESSAGE : ''
}

// Totals of a quotation or order: net subtotal, tax added up line by line, and the total.
export function computeTaxedTotals(items, taxCodes) {
  const lines = (items || []).filter((item) => item.variantId)
  const subtotal = lines.reduce((sum, item) => sum + getLineTotal(item), 0)
  const vat = lines.reduce((sum, item) => sum + lineTaxAmount(getLineTotal(item), taxCodes, item.taxCodeId), 0)
  return { subtotal, vat: round2(vat), total: round2(subtotal + vat) }
}
