'use client'

import { useEffect, useRef } from 'react'
import { ActivityList } from '@/components/notifications/notification-items'
import { attachNotifications, useNotifications } from '@/lib/notification-store'

// A card for the company overview and branch overview pages: what is waiting for this person's decision.
// Pass branchId on a branch page to show only that branch's items. Hidden when nothing is waiting (hideWhenEmpty).
export default function WaitingForMeCard({ companyId, branchId = null, className = '', hideWhenEmpty = true }) {
  const hostId = useRef(null)
  if (!hostId.current) hostId.current = Math.random().toString(36).slice(2)
  const { activities, ready } = useNotifications()

  useEffect(() => {
    if (!companyId) return
    return attachNotifications(companyId, hostId.current)
  }, [companyId])

  const rows = branchId ? activities.filter((a) => !a.branch || a.branch === branchId) : activities

  if (hideWhenEmpty && ready && rows.length === 0) return null

  return (
    <section className={`overflow-hidden rounded-sm border border-border bg-card ${className}`}>
      <h2 className="flex items-center justify-between border-b border-border bg-muted px-4 py-2.5 text-xs font-semibold text-foreground">
        Waiting for me
        {rows.length > 0 && <span className="rounded-full bg-core px-2 py-0.5 text-[10px] font-semibold text-white">{rows.length}</span>}
      </h2>
      {!ready ? (
        <p className="px-4 py-6 text-center text-xs text-muted-foreground">Loading...</p>
      ) : (
        <ActivityList companyId={companyId} activities={rows} empty="Nothing is waiting for you." />
      )}
    </section>
  )
}