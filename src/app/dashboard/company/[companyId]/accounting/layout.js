import { redirect } from "next/navigation"
import { getModuleAccessLevelServer } from "@/lib/module-access-server"
import { createSupabaseServerClient } from "@/config/supabaseServer"
import ModuleShell from "@/components/subscriptions/module-shell"

// One entry per section. The tabs inside each section come from that section's own layout.
const NAVIGATION_ITEMS = [
  { label: "Overview", icon: "Home", path: "" },
  { label: "Assets", icon: "Building2", path: "/assets" },
  { label: "Budgeting", icon: "LayoutTemplate", path: "/budgeting" },
  { label: "Cash & Bank", icon: "CreditCard", path: "/cash-and-bank" },
  { label: "General", icon: "FileStack", path: "/general" },
  { label: "Income & Expenses", icon: "BadgeDollarSign", path: "/income-expenses" },
  { label: "Payables", icon: "Receipt", path: "/payables" },
  { label: "Receivables", icon: "Users", path: "/receivables" },
  { label: "Reports", icon: "BarChart3", path: "/reports" },
  { label: "Settings", icon: "Settings2", path: "/settings" },
  { label: "Taxation", icon: "FileText", path: "/taxation" },
]

export default async function AccountingLayout({ children, params }) {
  const resolvedParams = await params
  const { companyId } = resolvedParams
  if (!companyId) redirect("/dashboard")

  // 1. Subscription: same rule as the branch modules
  const level = await getModuleAccessLevelServer(companyId, "accounting")
  if (level === "none") {
    redirect(`/dashboard/company/${companyId}/subscriptions`)
  }

  // 2. Company-level accounting is only for people with company-wide reach and the company accounting permission.
  //    The database enforces this on every call; this only keeps everyone else off the pages.
  const supabase = await createSupabaseServerClient()
  const { data: allowed } = await supabase.rpc("acct_company_access", { p_company: companyId })
  if (allowed !== true) {
    redirect(`/dashboard/company/${companyId}`)
  }

  return (
    <ModuleShell
      params={resolvedParams}
      title="Accounting"
      items={NAVIGATION_ITEMS}
      basePath={`/dashboard/company/${companyId}/accounting`}
      access={{ level, reason: null, graceEndsAt: null }}
      moduleKey="accounting"
    >
      {children}
    </ModuleShell>
  )
}
