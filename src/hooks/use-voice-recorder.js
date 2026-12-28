'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { MAX_VOICE_MS } from '@/lib/chat-store'

const MIN_MS = 1000

// Records a voice note with the browser's MediaRecorder. When recording stops (or hits the time limit),
// onFinish(blob, durationMs, mimeType) is called. cancel() throws the recording away.
export function useVoiceRecorder(onFinish) {
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)

  const recorder = useRef(null)
  const stream = useRef(null)
  const chunks = useRef([])
  const startedAt = useRef(0)
  const timer = useRef(null)
  const cancelled = useRef(false)
  const finishRef = useRef(onFinish)
  finishRef.current = onFinish

  const release = useCallback(() => {
    clearInterval(timer.current)
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
    recorder.current = null
    setRecording(false)
    setElapsed(0)
  }, [])

  const stop = useCallback(() => {
    const rec = recorder.current
    if (rec && rec.state !== 'inactive') rec.stop()
  }, [])

  const start = useCallback(async () => {
    if (recording) return
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      toast.error('Voice notes are not supported in this browser')
      return
    }
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.current = media
      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']
        .find((t) => MediaRecorder.isTypeSupported(t))
      const rec = new MediaRecorder(media, mime ? { mimeType: mime } : undefined)
      chunks.current = []
      cancelled.current = false

      rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.current.push(e.data) }
      rec.onstop = () => {
        const duration = Date.now() - startedAt.current
        const type = rec.mimeType || mime || 'audio/webm'
        const blob = new Blob(chunks.current, { type })
        const wasCancelled = cancelled.current
        release()
        if (wasCancelled) return
        if (duration < MIN_MS || blob.size === 0) {
          toast.error('Voice note was too short')
          return
        }
        finishRef.current?.(blob, duration, type)
      }

      rec.start()
      recorder.current = rec
      startedAt.current = Date.now()
      setRecording(true)
      timer.current = setInterval(() => {
        const ms = Date.now() - startedAt.current
        setElapsed(ms)
        if (ms >= MAX_VOICE_MS) stop()
      }, 250)
    } catch (e) {
      release()
      toast.error(
        e?.name === 'NotAllowedError'
          ? 'Microphone access is blocked. Allow it in your browser settings to record voice notes.'
          : 'Could not start recording'
      )
    }
  }, [recording, release, stop])

  const cancel = useCallback(() => {
    cancelled.current = true
    stop()
  }, [stop])

  // Leaving the page discards an unfinished recording and frees the microphone.
  useEffect(() => () => {
    cancelled.current = true
    const rec = recorder.current
    if (rec && rec.state !== 'inactive') rec.stop()
    clearInterval(timer.current)
    stream.current?.getTracks().forEach((t) => t.stop())
  }, [])

  return { recording, elapsed, start, stop, cancel }
}
