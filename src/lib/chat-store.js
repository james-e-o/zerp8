'use client'

// One shared chat store for the whole dashboard. Headers, the floating panel and the /chat page all read it,
// so opening the panel on one page keeps its state when someone moves between company, branch and module pages.

import { useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import supabase from '@/config/supabaseClient'

const PAGE_SIZE = 50
const AVATAR_BUCKET = 'Company_Image_Documents' // used only when the stored avatar is a storage path, not a full URL
const FILE_BUCKET = 'Company_Image_Documents' // chat files live under <company id>/chat/<room id>/

// Keep these in step with chat_send in the database.
export const MAX_FILES = 10
export const MAX_FILE_BYTES = 25 * 1024 * 1024
export const MAX_VOICE_MS = 5 * 60 * 1000
const BLOCKED_EXT = /\.(exe|bat|cmd|com|msi|scr|vbs|ps1|sh|jar|dll|apk)$/i

let state = {
  companyId: null,
  me: null,
  room: null,
  members: {},
  messages: [],
  hasMore: false,
  loading: false,
  loadingOlder: false,
  ready: false,
  open: false,
  expanded: false,
  unread: 0,
  replyTo: null,
  pending: [], // files chosen but not sent yet
  uploading: false,
  connection: 'connecting', // 'connecting' | 'online' | 'offline'
  notice: null, // 'lost' | 'restored' (shown inside the chat, not as a toast)
  hosts: [],
}
const listeners = new Set()
let refs = 0
let channel = null
let initToken = 0
let warned = false

function set(patch) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}
function subscribe(l) {
  listeners.add(l)
  return () => listeners.delete(l)
}
export function useChat() {
  return useSyncExternalStore(subscribe, () => state, () => state)
}
export const getChatState = () => state

export function avatarSrc(value) {
  if (!value) return undefined
  if (/^(https?:|data:|blob:)/i.test(value)) return value
  try {
    return supabase.storage.from(AVATAR_BUCKET).getPublicUrl(value).data?.publicUrl
  } catch {
    return undefined
  }
}
export function initialsOf(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
}

function fromRow(r) {
  return {
    id: r.id,
    sender: r.sender,
    body: r.deleted_at ? '' : r.body,
    reply_to: r.reply_to,
    created_at: r.created_at,
    edited_at: r.edited_at,
    deleted: !!r.deleted_at,
    attachments: [],
  }
}
function upsert(list, msg) {
  const i = list.findIndex((m) => m.id === msg.id)
  if (i === -1) return [...list, msg]
  const next = list.slice()
  next[i] = msg
  return next
}

async function fetchMembers(companyId) {
  const { data, error } = await supabase.rpc('chat_members', { p_company: companyId })
  if (error) {
    toast.error(error.message || 'Could not load chat members')
    return null
  }
  const map = {}
  ;(data || []).forEach((m) => {
    map[m.user_id] = { name: m.display_name, avatar: m.avatar_url, isOwner: m.is_owner }
  })
  return map
}

function onRealtime(payload) {
  const row = payload.new
  if (!row?.id) return
  const msg = fromRow(row)
  const existing = state.messages.find((m) => m.id === msg.id)
  msg.attachments = existing?.attachments || []
  if (!existing && payload.eventType === 'INSERT') {
    supabase.rpc('chat_message_attachments', { p_message: msg.id }).then(({ data }) => {
      if (Array.isArray(data) && data.length) {
        set({ messages: state.messages.map((m) => (m.id === msg.id ? { ...m, attachments: data } : m)) })
      }
    })
  }
  if (!state.members[msg.sender]) {
    fetchMembers(state.companyId).then((m) => m && set({ members: m }))
  }
  const incoming = payload.eventType === 'INSERT' && msg.sender !== state.me
  const seen = state.open && typeof document !== 'undefined' && document.visibilityState === 'visible'
  set({
    messages: upsert(state.messages, msg),
    unread: incoming && !seen ? state.unread + 1 : state.unread,
  })
  if (incoming && seen) markRead()
}

let noticeTimer = null
function setConnection(next) {
  const prev = state.connection
  if (next === prev) return
  clearTimeout(noticeTimer)
  if (next === 'offline') {
    set({ connection: 'offline', notice: 'lost' })
  } else if (next === 'online' && prev === 'offline') {
    set({ connection: 'online', notice: 'restored' })
    noticeTimer = setTimeout(() => set({ notice: null }), 3500)
    catchUp() // fetch what was missed while offline
  } else {
    set({ connection: next, notice: null })
  }
}
const goOffline = () => setConnection('offline')
const goOnline = () => {
  // The browser is back online: reopen the live channel if it was lost.
  if (state.connection === 'offline' && refs > 0 && state.room) subscribeRealtime()
}

function subscribeRealtime() {
  if (channel) {
    supabase.removeChannel(channel)
    channel = null
  }
  if (!state.room?.id) return
  const ch = supabase
    .channel(`chat-room-${state.room.id}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'chat_messages', filter: `room_id=eq.${state.room.id}` },
      onRealtime
    )
    .subscribe((status) => {
      if (channel !== ch) return // an old channel closing after we replaced it
      if (status === 'SUBSCRIBED') setConnection('online')
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') setConnection('offline')
    })
  channel = ch
}

async function init(companyId) {
  const token = ++initToken
  set({
    companyId, me: null, room: null, members: {}, messages: [], hasMore: false,
    loading: true, ready: false, open: false, expanded: false, unread: 0, replyTo: null, pending: [], uploading: false, connection: 'connecting', notice: null,
  })

  const { data: auth } = await supabase.auth.getUser()
  if (token !== initToken) return
  const me = auth?.user?.id || null

  const { data: roomRows, error: roomErr } = await supabase.rpc('chat_get_room', { p_company: companyId })
  if (token !== initToken) return
  if (roomErr || !roomRows?.length) {
    if (!warned) {
      warned = true
      toast.error(roomErr?.message || 'This company has no chat yet')
    }
    set({ me, loading: false, ready: true })
    return
  }

  const [members, list, unread] = await Promise.all([
    fetchMembers(companyId),
    supabase.rpc('chat_message_list', { p_company: companyId, p_before: null, p_limit: PAGE_SIZE }),
    supabase.rpc('chat_unread_count', { p_company: companyId }),
  ])
  if (token !== initToken) return
  if (list.error) toast.error(list.error.message || 'Could not load messages')

  set({
    me,
    room: { id: roomRows[0].room_id, name: roomRows[0].room_name },
    members: members || {},
    messages: (list.data || []).slice().reverse().map((m) => ({ ...m, deleted: !!m.deleted, attachments: m.attachments || [] })),
    hasMore: (list.data || []).length === PAGE_SIZE,
    unread: unread.data || 0,
    loading: false,
    ready: true,
  })
  if (refs > 0) subscribeRealtime()
}

// Pull what was missed while no header was mounted (for example while moving between layouts).
async function catchUp() {
  const companyId = state.companyId
  const { data, error } = await supabase.rpc('chat_message_list', { p_company: companyId, p_before: null, p_limit: PAGE_SIZE })
  if (error || companyId !== state.companyId) return
  let messages = state.messages
  ;(data || []).slice().reverse().forEach((m) => { messages = upsert(messages, { ...m, deleted: !!m.deleted, attachments: m.attachments || [] }) })
  const { data: unread } = await supabase.rpc('chat_unread_count', { p_company: companyId })
  set({ messages, unread: state.open ? 0 : unread || 0 })
}

// Each header calls this on mount. The first mounted host draws the floating panel.
export function attachChat(companyId, hostId) {
  refs += 1
  if (refs === 1 && typeof window !== 'undefined') {
    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)
  }
  if (hostId) set({ hosts: [...state.hosts, hostId] })
  if (state.companyId !== companyId) {
    init(companyId)
  } else if (!channel && state.room) {
    subscribeRealtime()
    catchUp()
  }
  return () => {
    refs -= 1
    if (refs <= 0 && typeof window !== 'undefined') {
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online', goOnline)
    }
    if (hostId) set({ hosts: state.hosts.filter((h) => h !== hostId) })
    if (refs <= 0 && channel) {
      supabase.removeChannel(channel)
      channel = null
    }
  }
}

export async function markRead() {
  if (!state.companyId) return
  set({ unread: 0 })
  const { error } = await supabase.rpc('chat_mark_read', { p_company: state.companyId })
  if (error) console.error('chat_mark_read', error)
}

export function openChat() { set({ open: true }); markRead() }
export function closeChat() { set({ open: false, expanded: false }) }
export function toggleChat() { state.open ? closeChat() : openChat() }
export function setExpanded(expanded) { set({ expanded }) }
export function setReplyTo(replyTo) { set({ replyTo }) }

export async function loadOlder() {
  if (!state.messages.length || state.loadingOlder) return
  set({ loadingOlder: true })
  const { data, error } = await supabase.rpc('chat_message_list', {
    p_company: state.companyId,
    p_before: state.messages[0].created_at,
    p_limit: PAGE_SIZE,
  })
  if (error) {
    set({ loadingOlder: false })
    toast.error(error.message || 'Could not load older messages')
    return
  }
  const have = new Set(state.messages.map((m) => m.id))
  const older = (data || []).slice().reverse().filter((m) => !have.has(m.id)).map((m) => ({ ...m, deleted: !!m.deleted, attachments: m.attachments || [] }))
  set({ messages: [...older, ...state.messages], hasMore: (data || []).length === PAGE_SIZE, loadingOlder: false })
}

function checkFile(file, name) {
  if (!file || !file.size) return `${name || 'This file'} is empty`
  if (file.size > MAX_FILE_BYTES) return `${name} is larger than ${MAX_FILE_BYTES / 1024 / 1024} MB`
  if (BLOCKED_EXT.test(name || '')) return `Files of this type cannot be sent: ${name}`
  return null
}

// Add chosen or pasted files to the message being written.
export function addPending(fileList) {
  const files = Array.from(fileList || [])
  if (!files.length) return
  const next = state.pending.slice()
  for (const file of files) {
    if (next.length >= MAX_FILES) {
      toast.error(`You can attach at most ${MAX_FILES} files to one message`)
      break
    }
    const err = checkFile(file, file.name || 'This file')
    if (err) {
      toast.error(err)
      continue
    }
    const isImage = (file.type || '').startsWith('image/')
    next.push({
      id: Math.random().toString(36).slice(2),
      file,
      name: file.name || (isImage ? 'image.png' : 'file'),
      kind: isImage ? 'image' : 'file',
      preview: isImage ? URL.createObjectURL(file) : null,
    })
  }
  set({ pending: next })
}

export function removePending(id) {
  const item = state.pending.find((p) => p.id === id)
  if (item?.preview) URL.revokeObjectURL(item.preview)
  set({ pending: state.pending.filter((p) => p.id !== id) })
}

function clearPending() {
  state.pending.forEach((p) => p.preview && URL.revokeObjectURL(p.preview))
  set({ pending: [] })
}

// Upload the files, then send the message with their locations. Returns true when sent.
async function deliver(text, files) {
  const body = (text || '').trim()
  if (!body && !files.length) return false
  if (state.uploading) return false
  const replyTo = state.replyTo
  const uploaded = []
  set({ uploading: true })
  try {
    for (const f of files) {
      const safe = f.name.replace(/[^\w.\- ]+/g, '_').slice(-120)
      const path = `${state.companyId}/chat/${state.room.id}/${crypto.randomUUID()}-${safe}`
      const { error: upErr } = await supabase.storage
        .from(FILE_BUCKET)
        .upload(path, f.file, { contentType: f.file.type || undefined, upsert: false })
      if (upErr) throw upErr
      uploaded.push({
        path, name: f.name, mime: f.file.type || null, size_bytes: f.file.size,
        kind: f.kind, duration_ms: f.duration_ms || null,
      })
    }
    const { data, error } = await supabase.rpc('chat_send', {
      p_company: state.companyId,
      p_body: body,
      p_reply_to: replyTo?.id || null,
      p_attachments: uploaded.length ? uploaded : null,
    })
    if (error) throw error
    set({
      replyTo: null,
      messages: state.messages.some((m) => m.id === data)
        ? state.messages
        : [...state.messages, {
            id: data, sender: state.me, body, reply_to: replyTo?.id || null,
            created_at: new Date().toISOString(), edited_at: null, deleted: false,
            attachments: uploaded.map((u) => ({
              id: Math.random().toString(36).slice(2), path: u.path, name: u.name, mime: u.mime,
              size: u.size_bytes, kind: u.kind, duration_ms: u.duration_ms,
            })),
          }],
    })
    return true
  } catch (e) {
    if (uploaded.length) supabase.storage.from(FILE_BUCKET).remove(uploaded.map((u) => u.path))
    toast.error(e?.message || 'Message was not sent')
    return false
  } finally {
    set({ uploading: false })
  }
}

export async function sendMessage(text) {
  const ok = await deliver(text, state.pending)
  if (ok) clearPending()
  return ok
}

export async function sendVoice(blob, durationMs, mimeType) {
  const ext = /mp4/.test(mimeType) ? 'm4a' : /ogg/.test(mimeType) ? 'ogg' : 'webm'
  const file = new File([blob], `voice-note-${Date.now()}.${ext}`, { type: mimeType })
  const err = checkFile(file, file.name)
  if (err) {
    toast.error(err)
    return false
  }
  return deliver('', [{ file, name: file.name, kind: 'voice', duration_ms: Math.round(durationMs) }])
}

// Short-lived link to a stored file. Cached so scrolling does not request the same link again.
const urlCache = new Map()
export async function getFileUrl(path, download) {
  const key = `${path}|${download || ''}`
  const hit = urlCache.get(key)
  if (hit && hit.exp > Date.now()) return hit.url
  const { data, error } = await supabase.storage
    .from(FILE_BUCKET)
    .createSignedUrl(path, 3600, download ? { download } : undefined)
  if (error || !data?.signedUrl) return null
  urlCache.set(key, { url: data.signedUrl, exp: Date.now() + 50 * 60 * 1000 })
  return data.signedUrl
}

export async function editMessage(id, text) {
  const body = (text || '').trim()
  if (!body) {
    toast.error('Message cannot be empty')
    return false
  }
  const { error } = await supabase.rpc('chat_edit', { p_message: id, p_body: body })
  if (error) {
    toast.error(error.message || 'Could not edit the message')
    return false
  }
  set({ messages: state.messages.map((m) => (m.id === id ? { ...m, body, edited_at: new Date().toISOString() } : m)) })
  toast.success('Message updated')
  return true
}

export async function removeMessage(id) {
  const { error } = await supabase.rpc('chat_delete', { p_message: id })
  if (error) {
    toast.error(error.message || 'Could not delete the message')
    return false
  }
  set({ messages: state.messages.map((m) => (m.id === id ? { ...m, body: '', deleted: true } : m)) })
  toast.success('Message deleted')
  return true
}