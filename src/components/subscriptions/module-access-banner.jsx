"use client"

import { useContext, useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { Eye, Clock } from "lucide-react"
import supabase from "@/config/supabaseClient"
import { Button } from "@/components/ui/button"
import { BranchContext } from "@/app/dashboard/company/[companyId]/branches/[branchId]/branchContext"
import { useModuleAccess } from "./module-access-context"

const formatDate = (value) => {
  if (!value) return ""
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
}

// The ONE banner a module can show. Priority is decided by the database (reason):
// subscription ended > branch not covered > module not covered for this branch > grace period.
// It explains and offers the way out; it does not list what is blocked.
export default function ModuleAccessBanner() {
  const { companyId } = useParams()
  const { readOnly, reason, graceEndsAt, moduleName } = useModuleAccess()
  const branchCtx = useContext(BranchContext)
  const branchName = branchCtx?.currentBranch?.name || "This branch"
  const module = moduleName || "This module"

  const inGrace = !readOnly && reason === "grace"
  const [canManage, setCanManage] = useState(false)

  useEffect(() => {
    if (!companyId || (!readOnly && !inGrace)) return
    let cancelled = false
    supabase.rpc("can_manage_subscription", { p_company: companyId }).then(({ data }) => {
      if (!cancelled) setCanManage(data === true)
    })
    return () => {
      cancelled = true
    }
  }, [companyId, readOnly, inGrace])

  if (!readOnly && !inGrace) return null

  let headline
  let detail = null
  let action = "Renew"

  if (inGrace) {
    headline = `Your subscription has ended. Full access until ${formatDate(graceEndsAt)}.`
    detail = "After that everything becomes view only. Renew to keep working."
  } else if (reason === "branch_not_covered") {
    headline = `View only. ${branchName} is not covered by your subscription.`
    action = "Update plan"
  } else if (reason === "module_not_covered") {
    headline = `View only. ${module} is not covered for ${branchName}.`
    action = "Update plan"
  } else if (reason === "module_not_in_plan") {
    headline = `View only. Your subscription does not include ${module}.`
    action = "Update plan"
  } else {
    headline = "View only. Your subscription has ended."
    detail = "Your records stay available to read and export."
  }

  const href = `/dashboard/company/${companyId}/subscriptions`

  return (
    <div
      role="status"
      className="mb-2 flex shrink-0 items-center gap-3 rounded-sm border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
    >
      {inGrace ? <Clock className="h-3.5 w-3.5 shrink-0" /> : <Eye className="h-3.5 w-3.5 shrink-0" />}
      <div className="min-w-0 grow">
        <p className="text-xs font-semibold">{headline}</p>
        {detail && <p className="mt-0.5 text-[10px] leading-relaxed opacity-90">{detail}</p>}
      </div>
      {canManage ? (
        <Button asChild size="sm" variant="outline" className="h-7 shrink-0 border-amber-300 bg-transparent text-xs">
          <Link href={href}>{action}</Link>
        </Button>
      ) : (
        <p className="shrink-0 text-[10px] opacity-90">Ask your account owner to {action === "Renew" ? "renew" : "update the plan"}.</p>
      )}
    </div>
  )
}
