'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import ChatView from '@/components/chat/chat-view'
import { closeChat, setExpanded, useChat } from '@/lib/chat-store'

// The floating chat panel. Rendered by one header at a time (see chat-header-actions.jsx).
export default function ChatDock() {
  const { open, expanded } = useChat()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      if (expanded) setExpanded(false)
      else closeChat()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, expanded])

  if (!mounted) return null

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.section
          key="chat-dock"
          role="dialog"
          aria-label="Company chat"
          className={
            expanded
              ? 'fixed inset-0 z-50 overflow-hidden bg-background shadow-[0_16px_48px_rgba(15,23,42,0.16)]'
              : 'fixed bottom-4 right-4 z-50 h-[34rem] max-h-[calc(100vh-2rem)] w-[24rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-md border border-border bg-background shadow-[0_16px_48px_rgba(15,23,42,0.22)]'
          }
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          <ChatView variant={expanded ? 'expanded' : 'dock'} />
        </motion.section>
      )}
    </AnimatePresence>,
    document.body
  )
}
