'use client'

import { useEffect, useRef } from 'react'
import { attachNotifications, useNotifications } from '@/lib/notification-store'

// Keeps the shared notification store running for this company while the page is open and returns its state.
export default function useNotificationFeed(companyId) {
  const hostId = useRef(null)
  if (!hostId.current) hostId.current = Math.random().toString(36).slice(2)
  useEffect(() => {
    if (!companyId) return
    return attachNotifications(companyId, hostId.current)
  }, [companyId])
  return useNotifications()
}
