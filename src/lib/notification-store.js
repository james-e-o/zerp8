'use client'

// One shared notification store for the whole dashboard: the bell in every header, the in-place panel and the
// "Waiting for me" cards all read it. Notifications are rows in the database; "waiting for me" is a live
// question asked of the approval tables (my_activities), never a stored copy.

import { useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import supabase from '@/config/supabaseClient'

const PAGE = 40
const POLL_MS = 60000

let state = {
  companyId: null,
  userId: null,
  items: [],
  hasMore: false,
  unread: 0,
  activities: [],
  ready: false,
  loading: false,
  open: false, // bell popover
  expanded: false, // in-place panel
  tab: 'waiting', // 'waiting' | 'notifications'
  hosts: [],
  online: true, // false while the network or the server cannot be reached
}
const listeners = new Set()
let refs = 0
let channel = null
let token = 0
let timer = null
let focusHandler = null
let netHandlers = null
let reloadTimer = null
let channelSeq = 0

function set(patch) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}
function subscribe(l) {
  listeners.add(l)
  return () => listeners.delete(l)
}
export function useNotifications() {
  return useSyncExternalStore(subscribe, () => state, () => state)
}
export const getNotificationState = () => state

// A failure caused by the connection itself (no network, server unreachable). Never toasted:
// the connection dot in the header shows it instead.
const isNetworkError = (error) => {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true
  const text = String(error?.message || error || '').toLowerCase()
  return text.includes('failed to fetch') || text.includes('networkerror') || text.includes('network request failed') || text.includes('load failed') || text.includes('fetch failed')
}

const fail = (message, error) => {
  console.error(message, error)
  if (isNetworkError(error)) {
    if (state.online) set({ online: false })
    return
  }
  toast.error(message, { id: 'notifications-error' })
}

export async function refreshNotifications(opts = {}) {
  const companyId = state.companyId
  if (!companyId) return
  const myToken = token
  if (!opts.silent) set({ loading: true })
  const [list, count, waiting] = await Promise.all([
    supabase.rpc('notif_list', { p_company: companyId, p_limit: PAGE }),
    supabase.rpc('notif_unread_count', { p_company: companyId }),
    supabase.rpc('my_activities', { p_company: companyId }),
  ])
  if (myToken !== token) return
  if (list.error || count.error || waiting.error) {
    const loadError = list.error || count.error || waiting.error
    if (isNetworkError(loadError)) {
      // Offline: keep what is on screen and let the connection dot say so. No toast.
      console.error('Notifications: connection problem', loadError)
      set({ loading: false, ready: true, online: false })
      return
    }
    // A background refresh never interrupts with a toast; only a load the person asked for does.
    if (opts.silent) console.error('Could not refresh notifications.', loadError)
    else fail('Could not load notifications.', loadError)
    set({ loading: false, ready: true })
    return
  }
  const items = list.data || []
  const activities = waiting.data || []
  set({
    online: true,
    items,
    hasMore: items.length >= PAGE,
    unread: Number(count.data || 0),
    activities,
    loading: false,
    ready: true,
    // first load: land on the tab that has something
    tab: state.ready ? state.tab : (activities.length > 0 ? 'waiting' : 'notifications'),
  })
}

export async function loadOlderNotifications() {
  const last = state.items[state.items.length - 1]
  if (!last || !state.companyId) return
  const { data, error } = await supabase.rpc('notif_list', { p_company: state.companyId, p_limit: PAGE, p_before: last.created_at })
  if (error) return fail('Could not load older notifications.', error)
  set({ items: [...state.items, ...(data || [])], hasMore: (data || []).length >= PAGE })
}

function scheduleReload() {
  clearTimeout(reloadTimer)
  reloadTimer = setTimeout(() => refreshNotifications({ silent: true }), 400)
}

export function attachNotifications(companyId, hostId) {
  refs += 1
  set({ hosts: [...state.hosts, hostId] })

  if (state.companyId !== companyId) {
    teardown()
    token += 1
    set({ companyId, items: [], activities: [], unread: 0, ready: false, hasMore: false })
    start(companyId)
  } else if (refs === 1) {
    start(companyId)
  }

  return () => {
    refs -= 1
    set({ hosts: state.hosts.filter((h) => h !== hostId) })
    if (refs <= 0) {
      refs = 0
      teardown()
    }
  }
}

async function start(companyId) {
  const myToken = token
  const { data } = await supabase.auth.getUser()
  if (myToken !== token) return
  const userId = data?.user?.id || null
  set({ userId })
  if (!userId) return
  await refreshNotifications()
  if (myToken !== token) return // detached or switched company while loading: a newer start owns the channel

  if (channel) { supabase.removeChannel(channel); channel = null }
  channelSeq += 1
  channel = supabase
    .channel(`notifications-${userId}-${companyId}-${channelSeq}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `recipient=eq.${userId}` }, (payload) => {
      const row = payload.new
      if (payload.eventType === 'INSERT' && row?.company === companyId && row.severity === 'critical') {
        toast.error(row.title, { description: row.body || undefined })
      }
      scheduleReload()
    })
    .subscribe()

  if (focusHandler) {
    window.removeEventListener('focus', focusHandler)
    document.removeEventListener('visibilitychange', focusHandler)
  }
  clearInterval(timer)
  focusHandler = () => { if (document.visibilityState === 'visible') refreshNotifications({ silent: true }) }
  if (netHandlers) {
    window.removeEventListener('online', netHandlers.up)
    window.removeEventListener('offline', netHandlers.down)
  }
  netHandlers = {
    up: () => refreshNotifications({ silent: true }), // back online: reload, which also turns the dot green
    down: () => set({ online: false }),
  }
  window.addEventListener('online', netHandlers.up)
  window.addEventListener('offline', netHandlers.down)
  window.addEventListener('focus', focusHandler)
  document.addEventListener('visibilitychange', focusHandler)
  timer = setInterval(() => { if (document.visibilityState === 'visible') refreshNotifications({ silent: true }) }, POLL_MS)
}

function teardown() {
  token += 1 // any start() still waiting is now stale
  clearTimeout(reloadTimer)
  clearInterval(timer)
  timer = null
  if (channel) { supabase.removeChannel(channel); channel = null }
  if (focusHandler) {
    window.removeEventListener('focus', focusHandler)
    document.removeEventListener('visibilitychange', focusHandler)
    focusHandler = null
  }
  if (netHandlers) {
    window.removeEventListener('online', netHandlers.up)
    window.removeEventListener('offline', netHandlers.down)
    netHandlers = null
  }
}

export const setNotificationTab = (tab) => set({ tab })
export const setNotificationsOpen = (open) => set({ open })
export const setNotificationsExpanded = (expanded) => set({ expanded, open: expanded ? false : state.open })

export async function markRead(ids) {
  if (!ids?.length) return
  const now = new Date().toISOString()
  set({
    items: state.items.map((n) => (ids.includes(n.id) && !n.read_at ? { ...n, read_at: now } : n)),
    unread: Math.max(0, state.unread - state.items.filter((n) => ids.includes(n.id) && !n.read_at).length),
  })
  const { error } = await supabase.rpc('notif_mark_read', { p_ids: ids })
  if (error) { fail('Could not mark as read.', error); refreshNotifications({ silent: true }) }
}

export async function markAllRead() {
  if (!state.companyId) return
  const now = new Date().toISOString()
  set({ items: state.items.map((n) => (n.read_at ? n : { ...n, read_at: now })), unread: 0 })
  const { error } = await supabase.rpc('notif_mark_all_read', { p_company: state.companyId })
  if (error) { fail('Could not mark all as read.', error); refreshNotifications({ silent: true }) }
}

export async function dismissNotification(id) {
  const target = state.items.find((n) => n.id === id)
  set({
    items: state.items.filter((n) => n.id !== id),
    unread: Math.max(0, state.unread - (target && !target.read_at ? 1 : 0)),
  })
  const { error } = await supabase.rpc('notif_dismiss', { p_ids: [id] })
  if (error) { fail('Could not dismiss the notification.', error); refreshNotifications({ silent: true }) }
}