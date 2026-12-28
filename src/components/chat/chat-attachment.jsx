'use client'

import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Download, FileText, Pause, Play, X } from 'lucide-react'
import { getFileUrl } from '@/lib/chat-store'

export function formatSize(bytes) {
  if (!bytes && bytes !== 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function formatClock(ms) {
  const total = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

function useFileUrl(path) {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    let live = true
    getFileUrl(path).then((u) => { if (live) setUrl(u) })
    return () => { live = false }
  }, [path])
  return url
}

function ImageAttachment({ att }) {
  const url = useFileUrl(att.path)
  const [zoom, setZoom] = useState(false)

  useEffect(() => {
    if (!zoom) return
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setZoom(false) } }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [zoom])

  if (!url) return <div className="h-32 w-48 animate-pulse rounded-sm bg-foreground/10" />
  return (
    <>
      <button type="button" onClick={() => setZoom(true)} className="block overflow-hidden rounded-sm" aria-label={`Open ${att.name}`}>
        <img src={url} alt={att.name} className="max-h-56 max-w-full object-cover" loading="lazy" />
      </button>
      {zoom && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4" onClick={() => setZoom(false)}>
          <button type="button" className="absolute right-4 top-4 rounded-full bg-black/50 p-2 text-white" onClick={() => setZoom(false)} aria-label="Close image">
            <X className="size-5" />
          </button>
          <img src={url} alt={att.name} className="max-h-full max-w-full object-contain" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </>
  )
}

function FileAttachment({ att, mine }) {
  const [busy, setBusy] = useState(false)
  async function download() {
    setBusy(true)
    const url = await getFileUrl(att.path, att.name)
    setBusy(false)
    if (!url) {
      toast.error('Could not open the file')
      return
    }
    window.location.assign(url)
  }
  return (
    <button
      type="button"
      onClick={download}
      disabled={busy}
      className={`flex w-60 max-w-full items-center gap-2 rounded-sm border px-2 py-2 text-left ${mine ? 'border-white/30 hover:bg-white/10' : 'border-border hover:bg-background'}`}
    >
      <FileText className="size-5 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-medium">{att.name}</span>
        <span className="block text-[10px] opacity-70">{formatSize(att.size)}</span>
      </span>
      <Download className="size-4 shrink-0 opacity-70" />
    </button>
  )
}

function VoiceAttachment({ att, mine }) {
  const url = useFileUrl(att.path)
  const audio = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [current, setCurrent] = useState(0)
  const total = att.duration_ms || 0

  function toggle() {
    const el = audio.current
    if (!el) return
    if (playing) {
      el.pause()
    } else {
      el.play().catch(() => toast.error('Could not play this voice note'))
    }
  }

  const pct = total ? Math.min(100, (current / total) * 100) : 0
  return (
    <div className="flex w-56 max-w-full items-center gap-2">
      <button
        type="button"
        onClick={toggle}
        disabled={!url}
        aria-label={playing ? 'Pause voice note' : 'Play voice note'}
        className={`flex size-8 shrink-0 items-center justify-center rounded-full ${mine ? 'bg-white/20' : 'bg-core text-white'}`}
      >
        {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className={`h-1.5 w-full overflow-hidden rounded-full ${mine ? 'bg-white/25' : 'bg-foreground/15'}`}>
          <div className={`h-full ${mine ? 'bg-white' : 'bg-core'}`} style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-1 text-[10px] opacity-70">
          {playing || current > 0 ? formatClock(current) : formatClock(total)}
          {(playing || current > 0) && ` / ${formatClock(total)}`}
        </div>
      </div>
      {url && (
        <audio
          ref={audio}
          src={url}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => { setPlaying(false); setCurrent(0) }}
          onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime * 1000)}
        />
      )}
    </div>
  )
}

export default function ChatAttachment({ att, mine }) {
  if (att.kind === 'image') return <ImageAttachment att={att} />
  if (att.kind === 'voice') return <VoiceAttachment att={att} mine={mine} />
  return <FileAttachment att={att} mine={mine} />
}
