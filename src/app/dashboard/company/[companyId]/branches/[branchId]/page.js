"use client"

import { useContext } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import { BranchContext } from "./branchContext"
import { CompanyInfoContext } from "../../companyInfoProvider"
import { ReusableBranchSidebar } from "./branchLayoutClient"
import useAccess from "@/hooks/use-access"
import useDashboardStats from "@/hooks/use-dashboard-stats"
import useNotificationFeed from "@/hooks/use-notification-feed"
import WaitingForMeCard from "@/components/notifications/waiting-for-me-card"
import RecentNotifications from "@/components/dashboard/recent-notifications"
import { ModuleAccessProvider } from "@/components/subscriptions/module-access-context"
import ModuleAccessBanner from "@/components/subscriptions/module-access-banner"
import {
  MapPin,
  Phone,
  Mail,
  ArrowRight,
  Package,
  FileText,
  ClipboardList,
  Bell,
  ListChecks,
  Users2,
  Boxes,
} from "lucide-react"

// ─────────────────────────────────────────────────────────────
// Record header — matches the company dashboard's receipt-tape style.
// ─────────────────────────────────────────────────────────────
function BranchRecordHeader({ branch }) {
  const initials = (branch?.name || "?").slice(0, 2).toUpperCase()
  return (
    <div className="bg-card border border-border rounded-lg px-4 py-3 mb-3">
      <div className="flex items-center gap-3">
        <div className="size-9 rounded-md bg-core_light flex items-center justify-center shrink-0">
          <span className="text-core font-semibold text-sm">{initials}</span>
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold text-foreground truncate">
            {branch?.name || "Branch"}
          </h1>
          <p className="text-[11px] font-mono text-muted-foreground tracking-wide mt-0.5">
            {(branch?.status || "ACTIVE").toUpperCase()}
            <span className="mx-2 text-muted-foreground/40">·</span>
            {branch?.isheadoffice ? "HEAD OFFICE" : "BRANCH"}
            <span className="mx-2 text-muted-foreground/40">·</span>
            {branch?.base_currency || "—"}
          </p>
        </div>
      </div>

      {(branch?.address || branch?.phone || branch?.email) && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 pt-3 border-t border-border">
          {branch?.address && (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <MapPin className="size-3.5" />
              {branch.address}
              {branch.city ? `, ${branch.city}` : ""}
            </span>
          )}
          {branch?.phone && (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Phone className="size-3.5" />
              {branch.phone}
            </span>
          )}
          {branch?.email && (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Mail className="size-3.5" />
              {branch.email}
            </span>
          )}
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// KPI strip — same hairline pattern used across the app.
// ─────────────────────────────────────────────────────────────
function KpiStrip({ items }) {
  return (
    <div className="mb-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
      {items.map((item, i) => (
        <div key={i} className="bg-card border border-border rounded-lg px-4 py-3">
          <div className="flex items-center gap-2 mb-1">
            <item.icon className="size-3 text-core" />
            <p className="text-xs text-muted-foreground font-medium">{item.label}</p>
          </div>
          <span className="text-xl font-mono font-semibold text-foreground">{item.value}</span>
        </div>
      ))}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// Modules grid — Shopify-app-tile style quick access to what's
// enabled for this branch, instead of a generic "quick actions" row.
// ─────────────────────────────────────────────────────────────
function ModulesGrid({ modules, basePath }) {
  const branchModules = (modules || []).filter((m) => m.branchlevel)

  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <h3 className="text-sm font-semibold text-foreground">Modules</h3>
      </div>
      {branchModules.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3">
          {branchModules.map((m) => (
            <Link
              key={m.key}
              href={`${basePath}/modules/${m.key}`}
              className="border border-border rounded-md p-3 hover:border-core/40 hover:bg-core_light/20 transition-colors group"
            >
              <div className="size-8 rounded-md bg-muted group-hover:bg-card flex items-center justify-center mb-2">
                <Boxes className="size-3.5 text-muted-foreground group-hover:text-core transition-colors" />
              </div>
              <p className="text-xs font-medium text-foreground">{m.name}</p>
            </Link>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground py-6 text-center">
          No modules enabled for this branch yet.
        </p>
      )}
    </div>
  )
}

// One notice for the whole branch (never one per module): the plan ended > this branch is not
// covered > the grace days are running. A single module being view-only is shown by its lock icon.
const REASON_PRIORITY = ["subscription_expired", "branch_not_covered", "module_not_covered", "module_not_in_plan"]

function branchAccessNotice(moduleAccess, modules) {
  const keys = (modules || []).filter((m) => m.branchlevel).map((m) => m.key)
  const entries = keys.map((k) => moduleAccess?.[k]).filter(Boolean)
  if (entries.length === 0) return null

  const allReadOnly = entries.every((e) => e.level === "read_only")
  if (allReadOnly) {
    const reason = REASON_PRIORITY.find((r) => entries.some((e) => e.reason === r)) || "subscription_expired"
    return { level: "read_only", reason, graceEndsAt: null }
  }
  const grace = entries.find((e) => e.level === "full" && e.reason === "grace")
  if (grace) return { level: "full", reason: "grace", graceEndsAt: grace.grace_ends_at }
  return null
}

export default function BranchPage() {
  const { currentBranch, modules, moduleAccess } = useContext(BranchContext)
  const notice = branchAccessNotice(moduleAccess, modules)
  const { u, companyId, branchId } = useParams()
  const access = useAccess()

  const basePath = `/dashboard/company/${companyId}/branches/${branchId}`

  // Two different dashboards: people who may view branch info (or, company-wide, company info) get the
  // statistics view; everybody else gets the basics, what waits for them and their notifications.
  // The database re-checks this before it hands out any figure.
  const can = (scope, verb) => typeof access.hasPermission === "function" && access.hasPermission(scope, verb)
  const canSeeStats = access.isOwner || can("branch_info", "view") || (access.isCompanyLevel && can("company_info", "view"))
  const { stats, loading: statsLoading } = useDashboardStats("branch", branchId, canSeeStats && !access.isLoading)
  const { activities, unread } = useNotificationFeed(companyId)
  const dash = (value) => (statsLoading || value == null ? "—" : Number(value).toLocaleString())

  return (
    <ReusableBranchSidebar>
      <div className="p-2 space-y-3">
        {notice && (
          <ModuleAccessProvider access={notice} moduleName="These modules">
            <ModuleAccessBanner />
          </ModuleAccessProvider>
        )}

        <BranchRecordHeader branch={currentBranch} />

        {access.isLoading ? (
          <div className="py-10 text-center text-xs text-muted-foreground">Loading...</div>
        ) : canSeeStats ? (
          /* ==================== STATISTICS VIEW ==================== */
          <>
            <WaitingForMeCard companyId={companyId} branchId={branchId} />
            <KpiStrip
              items={[
                { icon: Package, label: "Units in stock", value: dash(stats?.units_in_stock) },
                { icon: FileText, label: "Open purchase orders", value: dash(stats?.open_purchase_orders) },
                { icon: ClipboardList, label: "Open RFQs", value: dash(stats?.open_rfqs) },
                { icon: Users2, label: "Staff assigned", value: dash(stats?.staff_assigned) },
              ]}
            />
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <div className="lg:col-span-2">
                <ModulesGrid modules={modules} basePath={basePath} />
              </div>
              <RecentNotifications companyId={companyId} />
            </div>
          </>
        ) : (
          /* ==================== BASIC VIEW ==================== */
          <>
            <KpiStrip
              items={[
                { icon: ListChecks, label: "Waiting for me", value: String(activities.length) },
                { icon: Bell, label: "Unread notifications", value: String(unread) },
              ]}
            />
            <WaitingForMeCard companyId={companyId} branchId={branchId} hideWhenEmpty={false} />
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <div className="lg:col-span-2">
                <ModulesGrid modules={modules} basePath={basePath} />
              </div>
              <RecentNotifications companyId={companyId} />
            </div>
          </>
        )}
      </div>
    </ReusableBranchSidebar>
  )
}
