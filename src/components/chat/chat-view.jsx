'use client'

import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Check, Loader2, Maximize2, Minimize2, MessageSquare, Paperclip, Pencil, Reply, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import ChatAttachment from '@/components/chat/chat-attachment'
import ChatComposer from '@/components/chat/chat-composer'
import { CompanyInfoContext } from '@/app/dashboard/company/[companyId]/companyInfoProvider'
import {
  addPending, avatarSrc, closeChat, editMessage, initialsOf, loadOlder, markRead, removeMessage,
  setExpanded, setReplyTo, useChat,
} from '@/lib/chat-store'

function dayLabel(iso) {
  const d = new Date(iso)
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}
const timeLabel = (iso) => new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })

function PersonAvatar({ person, className = 'size-6' }) {
  return (
    <Avatar className={className}>
      <AvatarImage src={avatarSrc(person?.avatar)} alt={person?.name || ''} />
      <AvatarFallback className="text-[9px]">{initialsOf(person?.name)}</AvatarFallback>
    </Avatar>
  )
}

// variant: 'dock' (small floating panel), 'expanded' (covers the screen) or 'page' (the /chat route)
export default function ChatView({ variant = 'dock' }) {
  const chat = useChat()
  const { me, room, members, messages, hasMore, loading, loadingOlder, unread, replyTo, connection, notice } = chat
  const companyInfo = useContext(CompanyInfoContext)
  const chatTitle = companyInfo?.info?.name
    ? `${companyInfo.info.name} Chat`
    : room?.name || 'Company chat'

  const [editing, setEditing] = useState(null)
  const [dragging, setDragging] = useState(false)
  const scrollRef = useRef(null)
  const bottomRef = useRef(null)
  const stick = useRef(true)

  useEffect(() => {
    if (stick.current) bottomRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length, loading, variant])

  // Anything that arrives while this view is on screen counts as read.
  useEffect(() => {
    if (unread > 0 && typeof document !== 'undefined' && document.visibilityState === 'visible') markRead()
  }, [unread])

  const byId = useMemo(() => {
    const map = {}
    messages.forEach((m) => { map[m.id] = m })
    return map
  }, [messages])

  const nameOf = (uid) => (uid === me ? 'You' : members[uid]?.name || 'Member')
  const iAmOwner = !!(me && members[me]?.isOwner)

  function onScroll() {
    const el = scrollRef.current
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
  }

  async function handleOlder() {
    const el = scrollRef.current
    const prev = el?.scrollHeight || 0
    stick.current = false
    await loadOlder()
    requestAnimationFrame(() => { if (el) el.scrollTop = el.scrollHeight - prev })
  }

  function onDrop(e) {
    e.preventDefault()
    setDragging(false)
    if (e.dataTransfer?.files?.length) {
      stick.current = true
      addPending(e.dataTransfer.files)
    }
  }

  const previewOf = (m) => (m.deleted ? 'Message deleted' : m.body || (m.attachments?.length ? 'Attachment' : ''))

  async function handleSaveEdit() {
    if (!editing) return
    if (await editMessage(editing.id, editing.body)) setEditing(null)
  }

  const wide = variant !== 'dock'
  let lastDay = ''

  return (
    <div
      className="relative flex h-full min-h-0 flex-col bg-background"
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault()
          setDragging(true)
        }
      }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false) }}
      onDrop={onDrop}
    >
      {dragging && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center gap-2 border-2 border-dashed border-core bg-background/90 text-sm text-core">
          <Paperclip className="size-4" /> Drop files to attach
        </div>
      )}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-card px-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-sm bg-core_light text-core">
            <MessageSquare className="size-4" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-foreground">{chatTitle}</h2>
            <p className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <span
                className={`inline-block size-1.5 rounded-full ${
                  connection === 'online' ? 'bg-green-500' : connection === 'offline' ? 'bg-red-500' : 'bg-muted-foreground/50'
                }`}
                aria-label={connection === 'online' ? 'Connected' : connection === 'offline' ? 'Connection lost' : 'Connecting'}
              />
              {Object.keys(members).length} members
            </p>
          </div>
        </div>
        {variant !== 'page' && (
          <div className="flex items-center gap-1">
            <Button type="button" variant="ghost" size="icon-sm" onClick={() => setExpanded(!wide)} aria-label={wide ? 'Make smaller' : 'Expand chat'}>
              {wide ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            </Button>
            <Button type="button" variant="ghost" size="icon-sm" onClick={closeChat} aria-label="Close chat">
              <X className="size-4" />
            </Button>
          </div>
        )}
      </header>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className={`shrink-0 px-3 py-1 text-center text-[10px] ${
            notice === 'lost' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'
          }`}
        >
          {notice === 'lost' ? 'Connection lost. Trying to reconnect…' : 'Connection restored'}
        </div>
      )}

      {loading ? (
        <div className="flex flex-1 items-center justify-center text-xs text-muted-foreground">
          <Loader2 className="mr-2 size-4 animate-spin" /> Loading chat…
        </div>
      ) : !room ? (
        <div className="flex flex-1 items-center justify-center p-6 text-center text-xs text-muted-foreground">
          Chat is not available for this company yet.
        </div>
      ) : (
        <>
          <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-3">
            <div className={wide ? 'mx-auto w-full max-w-3xl' : ''}>
              {hasMore && (
                <div className="flex justify-center pb-2">
                  <Button variant="outline" size="sm" onClick={handleOlder} disabled={loadingOlder}>
                    {loadingOlder ? <Loader2 className="mr-2 size-3 animate-spin" /> : null}
                    Load older messages
                  </Button>
                </div>
              )}
              {messages.length === 0 && (
                <p className="py-10 text-center text-xs text-muted-foreground">No messages yet. Say hello to your team.</p>
              )}

              {messages.map((m, idx) => {
                const day = dayLabel(m.created_at)
                const showDay = day !== lastDay
                lastDay = day
                const mine = m.sender === me
                const prev = messages[idx - 1]
                const sameSender = prev && prev.sender === m.sender && !showDay
                const parent = m.reply_to ? byId[m.reply_to] : null
                const canDelete = !m.deleted && (mine || iAmOwner)
                const isEditing = editing?.id === m.id
                const person = members[m.sender]

                return (
                  <div key={m.id}>
                    {showDay && (
                      <div className="my-3 flex justify-center">
                        <span className="rounded-full bg-muted px-3 py-0.5 text-[10px] text-muted-foreground">{day}</span>
                      </div>
                    )}
                    <div className={`group flex gap-2 ${mine ? 'justify-end' : 'justify-start'}`}>
                      {!mine && (
                        <div className="w-6 shrink-0 pt-0.5">{!sameSender && <PersonAvatar person={person} />}</div>
                      )}
                      <div className={`flex max-w-[80%] flex-col ${mine ? 'items-end' : 'items-start'}`}>
                        {!sameSender && !mine && (
                          <span className="mb-0.5 mt-1 text-[11px] font-medium text-muted-foreground">
                            {nameOf(m.sender)}{person?.isOwner ? ' · owner' : ''}
                          </span>
                        )}
                        <div className={`rounded-sm px-3 py-2 text-xs ${mine ? 'bg-core text-white' : 'bg-muted text-foreground'}`}>
                          {m.reply_to && (
                            <div className={`mb-1 border-l-2 pl-2 text-[11px] opacity-80 ${mine ? 'border-white/60' : 'border-foreground/30'}`}>
                              {parent ? (
                                <>
                                  <span className="font-medium">{nameOf(parent.sender)}</span>
                                  <div className="line-clamp-2">{previewOf(parent)}</div>
                                </>
                              ) : (
                                <span>Earlier message</span>
                              )}
                            </div>
                          )}
                          {m.deleted ? (
                            <span className="italic opacity-70">This message was deleted</span>
                          ) : isEditing ? (
                            <div className="flex flex-col gap-2">
                              <Textarea
                                autoFocus
                                value={editing.body}
                                onChange={(e) => setEditing({ ...editing, body: e.target.value })}
                                className="min-h-[60px] w-64 max-w-full bg-background text-xs text-foreground"
                                maxLength={4000}
                              />
                              <div className="flex justify-end gap-1">
                                <Button size="icon-sm" variant="secondary" onClick={() => setEditing(null)} aria-label="Cancel edit"><X className="size-3" /></Button>
                                <Button size="icon-sm" onClick={handleSaveEdit} aria-label="Save edit"><Check className="size-3" /></Button>
                              </div>
                            </div>
                          ) : (
                            <>
                              {m.attachments?.length > 0 && (
                                <div className={`flex flex-col gap-2 ${m.body ? 'mb-2' : ''}`}>
                                  {m.attachments.map((att) => (
                                    <ChatAttachment key={att.id} att={att} mine={mine} />
                                  ))}
                                </div>
                              )}
                              {m.body && <span className="whitespace-pre-wrap break-words">{m.body}</span>}
                            </>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[10px] text-muted-foreground">
                          <span>{timeLabel(m.created_at)}{m.edited_at && !m.deleted ? ' · edited' : ''}</span>
                          {!m.deleted && !isEditing && (
                            <span className="hidden items-center gap-1 group-hover:flex">
                              <button type="button" title="Reply" onClick={() => setReplyTo(m)} className="hover:text-foreground"><Reply className="size-3" /></button>
                              {mine && m.body && (
                                <button type="button" title="Edit" onClick={() => setEditing({ id: m.id, body: m.body })} className="hover:text-foreground"><Pencil className="size-3" /></button>
                              )}
                              {canDelete && (
                                <button type="button" title="Delete" onClick={() => removeMessage(m.id)} className="hover:text-destructive"><Trash2 className="size-3" /></button>
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
              <div ref={bottomRef} />
            </div>
          </div>

          <div className="shrink-0 border-t border-border bg-card p-3">
            <div className={wide ? 'mx-auto w-full max-w-3xl' : ''}>
              {replyTo && (
                <div className="mb-2 flex items-start justify-between rounded-sm border-l-2 border-core bg-muted px-2 py-1 text-[11px]">
                  <div className="min-w-0">
                    <span className="font-medium">Replying to {nameOf(replyTo.sender)}</span>
                    <div className="line-clamp-1 text-muted-foreground">{previewOf(replyTo)}</div>
                  </div>
                  <button type="button" onClick={() => setReplyTo(null)} className="text-muted-foreground hover:text-foreground" aria-label="Cancel reply">
                    <X className="size-3" />
                  </button>
                </div>
              )}
              <ChatComposer />
            </div>
          </div>
        </>
      )}
    </div>
  )
}