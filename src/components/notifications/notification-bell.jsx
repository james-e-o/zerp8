'use client'

import { useEffect, useRef, useState } from 'react'
import { Bell } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ActivityList, NotificationList } from '@/components/notifications/notification-items'
import NotificationPanel, { TabButtons } from '@/components/notifications/notification-panel'
import {
  attachNotifications,
  loadOlderNotifications,
  markAllRead,
  setNotificationsExpanded,
  setNotificationsOpen,
  useNotifications,
} from '@/lib/notification-store'

// Put this next to the chat button in any header. The badge counts what needs the person:
// things waiting for their decision plus unread notifications.
export default function NotificationBell({ companyId }) {
  const hostId = useRef(null)
  if (!hostId.current) hostId.current = Math.random().toString(36).slice(2)
  const { hosts, open, tab, items, hasMore, activities, unread } = useNotifications()
  const [localOpen, setLocalOpen] = useState(false)

  useEffect(() => {
    if (!companyId) return
    return attachNotifications(companyId, hostId.current)
  }, [companyId])

  const isHost = hosts[0] === hostId.current
  const badge = activities.length + unread
  const popoverOpen = isHost ? open : localOpen
  const handleOpenChange = (nextOpen) => {
    if (isHost) setNotificationsOpen(nextOpen)
    else setLocalOpen(nextOpen)
  }

  return (
    <>
      <Popover open={popoverOpen} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Notifications" className="relative">
            <Bell className="size-4" />
            {badge > 0 && (
              <span className="pointer-events-none absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-semibold leading-none text-white">
                {badge > 99 ? '99+' : badge}
              </span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-[min(24rem,calc(100vw-1.5rem))] p-0">
          <TabButtons tab={tab} waiting={activities.length} unread={unread} />
          <div className="max-h-[26rem] overflow-y-auto">
            {tab === 'waiting' ? (
              <ActivityList companyId={companyId} activities={activities} />
            ) : (
              <NotificationList companyId={companyId} items={items} hasMore={hasMore} onMore={loadOlderNotifications} />
            )}
          </div>
          <div className="flex items-center justify-between border-t border-border px-3 py-2">
            <Button type="button" variant="ghost" className="h-7 text-xs" disabled={unread === 0} onClick={markAllRead}>
              Mark all read
            </Button>
            <Button type="button" variant="ghost" className="h-7 text-xs text-core" onClick={() => setNotificationsExpanded(true)}>
              View all
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      {isHost && <NotificationPanel companyId={companyId} />}
    </>
  )
}
