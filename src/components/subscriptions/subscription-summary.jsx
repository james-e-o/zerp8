'use client'

import { Button } from '@/components/ui/button'
import { Check } from 'lucide-react'
import { formatCurrency } from '@/components/modules/procurement/dummy-data'
import { formatDate, intervalUnit } from './billing-api'

// Turns a limit key like "branches.max_count" into a readable label.
// Pass `limitLabels` ({ [key]: 'Branches' }) to override; otherwise the label comes from the key.
function labelFor(key, limitLabels) {
  if (limitLabels?.[key]) return limitLabels[key]
  const group = String(key).split('.')[0].replaceAll('_', ' ')
  return group.charAt(0).toUpperCase() + group.slice(1)
}

// `preview` is the answer of preview_subscription_checkout: price, discount, credit days, renewal.
// Nothing here works out money; it only shows what the server said.
export default function SubscriptionSummary({
  bundles,
  values,
  limitLabels,
  preview,
  pricing,
  billingInterval,
  mode = 'new', // 'new' | 'change' | 'renew'
  onConfirm,
  loading,
  disabledReason,
  currency = 'USD',
  currencySymbol,
  children,
}) {
  const unit = intervalUnit(billingInterval)
  const ready = preview?.ok === true && !pricing
  const total = Number(preview?.final_amount || 0)
  const list = Number(preview?.list_amount || 0)
  const discount = preview?.discount
  const hasDiscount = ready && discount && Number(preview.discount_amount) > 0
  const isSale = ready && preview.is_sale
  const credit = ready ? Number(preview.credit_days || 0) : 0

  const buttonLabel = loading
    ? 'Processing...'
    : mode === 'change'
      ? 'Review and switch plan'
      : mode === 'renew'
        ? 'Renew subscription'
        : 'Continue to payment'

  return (
    <aside className="sticky top-4 rounded-xl border border-border bg-card p-5">
      <h2 className="mb-4 text-xs font-semibold uppercase text-muted-foreground">Your subscription</h2>

      {bundles.length > 0 ? (
        <div className="space-y-1.5">
          {bundles.map((bundle) => (
            <p key={bundle.id} className="flex items-center gap-1.5 text-sm text-foreground">
              <Check className="size-3.5 text-core shrink-0" />
              {bundle.name}
            </p>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No modules selected yet</p>
      )}

      {Object.keys(values).length > 0 && (
        <div className="my-5 border-y border-border py-4 space-y-1.5">
          {Object.entries(values).map(([key, value]) => (
            <div key={key} className="flex justify-between items-baseline py-1 text-xs text-muted-foreground">
              <span>{labelFor(key, limitLabels)}</span>
              <strong className="text-foreground font-mono">
                {typeof value === 'number' ? value.toLocaleString() : String(value)}
              </strong>
            </div>
          ))}
        </div>
      )}

      {hasDiscount && (
        <div className="mb-3 space-y-1 rounded-lg bg-core_light px-3 py-2 text-xs">
          <div className="flex justify-between text-muted-foreground">
            <span>Price</span>
            <span className="font-mono line-through">{formatCurrency(list, currency, currencySymbol)}</span>
          </div>
          <div className="flex justify-between font-medium text-core">
            <span>
              {discount.name} · {Number(discount.percent_off)}% off
            </span>
            <span className="font-mono">−{formatCurrency(preview.discount_amount, currency, currencySymbol)}</span>
          </div>
        </div>
      )}

      <div className="mb-3 flex items-baseline justify-between">
        <span className="text-sm font-semibold text-foreground">{mode === 'change' ? 'Pay now' : 'Total'}</span>
        <strong className="text-2xl font-mono text-foreground">
          {pricing || (!preview && bundles.length > 0) ? (
            <span className="text-base text-muted-foreground">calculating…</span>
          ) : (
            <>
              {formatCurrency(total, currency, currencySymbol)}
              <span className="text-xs font-normal text-muted-foreground">/{unit}</span>
            </>
          )}
        </strong>
      </div>

      {ready && (
        <div className="mb-4 space-y-1 text-[11px] leading-snug text-muted-foreground">
          {mode === 'change' && (
            <p>
              {credit > 0
                ? `Your unused days carry over: +${credit} extra day${credit === 1 ? '' : 's'}.`
                : 'There are no unused days to carry over.'}
            </p>
          )}
          {preview.new_period_end && <p>Runs until {formatDate(preview.new_period_end)}.</p>}
          {isSale ? (
            <p className="font-medium text-core">
              Sale price. This plan does not auto-renew. Renew before it ends at the regular price
              {preview.renewal_price ? ` (${formatCurrency(preview.renewal_price, currency, currencySymbol)}/${unit})` : ''}.
            </p>
          ) : (
            preview.auto_renew && (
              <p>Renews automatically at {formatCurrency(preview.renewal_price, currency, currencySymbol)}/{unit} until you stop it.</p>
            )
          )}
        </div>
      )}

      {children && <div className="mb-4">{children}</div>}

      <Button
        className="w-full bg-core hover:bg-core/90 text-white"
        disabled={!bundles.length || loading || pricing || !ready || Boolean(disabledReason)}
        onClick={onConfirm}
      >
        {buttonLabel}
      </Button>
      {disabledReason && <p className="mt-2 text-center text-[11px] text-muted-foreground">{disabledReason}</p>}
    </aside>
  )
}