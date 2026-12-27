import Link from "next/link"
import { createSupabaseServerClient } from "@/config/supabaseServer"
import { Button } from "@/components/ui/button"
import StartFreeTrialDialog from "@/components/subscriptions/start-free-trial-dialog"
import ActivationWatcher from "@/components/subscriptions/activation-watcher"
import BillingPortalButton from "@/components/subscriptions/billing-portal-button"
import { formatCurrency } from "@/components/modules/procurement/dummy-data"
import { ArrowUpRight, Package, ShoppingCart, Users, Building2, UserRound, Warehouse } from "lucide-react"

const STATUS_DOT = {
  active: "bg-green-500",
  trialing: "bg-core",
  past_due: "bg-yellow-500",
  expired: "bg-gray-400",
  canceled: "bg-gray-400",
}

const STATUS_LABEL = {
  active: "Active",
  trialing: "On trial",
  past_due: "Past due",
  expired: "Expired",
  canceled: "Canceled",
}

const ENDED_REASON = {
  replaced: "Replaced by a new plan",
  refunded: "Refunded",
  period_ended: "Ran out",
  upgraded_from_trial: "Trial ended",
}

// Icons keyed by resource_group / limit key prefix — falls back to Package.
const USAGE_ICONS = {
  products: Package,
  sales_orders: ShoppingCart,
  purchase_orders: ShoppingCart,
  crm_contacts: Users,
  branches: Building2,
  staff: UserRound,
  warehouses: Warehouse,
}

function getUsageIcon(key) {
  const prefix = key.split(".")[0].split("_")[0]
  return USAGE_ICONS[key.split(".")[0]] || USAGE_ICONS[prefix] || Package
}

const formatDate = (date) =>
  date
    ? new Date(date).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
    : "—"

function UsageStatCard({ label, current, max, unit, limitKey }) {
  const Icon = getUsageIcon(limitKey)
  const pct = max > 0 ? Math.min(100, Math.round((current / max) * 100)) : 0
  const isHigh = pct >= 80

  return (
    <div className="rounded-lg border border-gray-100 bg-white p-3 font-sans">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex size-8 items-center justify-center rounded-md bg-core/10">
          <Icon className="size-4 text-core" />
        </div>
        <span className={`text-xs font-semibold ${isHigh ? "text-yellow-600" : "text-gray-400"}`}>
          {pct}%
        </span>
      </div>
      <p className="text-xl font-semibold leading-none text-slate-900">
        {current.toLocaleString()}
        <span className="text-xs font-medium text-gray-400"> / {max.toLocaleString()}</span>
      </p>
      <p className="mt-1 text-[11px] text-gray-500">{label}</p>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
        <div
          className={`h-full rounded-full ${isHigh ? "bg-yellow-500" : "bg-core"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

function HistoryTable({ previousSubscriptions, baseUrl, allowRenew, getCurrencySymbol }) {
  return (
    <div>
      <h2 className="mb-2 text-xs font-semibold uppercase text-gray-500">Subscription history</h2>
      {previousSubscriptions && previousSubscriptions.length > 0 ? (
        <div className="overflow-hidden rounded-lg border border-gray-100">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-gray-50 text-left text-xs text-gray-500 uppercase">
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold">Amount</th>
                <th className="px-4 py-2.5 font-semibold">Ended</th>
                <th className="px-4 py-2.5 text-right font-semibold" />
              </tr>
            </thead>
            <tbody>
              {previousSubscriptions.map((prev) => {
                // Renewing an old plan only makes sense when no paid plan is running (otherwise use Change plan).
                const renewable = allowRenew && Number(prev.amount) > 0 && Array.isArray(prev.selection?.bundle_ids)
                return (
                  <tr key={prev.id} className="border-t border-gray-100">
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                        <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[prev.status]}`} />
                        {STATUS_LABEL[prev.status]}
                      </span>
                      {ENDED_REASON[prev.ends_reason] && (
                        <span className="ml-2 text-gray-400">{ENDED_REASON[prev.ends_reason]}</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">
                      {formatCurrency(prev.amount, prev.currency, getCurrencySymbol(prev.currency))}
                    </td>
                    <td className="px-4 py-2.5 text-gray-500">{formatDate(prev.canceled_at ?? prev.end_date)}</td>
                    <td className="px-4 py-2.5 text-right">
                      {renewable && (
                        <Link
                          href={`${baseUrl}/plans?renew=${prev.id}`}
                          className="font-semibold text-core hover:underline"
                        >
                          Renew
                        </Link>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-gray-200 p-4 text-center">
          <p className="text-xs text-gray-400">No previous subscriptions</p>
        </div>
      )}
    </div>
  )
}

// Shows how a plan's dates were reached when earlier plan changes carried time over.
// The headline price stays the plan's own price; this explains the extra days and what was paid.
function CarriedTimePanel({ trail, currency, getCurrencySymbol }) {
  const symbol = getCurrencySymbol(currency)
  const money = (value) => formatCurrency(Number(value || 0), currency, symbol)
  const steps = Array.isArray(trail?.steps) ? trail.steps : []

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <h2 className="text-xs font-semibold uppercase text-gray-500">Time carried over from plan changes</h2>
      <p className="mt-2 text-sm text-slate-900">
        This period runs <strong>{Number(trail.period_days)} days</strong> because{" "}
        <strong>{Number(trail.credit_days)} days</strong> (worth {money(trail.carried_value)}) were carried over from
        your earlier plans. Your plan itself costs {money(trail.plan_amount)} per period, and renews at that price.
      </p>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-xs md:grid-cols-4">
        <div>
          <dt className="text-gray-500">Paid across these changes</dt>
          <dd className="mt-0.5 text-sm font-semibold text-slate-900">{money(trail.total_paid)}</dd>
        </div>
        <div>
          <dt className="text-gray-500">Value of this period</dt>
          <dd className="mt-0.5 text-sm font-semibold text-slate-900">{money(trail.period_value)}</dd>
        </div>
        <div>
          <dt className="text-gray-500">Period starts</dt>
          <dd className="mt-0.5 text-sm font-semibold text-slate-900">{formatDate(trail.period_start)}</dd>
        </div>
        <div>
          <dt className="text-gray-500">Period ends</dt>
          <dd className="mt-0.5 text-sm font-semibold text-slate-900">{formatDate(trail.period_end)}</dd>
        </div>
      </dl>
      {steps.length > 1 && (
        <details className="mt-3">
          <summary className="cursor-pointer text-xs font-semibold text-core">See each change</summary>
          <table className="mt-2 w-full text-left text-xs">
            <thead>
              <tr className="text-gray-500">
                <th className="py-1 pr-3 font-medium">Started</th>
                <th className="py-1 pr-3 font-medium">Paid</th>
                <th className="py-1 pr-3 font-medium">Days carried in</th>
                <th className="py-1 pr-3 font-medium">Carried value</th>
                <th className="py-1 font-medium">Runs to</th>
              </tr>
            </thead>
            <tbody>
              {steps.map((step) => (
                <tr key={step.id} className="border-t border-border">
                  <td className="py-1.5 pr-3">{formatDate(step.started_at)}</td>
                  <td className="py-1.5 pr-3">{money(step.amount)}</td>
                  <td className="py-1.5 pr-3">{Number(step.credit_days) > 0 ? `+${step.credit_days}` : "-"}</td>
                  <td className="py-1.5 pr-3">{Number(step.carried_value) > 0 ? money(step.carried_value) : "-"}</td>
                  <td className="py-1.5">
                    {formatDate(step.ends_at)}
                    {step.is_current ? " (current)" : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </div>
  )
}

export default async function SubscriptionOverviewPage({ params, searchParams }) {
  const { u, companyId } = await params
  const query = (await searchParams) || {}
  const rawCheckoutId = query.checkout_id
  const checkoutId = Array.isArray(rawCheckoutId) ? rawCheckoutId[0] : rawCheckoutId
  const supabase = await createSupabaseServerClient()

  const baseUrl = `/users/${u}/company/${companyId}/subscriptions`

  const { data: currentSubscription } = await supabase
    .from("subscriptions")
    .select("*")
    .eq("company_id", companyId)
    .in("status", ["active", "trialing", "past_due"])
    .maybeSingle()

  const { data: previousSubscriptions } = await supabase
    .from("subscriptions")
    .select("*")
    .eq("company_id", companyId)
    .in("status", ["expired", "canceled"])
    .order("end_date", { ascending: false })
    .limit(5)

  const currencyCodes = [...new Set(
    [currentSubscription?.currency, ...(previousSubscriptions || []).map((subscription) => subscription.currency)]
      .filter(Boolean)
  )]
  const { data: currencyRows, error: currencyError } = currencyCodes.length
    ? await supabase.from("currencies").select("code, symbol").in("code", currencyCodes)
    : { data: [], error: null }
  if (currencyError) console.error("Failed to load subscription currency symbols:", currencyError)
  const getCurrencySymbol = (code) => currencyRows?.find((row) => row.code === code)?.symbol || ""

  // Pioneer status and any running sale, for the badges.
  const { data: overview } = await supabase.rpc("get_billing_overview", { p_company_id: companyId })
  const { data: trail } = await supabase.rpc("get_subscription_value_trail", { p_company_id: companyId })

  // Coming back from the payment page: the plan is activated by the payment provider's message to our
  // server, so this banner waits for that and then refreshes the page.
  const watcher = checkoutId ? (
    <ActivationWatcher companyId={companyId} checkoutId={checkoutId} baseUrl={baseUrl} />
  ) : null

  let modules = []
  let usageRows = []

  if (currentSubscription) {
    const { data: modRows } = await supabase
      .from("subscription_modules")
      .select("modules(name)")
      .eq("subscription_id", currentSubscription.id)
    modules = (modRows || []).map((r) => r.modules?.name).filter(Boolean)

    const { data: limitRows } = await supabase
      .from("subscription_limits")
      .select("value_numeric, limit_keys(key, name, unit, value_type, is_active)")
      .eq("subscription_id", currentSubscription.id)

    const { data: usage } = await supabase
      .from("usage_counters")
      .select("current_usage_numeric, limit_key_id")
      .eq("company_id", companyId)

    const usageByLimitKeyId = Object.fromEntries(
      (usage || []).map((row) => [row.limit_key_id, row.current_usage_numeric])
    )

    usageRows = (limitRows || [])
      .filter((row) => row.limit_keys?.value_type === "numeric" && row.limit_keys?.is_active !== false)
      .map((row) => ({
        key: row.limit_keys.key,
        label: row.limit_keys.name,
        max: row.value_numeric,
        current: usageByLimitKeyId[row.limit_key_id] ?? 0,
      }))
      .slice(0, 8)
  }

  if (!currentSubscription) {
    return (
      <div className="space-y-4 font-sans">
        {watcher}
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-gray-200 px-4 py-12 text-center">
          <div className="mb-3 flex size-10 items-center justify-center rounded-md bg-core/10">
            <Package className="size-5 text-core" />
          </div>
          <h2 className="text-sm font-semibold text-slate-900">No active subscription</h2>
          <p className="mt-1 max-w-sm text-xs text-gray-500">
            Your company data is safe. Choose a plan or start a free trial to unlock full access again.
          </p>
          <div className="mt-4 flex gap-2">
            <Link href={`${baseUrl}/plans`}>
              <Button size="sm" className="bg-core text-white hover:bg-core/90">View plans</Button>
            </Link>
            <StartFreeTrialDialog label="Start free trial" />
          </div>
        </div>
        <HistoryTable previousSubscriptions={previousSubscriptions} baseUrl={baseUrl} allowRenew getCurrencySymbol={getCurrencySymbol} />
      </div>
    )
  }

  const sub = currentSubscription
  const unit = sub.billing_interval === "annual" ? "year" : "month"
  const isPaid = sub.status !== "trialing" && Number(sub.amount) > 0
  const autoRenews = Boolean(sub.auto_renew) && isPaid
  const endsOn = sub.current_period_end ?? sub.end_date
  const canRenewNow = isPaid && sub.status === "active" && !sub.auto_renew
  const hasCardCustomer = Boolean(overview?.has_card_customer)

  let dateLine
  if (sub.status === "trialing") {
    dateLine = `Trial ends ${formatDate(sub.trial_end)}`
  } else if (autoRenews) {
    dateLine = `Renews ${formatDate(sub.next_billing_date ?? endsOn)} at ${formatCurrency(sub.amount, sub.currency, getCurrencySymbol(sub.currency))}`
  } else {
    dateLine = `Ends ${formatDate(endsOn)} · does not auto-renew`
  }

  return (
    <div className="space-y-4 font-sans">
      {watcher}

      {sub.status === "past_due" && (
        <div className="flex flex-col gap-2 rounded-lg border border-yellow-200 bg-yellow-50 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-900">Your last payment did not go through</p>
            <p className="text-xs text-gray-600">
              We will try again automatically. Update your card to keep your plan running.
            </p>
          </div>
          {hasCardCustomer && <BillingPortalButton companyId={companyId} label="Update card" />}
        </div>
      )}

      {/* Hero summary bar */}
      <div className="flex flex-col gap-3 rounded-lg bg-core_light p-4 text-slate-900 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${STATUS_DOT[sub.status]}`} />
            <span className="text-[11px] font-semibold uppercase tracking-wide text-core">
              {STATUS_LABEL[sub.status]}
            </span>
            {sub.is_sale && (
              <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-semibold text-core">Sale price</span>
            )}
            {overview?.pioneer_percent ? (
              <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-semibold text-core">
                Pioneer · {Number(overview.pioneer_percent)}% off for life
              </span>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {modules.map((name) => (
              <span key={name} className="rounded-full bg-white/60 px-2 py-0.5 text-[11px] font-medium tracking-tight">
                {name}
              </span>
            ))}
          </div>
          <p className="ml-1 mt-2 text-[11px] text-gray-500">{dateLine}</p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-2xl font-semibold leading-none">
              {formatCurrency(sub.amount, sub.currency, getCurrencySymbol(sub.currency))}
            </p>
            <p className="text-xs text-gray-500 mt-1">per {unit}</p>
          </div>
          <Link href={`/users/${u}/company/${companyId}/modules-manager`}>
            <Button size="sm" className="bg-core text-white hover:bg-core/90">Manage</Button>
          </Link>
        </div>
      </div>

      {/* Carried-over time: only while the current period still includes days from earlier changes */}
      {isPaid &&
        trail &&
        Number(sub.credit_days) > 0 &&
        new Date(sub.current_period_start) - new Date(sub.start_date) <= 86400000 && (
          <CarriedTimePanel trail={trail} currency={sub.currency} getCurrencySymbol={getCurrencySymbol} />
        )}

      {/* Usage stat grid */}
      {usageRows.length > 0 && (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase text-gray-500">Usage</h2>
            <Link
              href={`${baseUrl}/usage`}
              className="flex items-center gap-1 text-xs font-semibold text-core hover:underline"
            >
              View all <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {usageRows.map((row) => (
              <UsageStatCard
                key={row.key}
                limitKey={row.key}
                label={row.label}
                current={row.current}
                max={row.max}
              />
            ))}
          </div>
        </div>
      )}

      {/* Quick links row */}
      <div className="flex flex-wrap gap-2">
        {canRenewNow && (
          <Link href={`${baseUrl}/plans?renew=${sub.id}`}>
            <Button className="rounded-full bg-core text-white hover:bg-core/90">Renew now</Button>
          </Link>
        )}
        <Link href={`${baseUrl}/billing`}>
          <Button variant="outline" className="rounded-full border-gray-200">Billing details</Button>
        </Link>
        <Link href={`${baseUrl}/plans`}>
          <Button variant="outline" className="rounded-full border-gray-200">Change plan</Button>
        </Link>
      </div>

      <HistoryTable previousSubscriptions={previousSubscriptions} baseUrl={baseUrl} allowRenew={!isPaid} getCurrencySymbol={getCurrencySymbol} />
    </div>
  )
}