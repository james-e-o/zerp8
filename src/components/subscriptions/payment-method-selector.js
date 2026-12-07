'use client'

import { CreditCard, Bitcoin, Smartphone, Landmark } from 'lucide-react'

// How a customer can pay. Only enabled options can be chosen. A new provider or method later is one
// more entry here (and one adapter on the server); nothing else on the page changes.
export const PAYMENT_OPTIONS = [
  { id: 'bachs:card', provider: 'bachs', method: 'card', label: 'Card', hint: 'Visa, Mastercard, American Express', icon: CreditCard, enabled: true },
  { id: 'coingate:crypto', provider: 'coingate', method: 'crypto', label: 'Crypto', hint: 'Bitcoin, USDT and more', icon: Bitcoin, enabled: false },
  { id: 'bachs:mobile_money', provider: 'bachs', method: 'mobile_money', label: 'Mobile money', hint: 'Local mobile wallets', icon: Smartphone, enabled: false },
  { id: 'bachs:bank_transfer', provider: 'bachs', method: 'bank_transfer', label: 'Bank transfer', hint: 'Pay from your bank', icon: Landmark, enabled: false },
]

export const DEFAULT_PAYMENT = { provider: 'bachs', method: 'card' }

export default function PaymentMethodSelector({ value, onChange }) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold uppercase text-muted-foreground">Pay with</p>
      {PAYMENT_OPTIONS.map((option) => {
        const Icon = option.icon
        const selected = value?.provider === option.provider && value?.method === option.method
        return (
          <button
            key={option.id}
            type="button"
            disabled={!option.enabled}
            onClick={() => option.enabled && onChange({ provider: option.provider, method: option.method })}
            className={`flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors ${
              selected ? 'border-core bg-core/5' : 'border-border bg-card'
            } ${option.enabled ? 'hover:border-core/50' : 'cursor-not-allowed opacity-60'}`}
          >
            <Icon className={`size-4 shrink-0 ${selected ? 'text-core' : 'text-muted-foreground'}`} />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-foreground">{option.label}</span>
              <span className="block truncate text-[11px] text-muted-foreground">{option.hint}</span>
            </span>
            {!option.enabled && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">Soon</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
