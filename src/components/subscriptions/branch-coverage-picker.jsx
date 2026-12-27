'use client'

import { Lock } from 'lucide-react'
import { formatCurrency } from '@/components/modules/procurement/dummy-data'

// Per-module branch coverage: the company's branches by name with a tick each, then the empty
// "Slot" rows that come from the Company Core "Extra branches" stepper (prepaid places for
// branches that do not exist yet). It only edits the choice; the server prices and checks it.
//
// coverage   = { ids: [branch id, ...], slots: number }   slots ticked, always shown from the top
// slotCount  = how many slot rows exist (extra branches bought minus branches already created)
// lockedIds  = branches already covered by the running plan: they can only come off at renewal
// minSlots   = slots already covered by the running plan (same rule)
export default function BranchCoveragePicker({
  bundle,
  branches,
  coverage,
  slotCount,
  lockedIds = [],
  minSlots = 0,
  onChange,
  currency,
  currencySymbol,
}) {
  const ids = coverage?.ids || []
  const slots = Math.min(coverage?.slots || 0, slotCount)
  const count = ids.length + slots
  const unitPrice = Number(bundle.base_price) || 0

  const toggleBranch = (id) => {
    if (lockedIds.includes(id)) return
    const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]
    onChange({ ids: next, slots })
  }

  const toggleSlot = (index) => {
    const ticked = index < slots
    if (ticked && slots <= minSlots) return
    onChange({ ids, slots: ticked ? slots - 1 : slots + 1 })
  }

  return (
    <div className="mt-3 rounded-lg border border-border bg-muted/40 p-3">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <p className="text-xs font-semibold text-foreground">Branches this module covers</p>
        <p className="text-[11px] text-muted-foreground">
          {formatCurrency(unitPrice, currency, currencySymbol)} per branch
          {' · '}
          <span className="font-semibold text-foreground">
            {count} × = {formatCurrency(unitPrice * Math.max(count, 0), currency, currencySymbol)}
          </span>
        </p>
      </div>

      <div className="space-y-1">
        {branches.map((branch) => {
          const locked = lockedIds.includes(branch.id)
          return (
            <label
              key={branch.id}
              className={`flex items-center gap-2 rounded-md px-2 py-1 text-xs ${locked ? 'opacity-80' : 'cursor-pointer hover:bg-muted'}`}
            >
              <input
                type="checkbox"
                className="size-3.5 accent-current"
                checked={ids.includes(branch.id)}
                disabled={locked}
                onChange={() => toggleBranch(branch.id)}
              />
              <span className="font-medium text-foreground">{branch.name}</span>
              {branch.isheadoffice && <span className="text-[10px] text-muted-foreground">Head Office</span>}
              {locked && (
                <span className="ml-auto flex items-center gap-1 text-[10px] text-muted-foreground">
                  <Lock className="size-3" /> removed only at renewal
                </span>
              )}
            </label>
          )
        })}

        {Array.from({ length: slotCount }).map((_, index) => {
          const ticked = index < slots
          const locked = ticked && slots <= minSlots
          return (
            <label
              key={`slot-${index}`}
              className={`flex items-center gap-2 rounded-md px-2 py-1 text-xs ${locked ? 'opacity-80' : 'cursor-pointer hover:bg-muted'}`}
            >
              <input
                type="checkbox"
                className="size-3.5 accent-current"
                checked={ticked}
                disabled={locked}
                onChange={() => toggleSlot(index)}
              />
              <span className="italic text-muted-foreground">Slot {index + 1}</span>
              <span className="text-[10px] text-muted-foreground">a branch you have not created yet</span>
            </label>
          )
        })}
      </div>

      {count === 0 && <p className="mt-2 text-[11px] text-destructive">Choose at least one branch for this module.</p>}
      <p className="mt-2 text-[11px] text-muted-foreground">
        A branch you create later takes the first free slot and gets the modules ticked on it. Branches can be added to a
        running plan; removing one takes effect at renewal.
      </p>
    </div>
  )
}