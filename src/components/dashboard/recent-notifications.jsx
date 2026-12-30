'use client'

import { NotificationList } from '@/components/notifications/notification-items'
import { setNotificationsExpanded } from '@/lib/notification-store'
import useNotificationFeed from '@/hooks/use-notification-feed'

// The latest notifications as a card, for the overview pages (replaces the old "recent activity" placeholder).
export default function RecentNotifications({ companyId, className = '' }) {
  const { items, ready } = useNotificationFeed(companyId)
  return (
    <section className={`overflow-hidden rounded-lg border border-border bg-card ${className}`}>
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h3 className="text-sm font-semibold text-foreground">Recent notifications</h3>
        <button type="button" className="text-xs font-medium text-core hover:underline" onClick={() => setNotificationsExpanded(true)}>
          View all
        </button>
      </div>
      {!ready ? (
        <p className="px-4 py-6 text-center text-xs text-muted-foreground">Loading...</p>
      ) : (
        <NotificationList companyId={companyId} items={items.slice(0, 6)} hasMore={false} empty="You're all caught up." />
      )}
    </section>
  )
}
