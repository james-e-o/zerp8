'use client'

import { useContext, useEffect, useRef } from 'react'
import { MessageSquare } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { CompanyInfoContext } from '@/app/dashboard/company/[companyId]/companyInfoProvider'
import ChatDock from '@/components/chat/chat-dock'
import { attachChat, avatarSrc, toggleChat, useChat } from '@/lib/chat-store'

// Put this at the right-hand end of any header: chat button with unread badge, the signed-in person's avatar,
// and (from one header at a time) the floating chat panel.
export default function ChatHeaderActions({ companyId }) {
  const hostId = useRef(null)
  if (!hostId.current) hostId.current = Math.random().toString(36).slice(2)

  const { hosts, me, members, unread, open } = useChat()
  const companyInfo = useContext(CompanyInfoContext)

  useEffect(() => {
    if (!companyId) return
    return attachChat(companyId, hostId.current)
  }, [companyId])

  const isHost = hosts[0] === hostId.current
  const person = me ? members[me] : null
  const companyName = companyInfo?.info?.name || 'Company'
  const roleLabel = person ? (person.isOwner ? 'Owner' : 'Staff') : 'Company member'

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={toggleChat}
        aria-label="Company chat"
        aria-pressed={open}
        className="relative"
      >
        <MessageSquare className="size-4" />
        {unread > 0 && (
          <span className="pointer-events-none absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-core px-1 text-[9px] font-semibold leading-none text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Account information"
            className="rounded-full p-0"
          >
            <Avatar className="size-7 border-2 border-amber-300" title={person?.name || undefined}>
              <AvatarImage src={avatarSrc(person?.avatar)} alt={person?.name || 'You'} />
              <AvatarFallback>
                <img src="/dummy.jpg" alt="" className="size-full object-cover" />
              </AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" side="bottom" className="w-64">
          <DropdownMenuLabel className="font-normal">
            <span className="block truncate font-medium">{person?.name || 'Your account'}</span>
            <span className="text-xs text-muted-foreground">{roleLabel}</span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
            Company
          </DropdownMenuLabel>
          <div className="px-2 pb-1.5 text-sm font-medium">{companyName}</div>
        </DropdownMenuContent>
      </DropdownMenu>
      {isHost && <ChatDock />}
    </>
  )
}
