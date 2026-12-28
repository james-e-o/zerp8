"use client"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { SidebarHeader, useSidebar } from "@/components/ui/sidebar"
import Link from "next/link"
import { useParams } from "next/navigation"

export default function CompanySidebarHeader({ company }) {
  const { open } = useSidebar()
  const params = useParams()
  const companyName = company?.name?.trim() || "Company"
  const companyId = company?.id || company?.company_id || params.companyId
  const dashboardPath = companyId ? `/dashboard/company/${companyId}` : "/dashboard"
  const companyInitials =
    companyName
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "CO"
  const companyLogo = company?.logo || company?.logo_url

  return (
    <SidebarHeader className="bg-white">
      <Link
        href={dashboardPath}
        aria-label={`Go to ${companyName} dashboard`}
        className={`flex w-full items-center rounded-md hover:bg-muted/50 ${
          open ? "gap-3 px-2 py-3" : "justify-center py-2"
        }`}
      >
        <Avatar className={`shrink-0 rounded-lg border ${open ? "size-10" : "size-8"}`}>
          <AvatarImage src={companyLogo} alt={companyName} className="object-contain" />
          <AvatarFallback className="rounded-lg bg-core text-sm font-semibold text-white">
            {companyInitials}
          </AvatarFallback>
        </Avatar>
        {open && <span className="min-w-0 truncate text-base font-bold text-zinc-900">{companyName}</span>}
      </Link>
    </SidebarHeader>
  )
}
