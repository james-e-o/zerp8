'use client'

import { useRouter } from 'next/navigation'
import { AlertTriangle, CheckCircle2, ClipboardCheck, X, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { dismissNotification, markRead, setNotificationsExpanded, setNotificationsOpen } from '@/lib/notification-store'
import { routeFor, timeAgo } from '@/lib/notification-routes'

const KIND_LABEL = {
  approval_request: 'Approval',
  acct_change_request: 'Accounting change',
  budget: 'Budget',
  staff_onboarding: 'Staff onboarding',
}

function leave() {
  setNotificationsOpen(false)
  setNotificationsExpanded(false)
}

// "Waiting for me": things only this person can decide right now.
export function ActivityList({ companyId, activities, empty = 'Nothing is waiting for you.' }) {
  const router = useRouter()
  if (!activities.length) return <p className="px-4 py-8 text-center text-xs text-muted-foreground">{empty}</p>
  return (
    <ul className="divide-y divide-border">
      {activities.map((a) => (
        <li key={`${a.kind}-${a.entity_id}`}>
          <button
            type="button"
            className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-muted/60"
            onClick={() => {
              const href = routeFor({ companyId, branchId: a.branch, entityType: a.kind, entityId: a.entity_id, data: {} })
              leave()
              if (href) router.push(href)
            }}
          >
            <ClipboardCheck className="mt-0.5 size-4 shrink-0 text-core" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-semibold text-foreground">{a.title}</span>
              <span className="block truncate text-[11px] text-muted-foreground">
                {[KIND_LABEL[a.kind], a.subtitle].filter(Boolean).join(' · ')}
              </span>
              <span className="block text-[10px] text-muted-foreground">
                {[a.requested_by_name && `from ${a.requested_by_name}`, a.branch_name, timeAgo(a.created_at)].filter(Boolean).join(' · ')}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function SeverityIcon({ n }) {
  if (n.severity === 'critical') return <AlertTriangle className="mt-0.5 size-4 shrink-0 text-red-600" />
  if (/rejected/.test(n.title)) return <XCircle className="mt-0.5 size-4 shrink-0 text-red-600" />
  if (/approved/.test(n.title)) return <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
  return <ClipboardCheck className="mt-0.5 size-4 shrink-0 text-core" />
}

export function NotificationList({ companyId, items, hasMore, onMore, empty = 'No notifications yet.' }) {
  const router = useRouter()
  if (!items.length) return <p className="px-4 py-8 text-center text-xs text-muted-foreground">{empty}</p>
  return (
    <>
      <ul className="divide-y divide-border">
        {items.map((n) => (
          <li key={n.id} className="group relative">
            <button
              type="button"
              className={`flex w-full items-start gap-3 px-4 py-3 pr-9 text-left hover:bg-muted/60 ${n.read_at ? '' : 'bg-core/5'}`}
              onClick={() => {
                markRead([n.id])
                const href = routeFor({ companyId, branchId: n.branch, entityType: n.entity_type, entityId: n.entity_id, data: n.data || {} })
                leave()
                if (href) router.push(href)
              }}
            >
              <SeverityIcon n={n} />
              <span className="min-w-0 flex-1">
                <span className={`block text-xs text-foreground ${n.read_at ? '' : 'font-semibold'}`}>{n.title}</span>
                {n.body && <span className="block text-[11px] text-muted-foreground">{n.body}</span>}
                <span className="block text-[10px] text-muted-foreground">
                  {[n.branch_name, timeAgo(n.created_at), n.resolved_at && 'handled'].filter(Boolean).join(' · ')}
                </span>
              </span>
              {!n.read_at && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-core" aria-label="Unread" />}
            </button>
            <button
              type="button"
              className="absolute right-2 top-2 rounded p-1 text-muted-foreground opacity-0 hover:bg-muted hover:text-foreground focus:opacity-100 group-hover:opacity-100"
              onClick={() => dismissNotification(n.id)}
              aria-label="Dismiss"
              title="Dismiss"
            >
              <X className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
      {hasMore && (
        <div className="p-2 text-center">
          <Button type="button" variant="ghost" className="h-7 text-xs" onClick={onMore}>Load older</Button>
        </div>
      )}
    </>
  )
}