'use client'

import { useEffect } from 'react'
import { useParams } from 'next/navigation'
import ChatView from '@/components/chat/chat-view'
import { attachChat } from '@/lib/chat-store'

// Full-page chat (direct link, company sidebar). The same chat is available as a floating panel from every header.
export default function CompanyChatPage() {
  const { companyId } = useParams()

  useEffect(() => {
    if (!companyId) return
    // null: this page is not a panel host, the header's floating panel is unaffected
    return attachChat(companyId, null)
  }, [companyId])

  return (
    <div className="h-[calc(100vh-7rem)] overflow-hidden rounded-md border border-border">
      <ChatView variant="page" />
    </div>
  )
}
