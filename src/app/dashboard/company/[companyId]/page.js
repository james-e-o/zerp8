"use client"

import { useContext, useEffect, useState } from "react"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { CompanyInfoContext } from "./companyInfoProvider"
import { RefreshContext } from "@/app/dashboard/pageLayoutProvider"
import { ReusableCompanySidebar } from "./companyLayoutClient"
import supabase from "@/config/supabaseClient"
import useAccess from "@/hooks/use-access"
import useDashboardStats from "@/hooks/use-dashboard-stats"
import useNotificationFeed from "@/hooks/use-notification-feed"
import WaitingForMeCard from "@/components/notifications/waiting-for-me-card"
import RecentNotifications from "@/components/dashboard/recent-notifications"
import {
  Plus,
  UserPlus,
  FileBarChart2,
  Wallet,
  ArrowUpRight,
  ArrowRight,
  Building2,
  CircleDot,
  X,
} from "lucide-react"
import Link from "next/link"

// ─────────────────────────────────────────────────────────────
// Record header — the one signature element. Reads like a POS
// ticket: company name, then a single monospace meta line.
// ─────────────────────────────────────────────────────────────
function RecordHeader({ info, branchCount, staffCount, planLabel }) {
  const parts = []
  if (planLabel) parts.push(String(planLabel).replace(/_/g, " ").toUpperCase())
  if (branchCount != null) parts.push(`${branchCount} ${branchCount === 1 ? "BRANCH" : "BRANCHES"}`)
  if (staffCount != null) parts.push(`${staffCount} STAFF`)
  const initials = (info?.name || "?").slice(0, 2).toUpperCase()
  return (
    <div className="bg-card border border-border rounded-lg px-4 py-3 mb-3">
      <div className="flex items-center gap-3">
        <div className="size-9 rounded-md bg-core_light flex items-center justify-center shrink-0">
          <span className="text-core font-semibold text-sm">{initials}</span>
        </div>
        <div className="min-w-0">
          <h1 className="text-lg font-semibold text-foreground truncate">
            {info?.name || "Company"}
          </h1>
          {parts.length > 0 && (
            <p className="text-[11px] font-mono text-muted-foreground tracking-wide mt-0.5">
              {parts.map((part, i) => (
                <span key={part}>
                  {i > 0 && <span className="mx-2 text-muted-foreground">·</span>}
                  {part}
                </span>
              ))}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// KPI strip — hairline-divided, not separate shadow cards.
// ─────────────────────────────────────────────────────────────
function KpiStrip({ items }) {
  return (
    <div className="mb-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
      {items.map((item, i) => (
        <div key={i} className="bg-card border border-border rounded-lg px-4 py-3">
          <p className="text-xs text-muted-foreground font-medium">{item.label}</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-mono font-semibold text-foreground">
              {item.value}
            </span>
            {item.delta && (
              <span
                className={`text-xs font-medium flex items-center gap-0.5 ${
                  item.deltaPositive ? "text-emerald-600" : "text-muted-foreground"
                }`}
              >
                {item.deltaPositive && <ArrowUpRight className="size-3" />}
                {item.delta}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// Branch performance — dense table, not chart widgets.
// ─────────────────────────────────────────────────────────────
function BranchTable({ branches, companyId }) {
  const router = useRouter()
  const hasBranches = Boolean(branches?.length)
  const rows = branches?.length
    ? branches
    : [{ id: "placeholder", name: "No branches yet", isheadoffice: false }]

  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">Branches</h3>
        <Link
          href={`/dashboard/company/${companyId}/branches`}
          className="text-xs text-core font-medium flex items-center gap-1 hover:underline"
        >
          View all <ArrowRight className="size-3" />
        </Link>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground border-b border-border">
            <th className="px-4 py-2 font-medium">Name</th>
            <th className="px-4 py-2 font-medium">Role</th>
            <th className="px-4 py-2 font-medium text-right">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((b) => (
            <tr
              key={b.id}
              className={`hover:bg-muted/60 ${hasBranches ? "cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-core" : ""}`}
              onClick={hasBranches ? () => router.push(`/dashboard/company/${companyId}/branches/${b.id}`) : undefined}
              onKeyDown={hasBranches ? (event) => {
                if (event.key === "Enter") {
                  router.push(`/dashboard/company/${companyId}/branches/${b.id}`)
                }
              } : undefined}
              role={hasBranches ? "link" : undefined}
              tabIndex={hasBranches ? 0 : undefined}
              aria-label={hasBranches ? `Open ${b.name} branch` : undefined}
            >
              <td className="px-4 py-2.5 font-medium text-foreground">{b.name}</td>
              <td className="px-4 py-2.5 text-muted-foreground">
                {b.isheadoffice ? "Head office" : "Branch"}
              </td>
              <td className="px-4 py-2.5 text-right">
                <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                  <CircleDot className="size-2.5 fill-emerald-500 text-emerald-500" />
                  Active
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// Quick actions — flat icon tiles, not gradient buttons.
// ─────────────────────────────────────────────────────────────
function QuickActions({ actions }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {actions.map((a, i) => (
        <Link
          key={i}
          href={a.href}
          className="bg-card border border-border rounded-lg p-3 hover:border-core/40 hover:bg-core_light/20 transition-colors group"
        >
          <div className="size-8 rounded-md bg-muted group-hover:bg-card flex items-center justify-center mb-2">
            <a.icon className="size-3.5 text-muted-foreground group-hover:text-core transition-colors" />
          </div>
          <p className="text-xs font-medium text-foreground">{a.label}</p>
        </Link>
      ))}
    </div>
  )
}

export default function CompanyPage() {
  const { info, setInfo, branches } = useContext(CompanyInfoContext)
  const access = useAccess()
  const params = useParams()
  const searchParams = useSearchParams()
  const { companyId } = params
  const { refreshKey, setRefreshKey } = useContext(RefreshContext)
  const [showWelcome, setShowWelcome] = useState(false)

  useEffect(() => {
    setRefreshKey((prev) => prev + 1)
  }, [companyId, setRefreshKey])

  useEffect(() => {
    const newlyInvited = searchParams.get("newly_invited_staff")
    if (newlyInvited === "true") {
      setShowWelcome(true)
      const timer = setTimeout(() => setShowWelcome(false), 5000)
      return () => clearTimeout(timer)
    }
  }, [searchParams])

  useEffect(() => {
    async function fetchCompanyData() {
      try {
        if (!access.isCompanyLevel && !access.isOwner) return
        if (!info?.id) return

        const { data: fullCompanyData, error } = await supabase
          .from("companies")
          .select("*")
          .eq("id", info.id)
          .maybeSingle()

        if (error) {
          console.error("Error fetching company data:", error)
          return
        }

        if (fullCompanyData) {
          setInfo((prev) => ({
            ...prev,
            ...fullCompanyData,
            accessLevel: prev.accessLevel,
            accessLevelScope: prev.accessLevelScope,
            branchId: prev.branchId,
            suspended: prev.suspended,
          }))
        }
      } catch (error) {
        console.error("Error in fetchCompanyData:", error)
      }
    }

    fetchCompanyData()
  }, [info?.id, access.isCompanyLevel, access.isOwner, setInfo])

  const assignedBranch =
    branches?.[0]?.name ?? (info?.branchId ? `Branch #${info.branchId}` : "Unassigned")
  const branchCount = branches?.length ?? 0

  // Two different dashboards: people who may view company info get the statistics view;
  // everybody else gets their own basics, what waits for them and their notifications.
  // The database re-checks this before it hands out any figure.
  const canSeeStats = access.isOwner || (typeof access.hasPermission === "function" && access.hasPermission("company_info", "view"))
  const { stats, loading: statsLoading } = useDashboardStats("company", companyId, canSeeStats && !access.isLoading)
  const { activities, unread } = useNotificationFeed(companyId)
  const dash = (value) => (statsLoading || value == null ? "—" : String(value))

  return (
    <ReusableCompanySidebar>
      <div className="p-2 md:p-4 h-full flex flex-col overflow-y-auto">
        {showWelcome && (
          <div className="mb-3 bg-card border border-core/20 rounded-lg px-4 py-2.5 flex items-center justify-between">
            <p className="text-sm text-foreground">
              You've been added to <span className="font-semibold">{info?.name}</span> — welcome aboard.
            </p>
            <button
              onClick={() => setShowWelcome(false)}
              className="text-muted-foreground hover:text-foreground shrink-0 ml-4"
            >
              <X className="size-4" />
            </button>
          </div>
        )}

        {access.isLoading ? (
          <div className="py-10 text-center text-xs text-muted-foreground">Loading...</div>
        ) : canSeeStats ? (
          /* ==================== STATISTICS VIEW (company info access) ==================== */
          <div className="space-y-3">
            <RecordHeader
              info={info}
              branchCount={branchCount}
              staffCount={stats?.active_staff ?? null}
              planLabel={stats?.subscription_status}
            />
            <WaitingForMeCard companyId={companyId} />
            <KpiStrip
              items={[
                { label: "Branches", value: dash(stats?.branches) },
                { label: "Active staff", value: dash(stats?.active_staff) },
                { label: "Onboarding to review", value: dash(stats?.pending_onboarding) },
                { label: "Open purchase orders", value: dash(stats?.open_purchase_orders) },
              ]}
            />
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <div className="lg:col-span-2">
                <BranchTable branches={branches} companyId={companyId} />
              </div>
              <RecentNotifications companyId={companyId} />
            </div>
            {access.isOwner && (
              <QuickActions
                actions={[
                  { icon: Plus, label: "Add branch", href: `/dashboard/company/${companyId}/branches/new` },
                  { icon: UserPlus, label: "Invite staff", href: `/dashboard/company/${companyId}/staff/new` },
                  { icon: FileBarChart2, label: "View reports", href: `/dashboard/company/${companyId}/reports` },
                  { icon: Wallet, label: "Billing", href: `/dashboard/company/${companyId}/subscriptions` },
                ]}
              />
            )}
          </div>
        ) : (
          /* ==================== BASIC VIEW (no company info access) ==================== */
          <div className="space-y-3">
            <RecordHeader info={info} />
            <KpiStrip
              items={[
                { label: "Your access", value: typeof access.accessLevel === "string" ? access.accessLevel : (access.accessLevel?.name || "—") },
                { label: "Assigned branch", value: assignedBranch },
                { label: "Waiting for me", value: String(activities.length) },
                { label: "Unread notifications", value: String(unread) },
              ]}
            />
            <WaitingForMeCard companyId={companyId} hideWhenEmpty={false} />
            <RecentNotifications companyId={companyId} />
          </div>
        )}
      </div>
    </ReusableCompanySidebar>
  )
}
