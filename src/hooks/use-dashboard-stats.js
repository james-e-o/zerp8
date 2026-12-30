'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import supabase from '@/config/supabaseClient'

// kind: 'company' | 'branch'. Only asks the database when `enabled`; the database re-checks permission itself.
export default function useDashboardStats(kind, id, enabled) {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(Boolean(enabled))

  useEffect(() => {
    if (!enabled || !id) { setStats(null); setLoading(false); return }
    let cancelled = false
    async function load() {
      setLoading(true)
      const { data, error } = await supabase.rpc(
        kind === 'company' ? 'dashboard_company_stats' : 'dashboard_branch_stats',
        kind === 'company' ? { p_company: id } : { p_branch: id }
      )
      if (cancelled) return
      if (error) {
        console.error('Failed to load dashboard statistics:', error)
        toast.error(error.message || 'Could not load the statistics.', { id: 'dashboard-stats-error' })
        setStats(null)
      } else {
        setStats(data)
      }
      setLoading(false)
    }
    load()
    return () => { cancelled = true }
  }, [kind, id, enabled])

  return { stats, loading }
}
