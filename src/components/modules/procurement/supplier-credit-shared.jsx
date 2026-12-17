'use client'

import { useContext, useEffect, useState } from 'react'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { BranchContext } from '@/app/dashboard/company/[companyId]/branches/[branchId]/branchContext'
import { formatCurrency } from '@/components/modules/procurement/dummy-data'

// Small pieces shared by the Procurement pages (bills, supplier credits, payments,
// refunds, returns, orders), so they all format money, name statuses and show
// results the same way.

// ---------------------------------------------------------------------------
// Money: the branch pattern. The branch's base currency code, its symbol looked up
// in the currencies table (once per code, then cached), the shared formatCurrency,
// and the code itself when the symbol cannot be found. A failed lookup shows a toast.
// ---------------------------------------------------------------------------

const symbolCache = new Map()
const symbolRequests = new Map()
const symbolFailed = new Set()

function loadSymbol(code) {
  if (symbolCache.has(code)) return Promise.resolve(symbolCache.get(code))
  if (symbolRequests.has(code)) return symbolRequests.get(code)

  const request = supabase
    .from('currencies')
    .select('code, symbol')
    .eq('code', code)
    .maybeSingle()
    .then(({ data, error }) => {
      symbolRequests.delete(code)
      if (error) {
        console.error('Could not read the currency symbol:', error)
        if (!symbolFailed.has(code)) {
          symbolFailed.add(code)
          toast.error(`Could not load the symbol for ${code}. Amounts are shown with the currency code.`)
        }
        return ''
      }
      const symbol = data?.symbol || ''
      symbolCache.set(code, symbol)
      return symbol
    })
  symbolRequests.set(code, request)
  return request
}

// { code, symbol } of the current branch's base currency.
export function useBranchCurrencyInfo() {
  const { currentBranch } = useContext(BranchContext) || {}
  const code = currentBranch?.base_currency || ''
  const [symbol, setSymbol] = useState(() => (code ? symbolCache.get(code) || '' : ''))

  useEffect(() => {
    let cancelled = false
    if (!code) {
      setSymbol('')
      return undefined
    }
    loadSymbol(code).then((value) => {
      if (!cancelled) setSymbol(value)
    })
    return () => {
      cancelled = true
    }
  }, [code])

  return { code, symbol }
}

// amount -> "$1,234" style text in the branch currency.
export function useMoney() {
  const { code, symbol } = useBranchCurrencyInfo()
  return (amount) => formatCurrency(Number(amount || 0), code, symbol)
}

// ---------------------------------------------------------------------------
// Tax codes a purchase document may offer (active, valid on the date, purchase side).
// ---------------------------------------------------------------------------

export function usePurchaseTaxCodes(branchId, onDate) {
  const [taxCodes, setTaxCodes] = useState([])
  const [loading, setLoading] = useState(true)
  const day = onDate ? String(onDate).slice(0, 10) : ''

  useEffect(() => {
    let cancelled = false
    if (!branchId) {
      setTaxCodes([])
      setLoading(false)
      return undefined
    }
    setLoading(true)
    supabase
      .rpc('get_selectable_tax_codes', { p_branch: branchId, p_direction: 'input', p_on_date: day || null })
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          console.error('Could not load tax codes:', error)
          toast.error(error.message || 'Could not load the tax codes.')
          setTaxCodes([])
        } else {
          setTaxCodes(data || [])
        }
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [branchId, day])

  return { taxCodes, loading }
}

// Tax on a base amount, to 2 decimals (the same rounding the database uses).
export function calcTax(base, rate) {
  return Math.round((Number(base || 0) * Number(rate || 0)) / 100 * 100) / 100
}

// ---------------------------------------------------------------------------
// Paying accounts ("Paid from"): the branch's bank and cash accounts when Accounting
// provides them. An empty list means the selector is not shown.
// ---------------------------------------------------------------------------

export function usePaymentAccounts(branchId) {
  const [accounts, setAccounts] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    if (!branchId) {
      setAccounts([])
      setLoading(false)
      return undefined
    }
    setLoading(true)
    supabase.rpc('get_payment_accounts', { p_branch: branchId }).then(({ data, error }) => {
      if (cancelled) return
      if (error) {
        console.error('Could not load the payment accounts:', error)
        toast.error(error.message || 'Could not load the bank and cash accounts.')
        setAccounts([])
      } else {
        setAccounts(Array.isArray(data) ? data : [])
      }
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [branchId])

  return { accounts, loading }
}

// The method codes the database accepts, with their labels.
export const PAYMENT_METHODS = [
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'cash', label: 'Cash' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'card', label: 'Card' },
  { value: 'other', label: 'Other' },
]

export function methodLabel(value) {
  return PAYMENT_METHODS.find((method) => method.value === value)?.label || value || '—'
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10)
}

export function formatDate(value) {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString()
}

export function Pill({ className = 'bg-muted text-muted-foreground', children }) {
  return (
    <span className={`inline-flex items-center rounded-sm px-1.5 py-0.5 text-[10px] font-medium ${className}`}>
      {children}
    </span>
  )
}

export const CREDIT_TYPES = {
  credit_note: { label: 'Credit note', className: 'bg-emerald-50 text-emerald-700' },
  debit_note: { label: 'Debit note (ours)', className: 'bg-amber-50 text-amber-800' },
  refund: { label: 'Refund', className: 'bg-sky-50 text-sky-700' },
}

export const RESOLUTION_LABELS = {
  credit_note: 'Credit note',
  refund: 'Refund',
  replacement: 'Replacement',
  debit_note: 'Our debit note',
  write_off: 'Written off',
  rejected: 'Refused by supplier',
}

export const RETURN_STATUS = {
  draft: { label: 'Draft', className: 'bg-gray-100 text-gray-700' },
  pending_approval: { label: 'Pending approval', className: 'bg-amber-100 text-amber-800' },
  approved: { label: 'Approved', className: 'bg-blue-100 text-blue-800' },
  dispatched: { label: 'Dispatched', className: 'bg-emerald-100 text-emerald-800' },
  cancelled: { label: 'Cancelled', className: 'bg-red-100 text-red-700' },
}

export function ReturnStatusPill({ status }) {
  const entry = RETURN_STATUS[status] || { label: status, className: 'bg-gray-100 text-gray-700' }
  return <Pill className={entry.className}>{entry.label}</Pill>
}

// result = { ok: boolean, lines: string[] } | null
export function Notice({ result, onDismiss }) {
  if (!result) return null
  return (
    <div
      role={result.ok ? 'status' : 'alert'}
      className={`rounded-sm border p-2.5 text-xs ${
        result.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'
      }`}
    >
      {result.lines.map((line, index) => (
        <p key={index}>{line}</p>
      ))}
      {onDismiss && (
        <button type="button" className="mt-1 underline" onClick={onDismiss}>
          Dismiss
        </button>
      )}
    </div>
  )
}

export function SectionCard({ title, action, children, className = '' }) {
  return (
    <section className={`overflow-hidden rounded-sm border border-border bg-card ${className}`}>
      <div className="flex items-center justify-between gap-2 border-b border-border bg-muted px-4 py-3">
        <h2 className="text-xs font-semibold text-foreground">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function Stat({ label, value, hint, tone }) {
  return (
    <div className="rounded-sm border border-border bg-card p-3">
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className={`mt-1 text-sm font-semibold ${tone === 'bad' ? 'text-red-700' : 'text-foreground'}`}>{value}</p>
      {hint && <p className="mt-0.5 text-[10px] text-muted-foreground">{hint}</p>}
    </div>
  )
}

export const inputClass =
  'h-8 w-full rounded-sm border border-border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-core'

// Database functions return { success: true, ... } or raise; this turns either
// into something a page can show.
export function messageOf(error, fallback = 'Something went wrong.') {
  return error?.message || fallback
}
