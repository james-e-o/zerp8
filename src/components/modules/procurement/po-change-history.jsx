'use client'

// Change history for a purchase order: who changed what, and when.
//   usePurchaseOrderChanges(orderId, refreshKey)  loads the history and the names of the people in it
//   LineChangeMarker                               small dot on a line; click it to see that line's history
//   changeText(change)                             one readable sentence for a change
// The history is written by edit_purchase_order and read by get_purchase_order_changes.

import { useEffect, useMemo, useRef, useState } from 'react'
import { History } from 'lucide-react'

import supabase from '@/config/supabaseClient'

const FIELD_LABELS = {
  title: 'Title',
  notes: 'Notes',
  expected_delivery_date: 'Expected delivery',
  supplier: 'Supplier',
}

export function changeText(change, money = (value) => value) {
  const clip = (text) => (text && text.length > 40 ? `${text.slice(0, 40)}…` : text || 'empty')
  switch (change.kind) {
    case 'line_added':
      return `Added (${change.new_value})`
    case 'line_removed':
      return `Removed (${change.old_value})`
    case 'quantity':
      return `Quantity ${change.old_value} → ${change.new_value}`
    case 'price':
      return `Price ${money(change.old_value)} → ${money(change.new_value)}`
    default:
      return `${FIELD_LABELS[change.field] || change.field}: ${clip(change.old_value)} → ${clip(change.new_value)}`
  }
}

export function formatWhen(value) {
  if (!value) return ''
  const date = new Date(value)
  return `${date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} ${date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`
}

// Names for user ids: "Owner" for the company owner, the staff member's name otherwise.
export function usePersonNames(companyId, ids) {
  const [names, setNames] = useState({})
  const key = [...new Set((ids || []).filter(Boolean))].sort().join(',')

  useEffect(() => {
    let cancelled = false
    async function load() {
      const list = key ? key.split(',') : []
      if (list.length === 0) {
        setNames({})
        return
      }
      const result = {}
      try {
        const { data: company } = await supabase.from('companies').select('owner').eq('id', companyId).maybeSingle()
        for (const id of list) {
          if (company?.owner && company.owner === id) {
            result[id] = 'Owner'
            continue
          }
          const { data } = await supabase
            .from('staff')
            .select('first_name, last_name, email')
            .or(`id.eq.${id},user.eq.${id}`)
            .limit(1)
            .maybeSingle()
          result[id] = data ? [data.first_name, data.last_name].filter(Boolean).join(' ') || data.email || 'Staff member' : 'Staff member'
        }
      } catch (error) {
        console.error('Could not resolve names:', error)
      }
      if (!cancelled) setNames(result)
    }
    load()
    return () => { cancelled = true }
  }, [companyId, key])

  return names
}

export function usePurchaseOrderChanges(orderId, companyId, refreshKey = 0) {
  const [changes, setChanges] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (!orderId) return
      setLoading(true)
      const { data, error } = await supabase.rpc('get_purchase_order_changes', { p_order: orderId })
      if (cancelled) return
      if (error) {
        // The history is extra information: never block the page for it.
        console.error('Could not load the change history:', error)
        setChanges([])
      } else {
        setChanges(data || [])
      }
      setLoading(false)
    }
    load()
    return () => { cancelled = true }
  }, [orderId, refreshKey])

  const names = usePersonNames(companyId, changes.map((change) => change.changed_by))
  const byLine = useMemo(() => {
    const map = {}
    for (const change of changes) {
      if (!change.line_id) continue
      map[change.line_id] = [...(map[change.line_id] || []), change]
    }
    return map
  }, [changes])

  return { changes, byLine, names, loading }
}

// A small dot beside a line that was added or changed. Click it to see who did what and when.
export function LineChangeMarker({ entries, names, money }) {
  const [open, setOpen] = useState(false)
  const box = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const close = (event) => {
      if (box.current && !box.current.contains(event.target)) setOpen(false)
    }
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!entries || entries.length === 0) return null
  const added = entries.some((entry) => entry.kind === 'line_added')

  return (
    <span ref={box} className="relative ml-1.5 inline-block align-middle">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={added ? 'Added after the order was created. Show history.' : 'Changed after the order was created. Show history.'}
        aria-expanded={open}
        className={`flex size-4 items-center justify-center rounded-full text-white ${added ? 'bg-emerald-600' : 'bg-core'}`}
      >
        <History className="size-2.5" />
      </button>
      {open && (
        <span className="absolute left-0 top-5 z-30 block w-64 rounded-sm border border-border bg-popover p-2 text-left text-[10px] font-normal normal-case text-popover-foreground shadow-md">
          <span className="mb-1 block font-semibold text-foreground">{added ? 'Added after the order was created' : 'Changed after the order was created'}</span>
          {entries.map((entry) => (
            <span key={entry.id} className="block border-t border-border py-1 first:border-t-0">
              <span className="block text-foreground">{changeText(entry, money)}</span>
              <span className="block text-muted-foreground">
                {names?.[entry.changed_by] || 'Someone'} · {formatWhen(entry.changed_at)}
              </span>
              {entry.reason ? <span className="block italic text-muted-foreground">“{entry.reason}”</span> : null}
            </span>
          ))}
        </span>
      )}
    </span>
  )
}
