'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useParams, usePathname } from 'next/navigation'

import supabase from '@/config/supabaseClient'

// Shown at the top of the branch Accounting module until the branch has gone live.
// It never shows a toast: it is a status strip, and it stays silent if the status cannot be read.
export default function GoLiveBanner() {
  const { companyId, branchId } = useParams()
  const pathname = usePathname()
  // Mounted in the shared branch layout, so it only acts inside the Accounting module.
  const inAccounting = (pathname || '').includes('/modules/accounting')
  const [state, setState] = useState(null) // null = nothing to show yet
  const [version, setVersion] = useState(0)

  // Pages that change the go-live state announce it, so the strip updates without a reload.
  useEffect(() => {
    const bump = () => setVersion((v) => v + 1)
    window.addEventListener('acct-status-changed', bump)
    return () => window.removeEventListener('acct-status-changed', bump)
  }, [])

  useEffect(() => {
    if (!inAccounting) { setState(null); return }
    let cancelled = false
    async function load() {
      const [status, year, reach] = await Promise.all([
        supabase.rpc('acct_go_live_status', { p_company: companyId }),
        supabase.rpc('acct_company_year', { p_company: companyId }),
        supabase.rpc('acct__company_reach', { p_company: companyId }),
      ])
      if (cancelled || status.error) return
      const row = (status.data || []).find((b) => b.branch_id === branchId)
      if (row?.is_live) {
        // Live: warn about any dates the paid Accounting did not cover. Documents dated then are not in the books.
        const gaps = await supabase.rpc('acct_coverage_gaps', { p_branch: branchId })
        if (cancelled) return
        setState(!gaps.error && (gaps.data || []).length > 0 ? { gaps: gaps.data } : null)
        return
      }
      if (!row) { setState(null); return }
      const y = Array.isArray(year.data) ? year.data[0] : year.data
      setState({
        yearKnown: !year.error,
        yearSet: y?.start_month != null,
        companyReach: reach.data === true,
      })
    }
    load()
    return () => { cancelled = true }
  }, [companyId, branchId, inAccounting, pathname, version])

  if (!inAccounting || !state) return null

  if (state.gaps) {
    const fmt = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
    return (
      <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 shadow-sm dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
        <p>
          Accounting was not covered by your subscription {state.gaps.map((g) => (g.gap_from === g.gap_to ? `on ${fmt(g.gap_from)}` : `from ${fmt(g.gap_from)} to ${fmt(g.gap_to)}`)).join(' and ')}.
          Documents dated then are not in the books, and that gap cannot be filled in later.
        </p>
      </div>
    )
  }

  const goLiveHref = `/dashboard/company/${companyId}/branches/${branchId}/modules/accounting/settings/go-live`
  const yearMissing = state.yearKnown && !state.yearSet

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 shadow-sm dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
      <p>
        {yearMissing
          ? state.companyReach
            ? 'Accounting is not live for this branch. The company’s accounting year has not been set yet. Set it first, then go live.'
            : 'Accounting is not live for this branch, and the company’s accounting year has not been set. Ask an admin finance or admin management person, or the owner, to set it. Then you can go live.'
          : 'Accounting is not live for this branch yet. Nothing from Sales, Purchases or Inventory is recorded in the books until you go live.'}
      </p>
      {(!yearMissing || state.companyReach) && (
        <Link href={goLiveHref} className="shrink-0 rounded-md bg-amber-600 px-3 py-1 font-medium text-white hover:bg-amber-700">
          {yearMissing ? 'Set accounting year' : 'Go live'}
        </Link>
      )}
    </div>
  )
}