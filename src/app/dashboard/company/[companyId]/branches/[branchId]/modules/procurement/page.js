'use client'

import { useContext, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import PageHeader from '@/components/PageHeader'
import { BranchContext } from '@/app/dashboard/company/[companyId]/branches/[branchId]/branchContext'
import { useParams } from 'next/navigation'
import { useProcurementContext } from './procurement-context'
import { toast } from 'sonner'
import supabase from '@/config/supabaseClient'
import { formatCurrency } from '@/components/modules/procurement/dummy-data'

// ----------------------------------------------------------------------
// Procurement Overview
//
// BRANCH-SPECIFIC:
//   - RFQs
//   - Purchase orders
//   - Receipts
//   - Supplier bills
//   - Purchase returns
//
// Data fetching no longer happens here - it lives in ProcurementProvider
// (mounted in ProcurementLayoutClient) and is read via useProcurementContext().
// This page only derives its own stats/activity presentation from that
// shared data.
// ----------------------------------------------------------------------

function StatCard({ label, value, loading }) {
  return (
    <div className="border border-border rounded-sm bg-card p-4">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="text-xl font-bold text-foreground mt-1">
        {loading ? '—' : value}
      </p>
    </div>
  )
}

const ACTIVITY_TABS = [
  { key: 'rfqs', label: 'RFQs' },
  { key: 'orders', label: 'Orders' },
  { key: 'receipts', label: 'Receipts' },
  { key: 'bills', label: 'Bills' },
]

export default function ProcurementOverviewPage() {
  const { u, companyId, branchId } = useParams()
  const { currentBranch } = useContext(BranchContext)
  const { loading, rfqs, orders, receipts, bills } = useProcurementContext()
  const branchCurrencyCode = currentBranch?.base_currency || ''
  const [currencyRow, setCurrencyRow] = useState(null)

  const [activeTab, setActiveTab] = useState('rfqs')

  const basePath = `/dashboard/company/${companyId}/branches/${branchId}/modules/procurement`
  const currencySymbol = currencyRow?.code === branchCurrencyCode ? currencyRow.symbol : ''

  useEffect(() => {
    let cancelled = false

    async function loadCurrencySymbol() {
      const { data, error } = await supabase
        .from('currencies')
        .select('code, symbol')
        .eq('code', branchCurrencyCode)
        .maybeSingle()

      if (cancelled) return
      if (error) {
        console.error('Failed to load branch currency symbol:', error)
        toast.error('Could not load the branch currency symbol.', {
          id: 'procurement-currency-symbol-error',
        })
        return
      }

      setCurrencyRow(data)
    }

    if (branchCurrencyCode) loadCurrencySymbol()
    return () => {
      cancelled = true
    }
  }, [branchCurrencyCode])

  const startOfMonth = useMemo(() => {
    const d = new Date()
    d.setDate(1)
    d.setHours(0, 0, 0, 0)
    return d
  }, [])

  const stats = useMemo(() => {
    const purchaseSpend = bills
      .filter((row) => new Date(row.created_at) >= startOfMonth)
      .reduce((sum, row) => sum + Number(row.total || 0), 0)

    const outstandingBills = bills.reduce(
      (sum, row) => sum + Number(row.balance || 0),
      0
    )

    const openRfqs = rfqs.filter((row) => row.status === 'open').length

    const openOrders = orders.filter((row) =>
      ['sent', 'partially_received'].includes(row.status)
    ).length

    const awaitingReceipt = orders.filter((row) =>
      ['sent', 'partially_received'].includes(row.status)
    ).length

    const partialOrders = orders.filter(
      (row) => row.status === 'partially_received'
    ).length

    const unpaidBills = bills.filter((row) => row.status === 'unpaid').length

    const overdueBills = bills.filter((row) => {
      if (!row.due_date) return false
      return new Date(row.due_date) < new Date() && Number(row.balance || 0) > 0
    }).length

    return {
      purchaseSpend,
      openOrders,
      outstandingBills,
      openRfqs,
      awaitingReceipt,
      partialOrders,
      unpaidBills,
      overdueBills,
    }
  }, [rfqs, orders, bills, startOfMonth])

  const activity = useMemo(
    () => ({
      rfqs: rfqs.slice(0, 10).map((row) => ({
        id: row.id,
        primary: `RFQ ${row.rfq_number || row.name || ''}`.trim(),
        secondary: row.status || 'Unknown',
        timestamp: row.created_at,
        href: `${basePath}/rfqs/${row.id}`,
      })),

      orders: orders.slice(0, 10).map((row) => ({
        id: row.id,
        primary: `Purchase Order ${row.id}`,
        secondary: `${row.status || 'Unknown'} · ${formatCurrency(row.total, branchCurrencyCode, currencySymbol)}`,
        timestamp: row.created_at,
      })),

      receipts: receipts.slice(0, 10).map((row) => ({
        id: row.id,
        primary: `Receipt ${row.id}`,
        secondary: row.status || 'Unknown',
        timestamp: row.created_at,
      })),

      bills: bills.slice(0, 10).map((row) => ({
        id: row.id,
        primary: `Bill ${row.id}`,
        secondary: `${row.status || 'Unknown'} · Balance ${formatCurrency(row.balance, branchCurrencyCode, currencySymbol)}`,
        timestamp: row.created_at,
      })),
    }),
    [rfqs, orders, receipts, bills, basePath, branchCurrencyCode, currencySymbol]
  )

  const currentActivity = activity[activeTab] || []

  return (
    <div>
      <PageHeader
        title="Overview"
        description="Purchasing activity and supplier obligations for this branch."
      />

      <div className="p space-y-6 text-xs">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">

          <div className="lg:col-span-3 space-y-6">

            {/* Primary statistics */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <StatCard
                label="Purchase Spend This Month"
                value={
                  loading
                    ? '—'
                    : formatCurrency(stats.purchaseSpend, branchCurrencyCode, currencySymbol)
                }
                loading={loading}
              />

              <StatCard
                label="Open Purchase Orders"
                value={stats.openOrders}
                loading={loading}
              />

              <StatCard
                label="Outstanding Supplier Bills"
                value={
                  loading
                    ? '—'
                    : formatCurrency(stats.outstandingBills, branchCurrencyCode, currencySymbol)
                }
                loading={loading}
              />

              <StatCard
                label="Open RFQs"
                value={stats.openRfqs}
                loading={loading}
              />
            </div>

            {/* Operational statistics */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <StatCard
                label="Awaiting Receipt"
                value={stats.awaitingReceipt}
                loading={loading}
              />

              <StatCard
                label="Partially Received"
                value={stats.partialOrders}
                loading={loading}
              />

              <StatCard
                label="Unpaid Bills"
                value={stats.unpaidBills}
                loading={loading}
              />

              <StatCard
                label="Overdue Bills"
                value={stats.overdueBills}
                loading={loading}
              />
            </div>

            {/* Recent activity */}
            <div className="border border-border rounded-sm bg-card">

              <div className="border-b border-border px-4 py-3">
                <h2 className="text-xs font-semibold text-foreground">
                  Recent Activity
                </h2>

                <p className="text-[10px] text-muted-foreground">
                  Recent RFQs, orders, receipts and supplier bills.
                </p>
              </div>

              <div className="flex gap-1 border-b border-border px-4 pt-2">
                {ACTIVITY_TABS.map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={`px-3 py-1.5 rounded-t-sm text-[11px] font-medium ${
                      activeTab === tab.key
                        ? 'bg-core_light text-core border border-b-0 border-border'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {loading ? (
                <p className="px-4 py-6 text-muted-foreground">
                  Loading activity...
                </p>
              ) : currentActivity.length === 0 ? (
                <p className="px-4 py-6 text-muted-foreground">
                  Nothing here yet.
                </p>
              ) : (
                <table className="w-full text-xs">
                  <thead className="bg-muted text-[10px] font-medium text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2 text-left">Reference</th>
                      <th className="px-4 py-2 text-left">Details</th>
                      <th className="px-4 py-2 text-right">When</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-border">
                    {currentActivity.map((event) => (
                      <tr key={event.id}>
                        <td className="px-4 py-2 text-foreground font-medium">
                          {event.href ? (
                            <Link href={event.href} className="text-core hover:underline">
                              {event.primary}
                            </Link>
                          ) : event.primary}
                        </td>

                        <td className="px-4 py-2 text-muted-foreground">
                          {event.secondary}
                        </td>

                        <td className="px-4 py-2 text-right text-muted-foreground">
                          {new Date(event.timestamp).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Branch context */}
          <div className="space-y-4">

            <div className="border border-border rounded-sm bg-card p-4 space-y-3">
              <h2 className="text-xs font-semibold text-foreground">
                This branch
              </h2>

              <div>
                <p className="text-[10px] text-muted-foreground">
                  Currency
                </p>

                <p className="font-medium text-foreground">
                  {currencySymbol || branchCurrencyCode || '—'}
                </p>
              </div>

              <div>
                <p className="text-[10px] text-muted-foreground">
                  Open purchase orders
                </p>

                <p className="font-medium text-foreground">
                  {loading ? '—' : stats.openOrders}
                </p>
              </div>

              <div>
                <p className="text-[10px] text-muted-foreground">
                  Supplier balance
                </p>

                <p className="font-medium text-foreground">
                  {loading
                    ? '—'
                    : formatCurrency(stats.outstandingBills, branchCurrencyCode, currencySymbol)}
                </p>
              </div>
            </div>

            <div className="border border-border rounded-sm bg-card p-4 space-y-2">
              <h2 className="text-xs font-semibold text-foreground mb-1">
                Quick actions
              </h2>

              <Link
                href={`${basePath}/rfqs/new`}
                className="block rounded-sm bg-core px-3 py-2 text-center text-white hover:bg-core/90"
              >
                New RFQ
              </Link>

              <Link
                href={`${basePath}/orders/new`}
                className="block rounded-sm border border-border px-3 py-2 text-center text-muted-foreground hover:bg-muted"
              >
                New purchase order
              </Link>

              <Link
                href={`${basePath}/suppliers`}
                className="block rounded-sm border border-border px-3 py-2 text-center text-muted-foreground hover:bg-muted"
              >
                View suppliers
              </Link>
            </div>

          </div>
        </div>
      </div>
    </div>
  )
}