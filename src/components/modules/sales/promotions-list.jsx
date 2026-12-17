'use client'

import { useContext, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { BranchContext } from '@/app/dashboard/company/[companyId]/branches/[branchId]/branchContext'
import { formatCurrency } from '@/components/modules/procurement/dummy-data'
import { Input } from '@/components/ui/input'
import { useBranchCurrencySymbol } from '@/components/modules/sales/branch-currency'
import { formatDate } from '@/components/modules/sales/quotation-shared'
import { PromotionStatusPill, describeDiscount, promotionState } from '@/components/modules/sales/promotion-shared'

// One list for every Promotions tab (all, running, scheduled, ended or off).
const EMPTY_TEXT = {
  all: 'No promotions yet. Create one for Black Friday, Easter or Christmas.',
  running: 'No promotion is running today.',
  scheduled: 'No promotion is scheduled.',
  ended: 'No promotion has ended or been switched off.',
}

export default function PromotionsList({ view = 'all' }) {
  const { u, companyId, branchId } = useParams()
  const { currentBranch } = useContext(BranchContext)
  const branchCurrencyCode = currentBranch?.base_currency || ''
  const currencySymbol = useBranchCurrencySymbol(branchCurrencyCode)
  const money = (amount) => formatCurrency(Number(amount || 0), branchCurrencyCode, currencySymbol)
  const salesBase = `/dashboard/company/${companyId}/branches/${branchId}/modules/sales`

  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setErrorMessage('')
      const { data, error } = await supabase
        .from('sales_promotions')
        .select('id, name, code, kind, value, starts_on, ends_on, min_invoice_amount, is_active')
        .eq('branch', branchId)
        .order('starts_on', { ascending: false })
      if (cancelled) return
      if (error) {
        console.error('Failed to load promotions:', error)
        setErrorMessage(error.message || 'Could not load promotions.')
        toast.error(error.message || 'Could not load promotions.')
      } else {
        setRows(data || [])
      }
      setLoading(false)
    }
    if (branchId) load()
    return () => { cancelled = true }
  }, [branchId])

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return rows.filter((row) => {
      const state = promotionState(row)
      if (view === 'running' && state !== 'running') return false
      if (view === 'scheduled' && state !== 'scheduled') return false
      if (view === 'ended' && state !== 'ended' && state !== 'off') return false
      return !term || `${row.name} ${row.code}`.toLowerCase().includes(term)
    })
  }, [rows, search, view])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 py-3 text-xs">
      <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name or code..." className="h-8 max-w-sm text-xs" />
      {errorMessage && <p role="alert" className="rounded-sm border border-red-200 bg-red-50 p-2 text-red-700">{errorMessage}</p>}
      {loading ? (
        <p className="text-muted-foreground">Loading promotions...</p>
      ) : visible.length === 0 ? (
        <p className="rounded-sm border border-dashed border-border p-6 text-center text-muted-foreground">{search ? 'No promotion matches your search.' : EMPTY_TEXT[view] || EMPTY_TEXT.all}</p>
      ) : (
        <div className="overflow-x-auto rounded-sm border border-border bg-card">
          <table className="w-full min-w-[640px] text-xs">
            <thead className="bg-muted text-[10px] text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-medium">Promotion</th>
                <th className="px-3 py-2 text-left font-medium">Code</th>
                <th className="px-3 py-2 text-left font-medium">Discount</th>
                <th className="px-3 py-2 text-left font-medium">Runs</th>
                <th className="px-3 py-2 text-right font-medium">Minimum invoice</th>
                <th className="px-3 py-2 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visible.map((row) => (
                <tr key={row.id} className="hover:bg-muted/40">
                  <td className="px-3 py-2"><Link href={`${salesBase}/promotions/${row.id}`} className="font-medium text-foreground hover:text-core">{row.name}</Link></td>
                  <td className="px-3 py-2">{row.code}</td>
                  <td className="px-3 py-2">{describeDiscount(row, money)}</td>
                  <td className="px-3 py-2 text-muted-foreground">{formatDate(row.starts_on)} to {row.ends_on ? formatDate(row.ends_on) : 'no end date'}</td>
                  <td className="px-3 py-2 text-right">{row.min_invoice_amount == null ? '—' : money(row.min_invoice_amount)}</td>
                  <td className="px-3 py-2 text-right"><PromotionStatusPill promotion={row} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
