"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { toast } from "sonner"
import supabase from "@/config/supabaseClient"
import { formatCurrency } from "@/components/modules/procurement/dummy-data"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import BillingPortalButton from "@/components/subscriptions/billing-portal-button"
import { callBillingFunction, formatDate } from "@/components/subscriptions/billing-api"

function Section({ title, children }) {
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4">
      <h2 className="mb-3 text-xs font-semibold uppercase text-gray-500">{title}</h2>
      {children}
    </section>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-4 py-1 text-xs">
      <span className="text-gray-500">{label}</span>
      <span className="text-right font-medium text-slate-900">{value || "—"}</span>
    </div>
  )
}

export default function BillingPage() {
  const { u, companyId } = useParams()
  const baseUrl = `/users/${u}/company/${companyId}/subscriptions`

  const [sub, setSub] = useState(null)
  const [overview, setOverview] = useState(null)
  const [currencyRows, setCurrencyRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [stopOpen, setStopOpen] = useState(false)
  const [stopping, setStopping] = useState(false)

  const load = useCallback(async () => {
    const [{ data: live, error }, { data: info }, { data: currencies, error: currencyError }] = await Promise.all([
      supabase
        .from("subscriptions")
        .select("*")
        .eq("company_id", companyId)
        .in("status", ["active", "past_due", "trialing"])
        .maybeSingle(),
      supabase.rpc("get_billing_overview", { p_company_id: companyId }),
      supabase.from("currencies").select("code, symbol"),
    ])
    if (error) {
      console.error("Failed to load billing:", error)
      toast.error(error.message || "Could not load your billing details.", { id: "billing-load-error" })
    }
    if (currencyError) {
      console.error("Failed to load currency symbols:", currencyError)
      toast.error("Could not load currency symbols.", { id: "billing-currency-error" })
    }
    setSub(live ?? null)
    setOverview(info ?? null)
    setCurrencyRows(currencies || [])
    setLoading(false)
  }, [companyId])

  useEffect(() => {
    load()
  }, [load])

  const stopAutoRenew = async () => {
    setStopping(true)
    try {
      const data = await callBillingFunction("billing-actions", { action: "stop_auto_renew", company_id: companyId })
      toast.success(`Auto-renew stopped. Your plan stays active until ${formatDate(data?.ends_at)}.`)
      setStopOpen(false)
      await load()
    } catch (err) {
      console.error("Stop auto-renew error:", err)
      toast.error(err?.message || "Could not stop auto-renew.")
    } finally {
      setStopping(false)
    }
  }

  if (loading) {
    return <div className="py-12 text-center text-sm text-muted-foreground">Loading billing...</div>
  }

  const isPaid = sub && sub.status !== "trialing" && Number(sub.amount) > 0
  const unit = sub?.billing_interval === "annual" ? "year" : "month"
  const endsOn = sub?.current_period_end ?? sub?.end_date
  const contact = overview?.contact || {}
  const hasCard = Boolean(overview?.has_card_customer)
  const currencySymbol = (code) => currencyRows.find((currency) => currency.code === code)?.symbol || ""

  let renewLine = "No paid subscription is running."
  if (sub?.status === "trialing") renewLine = `Free trial. It ends ${formatDate(sub.trial_end)}.`
  else if (isPaid && sub.auto_renew) {
    renewLine = `Auto-renew is on. Next charge ${formatCurrency(sub.amount, sub.currency, currencySymbol(sub.currency))} on ${formatDate(sub.next_billing_date ?? endsOn)}.`
  } else if (isPaid && sub.is_sale) {
    renewLine = `Sale price. This plan does not auto-renew and ends ${formatDate(endsOn)}.`
  } else if (isPaid) {
    renewLine = `Auto-renew is off. Your plan ends ${formatDate(endsOn)}.`
  }

  const address = [contact.address, contact.city, contact.country].filter(Boolean).join(", ")

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-sm tracking-tight font-bold text-foreground">Billing</h1>
        <p className="text-[11px] tracking-tighter text-muted-foreground">
          How this company pays, and where billing documents are sent.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Section title="Payment method">
          {hasCard ? (
            <>
              <p className="mb-3 text-xs text-gray-600">
                Your card is stored securely by our payment provider, not by us. Update it or see your invoices there.
              </p>
              <BillingPortalButton companyId={companyId} label="Manage payment method" className="w-full" />
            </>
          ) : (
            <p className="text-xs text-gray-600">
              No card is on file yet. It appears here after your first payment.
            </p>
          )}
        </Section>

        <Section title="Renewal">
          <p className="mb-3 text-xs text-gray-600">{renewLine}</p>
          {isPaid && sub.auto_renew && (
            <Button variant="outline" size="sm" className="w-full" onClick={() => setStopOpen(true)}>
              Stop auto-renew
            </Button>
          )}
          {isPaid && !sub.auto_renew && sub.status === "active" && (
            <Link href={`${baseUrl}/plans?renew=${sub.id}`}>
              <Button size="sm" className="w-full bg-core text-white hover:bg-core/90">
                Renew now
              </Button>
            </Link>
          )}
          {!isPaid && (
            <Link href={`${baseUrl}/plans`}>
              <Button size="sm" className="w-full bg-core text-white hover:bg-core/90">
                View plans
              </Button>
            </Link>
          )}
        </Section>

        <Section title="Your price">
          {isPaid ? (
            <div className="space-y-0.5">
              <Row label="Current price" value={`${formatCurrency(sub.amount, sub.currency, currencySymbol(sub.currency))} per ${unit}`} />
              {Number(sub.discount_amount) > 0 && (
                <Row label="Discount applied" value={`${formatCurrency(sub.discount_amount, sub.currency, currencySymbol(sub.currency))} off`} />
              )}
            </div>
          ) : (
            <p className="text-xs text-gray-600">Your price appears here once you have a paid plan.</p>
          )}
          {overview?.pioneer_percent ? (
            <p className="mt-3 rounded-md bg-core_light px-3 py-2 text-xs font-medium text-core">
              Pioneer: {Number(overview.pioneer_percent)}% off for as long as this company exists.
            </p>
          ) : null}
          {overview?.campaign && (
            <p className="mt-3 rounded-md bg-core_light px-3 py-2 text-xs text-slate-800">
              <span className="font-semibold">{overview.campaign.name}</span>: {Number(overview.campaign.percent_off)}% off any
              payment until {formatDate(overview.campaign.ends_at)}. Plans bought on sale don’t auto-renew.
            </p>
          )}
        </Section>

        <Section title="Billing contact">
          <div className="space-y-0.5">
            <Row label="Company" value={contact.company_name} />
            <Row label="Receipts sent to" value={contact.email} />
            <Row label="Phone" value={contact.phone} />
            <Row label="Address" value={address} />
          </div>
          <p className="mt-3 text-[11px] text-gray-400">These come from your company details. Update them in company settings.</p>
        </Section>
      </div>

      <Dialog open={stopOpen} onOpenChange={(open) => !open && !stopping && setStopOpen(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Stop auto-renew?</DialogTitle>
            <DialogDescription>Your plan keeps working until it ends.</DialogDescription>
          </DialogHeader>
          <ul className="space-y-2 text-sm text-slate-700">
            <li>
              You keep full access until <strong>{formatDate(endsOn)}</strong>.
            </li>
            <li>You won’t be charged again automatically.</li>
            <li>You can renew from this page at any time before or after it ends.</li>
          </ul>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setStopOpen(false)} disabled={stopping}>
              Keep auto-renew
            </Button>
            <Button variant="destructive" onClick={stopAutoRenew} disabled={stopping}>
              {stopping ? "Stopping..." : "Stop auto-renew"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
