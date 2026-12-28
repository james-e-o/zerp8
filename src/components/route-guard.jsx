"use client"

import { useEffect, useRef } from "react"
import { useParams, usePathname, useRouter } from "next/navigation"
import { toast } from "sonner"
import { Spinner } from "@/components/ui/spinner"
import { useAccess } from "@/hooks/use-access"
import { requiredChecks } from "@/lib/route-access"

// Keeps people off pages they have no permission for, however they got there (typed URL, bookmark, old link).
// Pages with no rule in lib/route-access.js render at once. A page with a rule waits for permissions to load, then either
// renders or sends the person to the nearest dashboard with a toast. Dashboards have no rule, so this cannot loop.
export default function RouteGuard({ children }) {
  const { isLoading, hasAnyPermission } = useAccess()
  const pathname = usePathname()
  const { companyId, branchId } = useParams()
  const router = useRouter()
  const handled = useRef(null)

  const checks = requiredChecks(pathname)
  const denied = Boolean(checks) && !isLoading && !hasAnyPermission(checks)

  useEffect(() => {
    if (!denied || handled.current === pathname) return
    handled.current = pathname
    toast.error("You don't have access to that page")
    router.replace(branchId ? `/dashboard/company/${companyId}/branches/${branchId}` : `/dashboard/company/${companyId}`)
  }, [denied, pathname, router, companyId, branchId])

  if (checks && (isLoading || denied)) {
    return (
      <div className="overflow-hidden flex text-core justify-center items-center h-full">
        <Spinner className="size-8 text-army" spinning={true} />
      </div>
    )
  }
  return children
}
