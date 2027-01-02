'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useParams, usePathname } from 'next/navigation'
import { toast } from 'sonner'

import PageHeader from '@/components/PageHeader'
import supabase from '@/config/supabaseClient'
import { useVariantNames } from '@/components/modules/procurement/purchase-catalog'
import { formatMoney, formatQty, useBranchCurrency } from '@/components/modules/inventory/inventory-shared'

// Inventory > Overview. Everything here is read from this branch's own stock.
// A branch with no stock yet shows zeros and empty lists.

function Card({ label, value, href }) {
  return (
    <Link href={href} className="rounded-md border border-border bg-card p-4 transition-colors hover:bg-muted/50">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-foreground">{value}</p>
    </Link>
  )
}

function Panel({ title, href, linkLabel, children }) {
  return (
    <section className="rounded-md border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold">{title}</h2>
        <Link href={href} className="text-xs font-medium text-core hover:underline">
          {linkLabel}
        </Link>
      </div>
      {children}
    </section>
  )
}

export default function InventoryPage() {
  const { branchId } = useParams()
  const pathname = usePathname() || ''
  // Links are built from the page's own address, so they follow whatever route prefix the app uses.
  const basePath = pathname.split('/modules/inventory')[0] + '/modules/inventory'
  const currency = useBranchCurrency()

  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({ products: 0, value: 0, low: 0, out: 0, quarantine: 0, drafts: 0 })
  const [attention, setAttention] = useState([])
  const { names } = useVariantNames(attention.map((row) => row.variant))

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (!branchId) return
      setLoading(true)
      const [stock, valuation, drafts] = await Promise.all([
        supabase
          .from('inventory_branch_stock_view')
          .select('variant, quantity_on_hand, quantity_available, quantity_quarantine, stock_state')
          .eq('branch', branchId)
          .limit(5000),
        supabase.from('inventory_valuation').select('total_value').eq('branch', branchId).limit(5000),
        supabase
          .from('purchase_receipts')
          .select('id', { count: 'exact', head: true })
          .eq('branch', branchId)
          .eq('status', 'draft'),
      ])
      if (cancelled) return

      const failed = stock.error || valuation.error || drafts.error
      if (failed) {
        console.error('Could not load the inventory overview:', failed)
        toast.error(failed.message || 'Could not load the inventory overview.')
      }

      const rows = stock.data || []
      setStats({
        products: rows.filter((row) => Number(row.quantity_on_hand) > 0).length,
        value: (valuation.data || []).reduce((sum, row) => sum + Number(row.total_value || 0), 0),
        low: rows.filter((row) => row.stock_state === 'low').length,
        out: rows.filter((row) => row.stock_state === 'out').length,
        quarantine: rows.reduce((sum, row) => sum + Number(row.quantity_quarantine || 0), 0),
        drafts: drafts.count || 0,
      })
      setAttention(rows.filter((row) => row.stock_state === 'low' || row.stock_state === 'out').slice(0, 8))
      setLoading(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [branchId])

  const nameOf = (id) => names[id]?.display || names[id]?.displayName || 'Item'
  const show = (value) => (loading ? '…' : value)

  return (
    <div className="space-y-5">
      <PageHeader title="Overview" description="Inventory position and stock activity for this branch." />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Card label="Products in stock" value={show(stats.products)} href={`${basePath}/stock`} />
        <Card label="Stock value" value={show(formatMoney(stats.value, currency))} href={`${basePath}/stock`} />
        <Card label="Low or out of stock" value={show(stats.low + stats.out)} href={`${basePath}/stock/low`} />
        <Card label="Units in quarantine" value={show(formatQty(stats.quarantine))} href={`${basePath}/stock/quarantine`} />
        <Card label="Receipt drafts" value={show(stats.drafts)} href={`${basePath}/receipts/drafts`} />
      </div>

      <Panel title="Needs attention" href={`${basePath}/stock/low`} linkLabel="View stock">
        {attention.length > 0 ? (
          <ul className="divide-y divide-border">
            {attention.map((row) => (
              <li key={row.variant} className="flex items-center justify-between gap-4 px-4 py-3 text-xs">
                <p className="font-medium">{nameOf(row.variant)}</p>
                <span className="shrink-0 text-muted-foreground">
                  {row.stock_state === 'out' ? 'Out of stock' : `${formatQty(row.quantity_available)} available, low`}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-5 text-xs text-muted-foreground">
            {loading ? 'Loading…' : 'Nothing is low or out of stock.'}
          </p>
        )}
      </Panel>
    </div>
  )
}