'use client'

import { useEffect, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { formatCurrency } from '@/components/modules/procurement/dummy-data'

// Branches, staff and extra warehouses are bought one unit at a time. Everything else keeps its tier ladder.
export const QUANTITY_COPY = {
  'branches.max_count': {
    label: 'Extra branches',
    hint: 'Head Office is already included.',
    chips: [1, 2, 3, 5, 10, 15, 20],
  },
  'staff.max_count': {
    label: 'Staff',
    hint: 'No staff are included. Each one you add is a paid seat.',
    chips: [3, 5, 8, 10, 15, 20, 30, 50, 100],
  },
  'warehouses.max_count': {
    label: 'Extra warehouses',
    hint: 'Every branch already has its default warehouse.',
    chips: [1, 2, 3, 5, 10],
  },
}

// The quantity each stepper starts on when Company Core is ticked.
export const QUANTITY_DEFAULTS = {
  'branches.max_count': 1,
  'staff.max_count': 1,
  'warehouses.max_count': 0,
}

function QuantityControl({ copy, unitPrice, value, max, onChange, currency, currencySymbol }) {
  const [draft, setDraft] = useState(String(value))

  // Keep the box in step when the value changes from the buttons or chips.
  useEffect(() => {
    setDraft(String(value))
  }, [value])

  const apply = (next) => {
    let n = Math.floor(Number(next))
    if (!Number.isFinite(n) || n < 0) n = 0
    if (max && n > max) {
      toast.error(`The most you can add is ${max.toLocaleString()}.`, { id: 'capacity-max' })
      n = max
    }
    onChange(n)
    setDraft(String(n))
  }

  const lineTotal = value * unitPrice

  return (
    <div>
      <div className="mb-2 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground">{copy.label}</p>
          <p className="text-[11px] text-muted-foreground">{copy.hint}</p>
        </div>
        <span className="shrink-0 rounded bg-core_light px-1.5 py-0.5 text-xs font-medium text-core">
          {value > 0
            ? `${formatCurrency(lineTotal, currency, currencySymbol)}/mo`
            : `${formatCurrency(unitPrice, currency, currencySymbol)} each`}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Remove one from ${copy.label}`}
          disabled={value <= 0}
          onClick={() => apply(value - 1)}
          className="flex size-8 items-center justify-center rounded border border-border bg-card text-foreground transition-colors hover:border-core/50 disabled:opacity-40"
        >
          <Minus className="size-3.5" />
        </button>

        <input
          type="text"
          inputMode="numeric"
          aria-label={copy.label}
          value={draft}
          onChange={(event) => {
            const digits = event.target.value.replace(/[^0-9]/g, '')
            setDraft(digits)
            if (digits !== '') apply(digits)
          }}
          onBlur={() => apply(draft === '' ? 0 : draft)}
          className="h-8 w-20 rounded border border-border bg-card text-center font-mono text-sm font-bold text-core focus:border-core focus:outline-none"
        />

        <button
          type="button"
          aria-label={`Add one to ${copy.label}`}
          onClick={() => apply(value + 1)}
          className="flex size-8 items-center justify-center rounded border border-border bg-card text-foreground transition-colors hover:border-core/50"
        >
          <Plus className="size-3.5" />
        </button>

        <span className="text-[11px] text-muted-foreground">
          {formatCurrency(unitPrice, currency, currencySymbol)} each
        </span>
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {copy.chips
          .filter((chip) => !max || chip <= max)
          .map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => apply(chip)}
              className={`rounded border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                value === chip
                  ? 'border-core bg-core text-white'
                  : 'border-border bg-card text-foreground hover:border-core/50'
              }`}
            >
              {chip.toLocaleString()}
            </button>
          ))}
      </div>
    </div>
  )
}

// limits:  { [key]: { name, unit, value, unitPrice, maxUnits } }   (unitPrice set = bought by quantity)
// values:  { [key]: number }   extra units for quantity keys, the picked tier value for tiered keys
// tiers:   { [key]: [{ tierIndex, value, priceDelta }] }
export default function CapacityControls({ limits, values, tiers, onChange, currency = 'USD', currencySymbol }) {
  return (
    <div className="space-y-5">
      {Object.entries(limits).map(([key, limit]) => {
        // ---- bought one unit at a time
        if (limit.unitPrice !== null && limit.unitPrice !== undefined) {
          const copy = QUANTITY_COPY[key] || {
            label: limit.name,
            hint: '',
            chips: [1, 2, 3, 5, 10],
          }
          return (
            <QuantityControl
              key={key}
              copy={copy}
              unitPrice={Number(limit.unitPrice)}
              value={Number(values[key] ?? 0)}
              max={limit.maxUnits ? Number(limit.maxUnits) : null}
              onChange={(next) => onChange(key, next)}
              currency={currency}
              currencySymbol={currencySymbol}
            />
          )
        }

        // ---- tiered
        const ladder = tiers[key] || []
        if (!ladder.length) return null
        const value = values[key] ?? limit.value
        const currentTier = ladder.find((t) => t.value === value)
        const tierPrice = currentTier?.priceDelta || 0

        return (
          <div key={key}>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-sm font-semibold text-foreground">{limit.name}</label>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-bold text-core">
                  {Number(value).toLocaleString()}{' '}
                  <span className="font-sans text-xs font-normal text-muted-foreground">{limit.unit}</span>
                </span>
                {tierPrice > 0 && (
                  <span className="rounded bg-core_light px-1.5 py-0.5 text-xs font-medium text-core">
                    +{formatCurrency(tierPrice, currency, currencySymbol)}/mo
                  </span>
                )}
              </div>
            </div>
            <input
              type="range"
              min="0"
              max={ladder.length - 1}
              step="1"
              value={Math.max(0, ladder.findIndex((t) => t.value === value))}
              onChange={(event) => onChange(key, ladder[Number(event.target.value)].value)}
              className="h-2 w-full accent-core"
            />
            <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
              {ladder.map((t) => (
                <span key={t.tierIndex}>{t.value.toLocaleString()}</span>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}