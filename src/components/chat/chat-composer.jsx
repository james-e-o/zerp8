'use client'

import { useRef, useState } from 'react'
import { FileText, Loader2, Mic, Paperclip, Send, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useVoiceRecorder } from '@/hooks/use-voice-recorder'
import { formatClock } from '@/components/chat/chat-attachment'
import { MAX_VOICE_MS, addPending, removePending, sendMessage, sendVoice, useChat } from '@/lib/chat-store'

export default function ChatComposer() {
  const { pending, uploading } = useChat()
  const [text, setText] = useState('')
  const fileInput = useRef(null)

  const voice = useVoiceRecorder((blob, duration, type) => sendVoice(blob, duration, type))
  const canSend = (text.trim() || pending.length > 0) && !uploading

  async function handleSend() {
    if (!canSend) return
    if (await sendMessage(text)) setText('')
  }

  function onPaste(e) {
    const files = Array.from(e.clipboardData?.files || [])
    if (files.length) {
      e.preventDefault()
      addPending(files)
    }
  }

  if (voice.recording) {
    return (
      <div className="flex items-center gap-2 rounded-sm border border-border bg-background p-2">
        <span className="size-2.5 shrink-0 animate-pulse rounded-full bg-red-500" />
        <span className="flex-1 text-xs tabular-nums">
          Recording {formatClock(voice.elapsed)} <span className="text-muted-foreground">/ {formatClock(MAX_VOICE_MS)}</span>
        </span>
        <Button type="button" variant="ghost" size="icon-sm" onClick={voice.cancel} aria-label="Discard recording">
          <Trash2 className="size-4" />
        </Button>
        <Button type="button" size="icon-sm" onClick={voice.stop} aria-label="Send voice note" className="rounded-sm bg-core text-white hover:bg-core/90">
          <Send className="size-4" />
        </Button>
      </div>
    )
  }

  return (
    <div>
      {pending.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {pending.map((p) => (
            <div key={p.id} className="relative flex items-center gap-2 rounded-sm border border-border bg-muted px-2 py-1 text-[11px]">
              {p.preview ? (
                <img src={p.preview} alt="" className="size-8 rounded-sm object-cover" />
              ) : (
                <FileText className="size-4 shrink-0" />
              )}
              <span className="max-w-[9rem] truncate">{p.name}</span>
              <button type="button" onClick={() => removePending(p.id)} className="text-muted-foreground hover:text-foreground" aria-label={`Remove ${p.name}`}>
                <X className="size-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-end gap-1 rounded-sm border border-border bg-background p-2 focus-within:border-core/50">
        <input
          ref={fileInput}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            addPending(e.target.files)
            e.target.value = ''
          }}
        />
        <Button type="button" variant="ghost" size="icon-sm" onClick={() => fileInput.current?.click()} disabled={uploading} aria-label="Attach files" className="shrink-0">
          <Paperclip className="size-4" />
        </Button>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={onPaste}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              handleSend()
            }
          }}
          aria-label="Write a message"
          placeholder="Write a message…"
          rows={1}
          maxLength={4000}
          className="max-h-32 min-h-9 resize-none border-0 bg-transparent px-2 py-2 text-xs shadow-none focus-visible:ring-0"
        />
        {text.trim() || pending.length > 0 || uploading ? (
          <Button
            type="button"
            size="icon-sm"
            onClick={handleSend}
            disabled={!canSend}
            aria-label="Send message"
            className="shrink-0 rounded-sm bg-core text-white hover:bg-core/90"
          >
            {uploading ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          </Button>
        ) : (
          <Button type="button" variant="ghost" size="icon-sm" onClick={voice.start} aria-label="Record a voice note" className="shrink-0">
            <Mic className="size-4" />
          </Button>
        )}
      </div>
    </div>
  )
}
