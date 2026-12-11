"use client"

import { useCallback, useEffect, useState } from "react"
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
import { callBillingFunction, formatDate, KIND_LABEL, METHOD_LABEL } from "@/components/subscriptions/billing-api"

// One chronological record of every payment, straight from our own ledger.
function paymentStatus(payment) {
  if (payment.status === "refunded") return { label: "Refunded", style: "bg-gray-100 text-gray-700" }
  if (payment.refund_status === "requested" || payment.refund_status === "created") {
    return { label: "Refund processing", style: "bg-amber-100 text-amber-800" }
  }
  if (payment.refund_status === "failed") return { label: "Refund failed", style: "bg-red-100 text-red-800" }
  return { label: "Paid", style: "bg-green-100 text-green-800" }
}

export default function SubscriptionHistoryPage() {
  const { companyId } = useParams()

  const [payments, setPayments] = useState([])
  const [currencyRows, setCurrencyRows] = useState([])
  const [windowHours, setWindowHours] = useState(24)
  const [loading, setLoading] = useState(true)
  const [refundTarget, setRefundTarget] = useState(null)
  const [refunding, setRefunding] = useState(false)

  const load = useCallback(async () => {
    const [{ data: rows, error }, { data: overview }, { data: currencies, error: currencyError }] = await Promise.all([
      supabase
        .from("subscription_payments")
        .select("*")
        .eq("company_id", companyId)
        .order("paid_at", { ascending: false })
        .limit(100),
      supabase.rpc("get_billing_overview", { p_company_id: companyId }),
      supabase.from("currencies").select("code, symbol"),
    ])

    if (error) {
      console.error("Failed to load payments:", error)
      toast.error(error.message || "Could not load your billing history.", { id: "billing-history-error" })
    } else {
      setPayments(rows || [])
    }
    if (currencyError) {
      console.error("Failed to load currency symbols:", currencyError)
      toast.error("Could not load currency symbols.", { id: "billing-history-currency-error" })
    }
    setCurrencyRows(currencies || [])
    if (overview?.refund_window_hours) setWindowHours(Number(overview.refund_window_hours))
    setLoading(false)
  }, [companyId])

  useEffect(() => {
    load()
  }, [load])

  const currencySymbol = (code) => currencyRows.find((currency) => currency.code === code)?.symbol || ""

  // Hours left to ask for a refund, or null when the payment can no longer be refunded.
  const refundHoursLeft = (payment) => {
    const blocked = payment.status !== "succeeded" || ["requested", "created", "paid"].includes(payment.refund_status)
    if (blocked || String(payment.method || "card") === "bank_transfer") return null
    const left = (new Date(payment.paid_at).getTime() + windowHours * 3600 * 1000 - Date.now()) / 3600000
    return left > 0 ? Math.ceil(left) : null
  }

  const confirmRefund = async () => {
    if (!refundTarget) return
    setRefunding(true)
    try {
      await callBillingFunction("billing-actions", {
        action: "refund",
        company_id: companyId,
        payment_id: refundTarget.id,
      })
      toast.success(
        "Refund requested. Your subscription has ended. Card refunds reach your bank 5–7 working days after approval."
      )
      setRefundTarget(null)
      await load()
    } catch (err) {
      console.error("Refund error:", err)
      toast.error(err?.message || "Could not request the refund.")
    } finally {
      setRefunding(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-sm tracking-tight font-bold text-foreground">Billing history</h1>
        <p className="text-[11px] tracking-tighter text-muted-foreground">
          Every payment for this company, newest first. A payment can be refunded within {windowHours} hours.
        </p>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Loading history...</div>
      ) : payments.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-200 p-6 text-center">
          <p className="text-xs text-gray-400">No payments yet</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
          <div className="hidden grid-cols-[1.4fr_1fr_1fr_1fr_auto] gap-4 border-b bg-gray-50 px-4 py-2.5 text-[11px] font-semibold uppercase text-gray-500 md:grid">
            <span>Payment</span>
            <span>Date</span>
            <span>Amount</span>
            <span>Status</span>
            <span className="w-28 text-right" />
          </div>

          {payments.map((payment) => {
            const status = paymentStatus(payment)
            const hoursLeft = refundHoursLeft(payment)
            const discount = Number(payment.discount_amount || 0)
            return (
              <div
                key={payment.id}
                className="grid grid-cols-2 items-center gap-x-4 gap-y-1 border-b px-4 py-3 last:border-0 md:grid-cols-[1.4fr_1fr_1fr_1fr_auto]"
              >
                <div className="col-span-2 md:col-span-1">
                  <p className="text-xs font-medium text-slate-900">
                    {KIND_LABEL[payment.kind] || "Payment"}
                    {payment.is_test && (
                      <span className="ml-2 rounded bg-yellow-100 px-1.5 py-0.5 text-[10px] font-semibold text-yellow-800">
                        Test
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-gray-500">{METHOD_LABEL[payment.method] || "Card"}</p>
                </div>
                <span className="text-xs text-gray-600">{formatDate(payment.paid_at)}</span>
                <div>
                  <p className="text-xs font-medium text-slate-900">
                    {formatCurrency(payment.amount, payment.currency, currencySymbol(payment.currency))}
                  </p>
                  {discount > 0 && (
                    <p className="text-[11px] text-gray-400">
                      {formatCurrency(discount, payment.currency, currencySymbol(payment.currency))} off
                    </p>
                  )}
                </div>
                <span className={`w-fit rounded-full px-2 py-0.5 text-[11px] font-semibold ${status.style}`}>
                  {status.label}
                </span>
                <div className="col-span-2 flex justify-end md:col-span-1 md:w-28">
                  {hoursLeft !== null && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 text-[11px]"
                      onClick={() => setRefundTarget(payment)}
                    >
                      Refund · {hoursLeft}h left
                    </Button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Dialog open={Boolean(refundTarget)} onOpenChange={(open) => !open && !refunding && setRefundTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Refund this payment?</DialogTitle>
            <DialogDescription>This cannot be undone.</DialogDescription>
          </DialogHeader>
          {refundTarget && (
            <ul className="space-y-2 text-sm text-slate-700">
              <li>
                You get back{" "}
                <strong>
                  {formatCurrency(refundTarget.amount, refundTarget.currency, currencySymbol(refundTarget.currency))}
                </strong>{" "}
                to the original payment method.
              </li>
              <li>The subscription this payment paid for <strong>ends immediately</strong>, and the company becomes read-only.</li>
              <li>Card refunds reach your bank 5–7 working days after approval.</li>
              <li>Only one refund can be made per company every 90 days.</li>
            </ul>
          )}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setRefundTarget(null)} disabled={refunding}>
              Keep my plan
            </Button>
            <Button variant="destructive" onClick={confirmRefund} disabled={refunding}>
              {refunding ? "Requesting..." : "Refund and end plan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
