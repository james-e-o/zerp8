"use client"

import { useEffect } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"

const TEXT = {
  branch: "You don't have access to that branch",
  permission: "You don't have access to that page",
  plan: "That module is not part of your company's plan",
}

// Server layouts cannot show a toast. They redirect with ?denied=branch|permission|plan and this shows it once and tidies the URL.
export default function DeniedToast() {
  const params = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()
  const denied = params.get("denied")

  useEffect(() => {
    if (!denied) return
    toast.error(TEXT[denied] || TEXT.permission)
    router.replace(pathname)
  }, [denied, pathname, router])

  return null
}
