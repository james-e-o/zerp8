'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/button'
import { X } from 'lucide-react'
import { ActivityList, NotificationList } from '@/components/notifications/notification-items'
import {
  loadOlderNotifications,
  markAllRead,
  setNotificationsExpanded,
  setNotificationTab,
  useNotifications,
} from '@/lib/notification-store'

export function TabButtons({ tab, waiting, unread }) {
  const cls = (active) =>
    `flex-1 border-b-2 px-3 py-2 text-xs font-semibold ${active ? 'border-core text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`
  return (
    <div className="flex border-b border-border">
      <button type="button" className={cls(tab === 'waiting')} onClick={() => setNotificationTab('waiting')}>
        Waiting for me{waiting > 0 ? ` (${waiting})` : ''}
      </button>
      <button type="button" className={cls(tab === 'notifications')} onClick={() => setNotificationTab('notifications')}>
        Notifications{unread > 0 ? ` (${unread})` : ''}
      </button>
    </div>
  )
}

// The large in-place panel ("View all"). Rendered by one header at a time, like the chat panel.
export default function NotificationPanel({ companyId }) {
  const { expanded, tab, items, hasMore, activities, unread } = useNotifications()
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  useEffect(() => {
    if (!expanded) return
    const onKey = (e) => { if (e.key === 'Escape') setNotificationsExpanded(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [expanded])

  if (!mounted || !expanded) return null
  const shown = unreadOnly ? items.filter((n) => !n.read_at) : items

  return createPortal(
    <section role="dialog" aria-label="Notifications" className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-background">
      <header className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
        <h2 className="text-sm font-bold text-foreground">Notifications</h2>
        <div className="flex items-center gap-2">
          {tab === 'notifications' && (
            <>
              <Button type="button" variant="outline" className="h-7 text-xs" onClick={() => setUnreadOnly((v) => !v)}>
                {unreadOnly ? 'Show all' : 'Unread only'}
              </Button>
              <Button type="button" variant="outline" className="h-7 text-xs" disabled={unread === 0} onClick={markAllRead}>
                Mark all read
              </Button>
            </>
          )}
          <Button type="button" variant="ghost" size="icon-sm" onClick={() => setNotificationsExpanded(false)} aria-label="Close">
            <X className="size-4" />
          </Button>
        </div>
      </header>
      <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
        <TabButtons tab={tab} waiting={activities.length} unread={unread} />
        <div className="min-h-0 flex-1 overflow-y-auto">
          {tab === 'waiting' ? (
            <ActivityList companyId={companyId} activities={activities} />
          ) : (
            <NotificationList
              companyId={companyId}
              items={shown}
              hasMore={hasMore && !unreadOnly}
              onMore={loadOlderNotifications}
              empty={unreadOnly ? 'No unread notifications.' : 'No notifications yet.'}
            />
          )}
        </div>
      </div>
    </section>,
    document.body
  )
}
