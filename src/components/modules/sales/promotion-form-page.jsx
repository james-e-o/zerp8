'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { PromotionStatusPill, today } from '@/components/modules/sales/promotion-shared'

// New promotion (no promotionId) and promotion details / edit (with promotionId) in one form.
// A promotion is applied to a whole pro forma or invoice. Once a document has used it, its code, type
// and discount are fixed (the database refuses changes): end it and create a new one instead.
export default function PromotionFormPage({ promotionId = null }) {
  const router = useRouter()
  const { u, companyId, branchId } = useParams()
  const base = `/dashboard/company/${companyId}/branches/${branchId}/modules/sales/promotions`
  const editing = Boolean(promotionId)

  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [kind, setKind] = useState('percentage')
  const [value, setValue] = useState('')
  const [startsOn, setStartsOn] = useState(today())
  const [endsOn, setEndsOn] = useState('')
  const [minAmount, setMinAmount] = useState('')
  const [active, setActive] = useState(true)
  const [notes, setNotes] = useState('')
  const [loaded, setLoaded] = useState(null)

  const [loading, setLoading] = useState(editing)
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const fail = (message, error) => {
    if (error) console.error(message, error)
    setErrorMessage(message)
    toast.error(message)
  }

  useEffect(() => {
    if (!editing) return
    let cancelled = false
    async function load() {
      const { data, error } = await supabase.from('sales_promotions').select('*').eq('id', promotionId).eq('branch', branchId).maybeSingle()
      if (cancelled) return
      if (error || !data) {
        fail('Could not load this promotion.', error)
        setLoading(false)
        return
      }
      setLoaded(data)
      setName(data.name || '')
      setCode(data.code || '')
      setKind(data.kind || 'percentage')
      setValue(String(Number(data.value)))
      setStartsOn(data.starts_on || today())
      setEndsOn(data.ends_on || '')
      setMinAmount(data.min_invoice_amount == null ? '' : String(Number(data.min_invoice_amount)))
      setActive(Boolean(data.is_active))
      setNotes(data.notes || '')
      setLoading(false)
    }
    load()
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promotionId, branchId])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    if (!name.trim()) return fail('Enter the name of the promotion.')
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{1,19}$/.test(code.trim())) return fail('The code must be 2 to 20 letters, numbers, dashes or underscores.')
    if (value === '' || Number(value) <= 0) return fail('The discount must be above zero.')
    if (kind === 'percentage' && Number(value) > 100) return fail('A percentage cannot be above 100.')
    if (!startsOn) return fail('Choose the start date.')
    if (endsOn && endsOn < startsOn) return fail('The end date cannot be before the start date.')
    if (minAmount !== '' && Number(minAmount) < 0) return fail('The minimum invoice amount cannot be negative.')

    setSaving(true)
    const { data, error } = await supabase.rpc('save_sales_promotion', {
      p_branch: branchId,
      p_promotion: promotionId,
      p_values: {
        name,
        code,
        kind,
        value: Number(value),
        starts_on: startsOn,
        ends_on: endsOn || null,
        min_invoice_amount: minAmount === '' ? null : Number(minAmount),
        is_active: active,
        notes,
      },
    })
    setSaving(false)
    if (error || !data?.success) {
      return fail(error?.message || data?.error || 'Could not save the promotion.', error || data)
    }
    toast.success(editing ? 'Promotion updated.' : 'Promotion created.')
    router.push(base)
  }

  const handleDelete = async () => {
    setSaving(true)
    const { data, error } = await supabase.rpc('delete_sales_promotion', { p_promotion: promotionId })
    setSaving(false)
    setConfirmDelete(false)
    if (error || !data?.success) {
      return fail(error?.message || data?.error || 'Could not delete the promotion.', error || data)
    }
    toast.success('Promotion deleted.')
    router.push(base)
  }

  if (loading) return <p className="p-4 text-xs text-muted-foreground">Loading promotion...</p>

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-1 py-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold tracking-tight text-slate-900">{editing ? name || 'Promotion' : 'New promotion'}</h2>
          {loaded && <PromotionStatusPill promotion={{ ...loaded, is_active: active, starts_on: startsOn, ends_on: endsOn || null }} />}
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" className="h-8 text-xs"><Link href={base}>Cancel</Link></Button>
          {editing && (
            <Button type="button" variant="outline" className="h-8 text-xs text-red-600" disabled={saving} onClick={() => setConfirmDelete(true)}>Delete</Button>
          )}
          <Button type="submit" form="promotion-form" className="h-8 bg-core text-xs text-white" disabled={saving}>
            {saving ? 'Saving...' : editing ? 'Save changes' : 'Create promotion'}
          </Button>
        </div>
      </div>

      {errorMessage && <p role="alert" className="rounded-sm border border-red-200 bg-red-50 p-2 text-red-700">{errorMessage}</p>}

      <form id="promotion-form" onSubmit={handleSubmit} className="grid gap-4 rounded-sm border border-border bg-card p-5 md:grid-cols-2">
        <Field label="Name"><Input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder="Black Friday 2026" className="mt-1 h-9 text-sm" /></Field>
        <Field label="Code"><Input value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} maxLength={20} placeholder="BF2026" className="mt-1 h-9 text-sm" /></Field>
        <Field label="Type">
          <Select value={kind} onValueChange={setKind}>
            <SelectTrigger className="mt-1 h-9 w-full text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="percentage">Percentage off the invoice</SelectItem>
              <SelectItem value="amount">Fixed amount off the invoice</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field label={kind === 'percentage' ? 'Discount (%)' : 'Discount amount'}>
          <Input type="number" min="0" step="any" value={value} onChange={(event) => setValue(event.target.value)} className="mt-1 h-9 text-sm" />
        </Field>
        <Field label="Starts on"><Input type="date" value={startsOn} onChange={(event) => setStartsOn(event.target.value)} className="mt-1 h-9 text-sm" /></Field>
        <Field label="Ends on (leave empty for no end date)"><Input type="date" value={endsOn} onChange={(event) => setEndsOn(event.target.value)} className="mt-1 h-9 text-sm" /></Field>
        <Field label="Minimum invoice amount before discount (optional)">
          <Input type="number" min="0" step="any" value={minAmount} onChange={(event) => setMinAmount(event.target.value)} className="mt-1 h-9 text-sm" />
        </Field>
        <label className="flex items-start gap-2 self-end pb-2">
          <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} className="mt-0.5 size-3.5 rounded border-gray-300 text-core focus:ring-core" />
          <span>
            <span className="font-medium text-gray-800">Switched on</span>
            <span className="block text-muted-foreground">An off promotion cannot be picked, whatever its dates.</span>
          </span>
        </label>
        <div className="md:col-span-2">
          <Field label="Notes"><Textarea value={notes} onChange={(event) => setNotes(event.target.value)} className="mt-1 min-h-16 text-sm" /></Field>
        </div>
        <p className="text-muted-foreground md:col-span-2">
          The promotion is picked on a pro forma or sales invoice and discounts the whole document. It cannot be mixed with line discounts. The branch maximum discount does not apply to it, but the minimum margin of a product always does.
        </p>
      </form>

      <AlertDialog open={confirmDelete} onOpenChange={(open) => { if (!open && !saving) setConfirmDelete(false) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {name || 'this promotion'}?</AlertDialogTitle>
            <AlertDialogDescription>A promotion that was used on a document cannot be deleted. Switch it off instead.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Keep it</AlertDialogCancel>
            <AlertDialogAction disabled={saving} onClick={(event) => { event.preventDefault(); handleDelete() }}>{saving ? 'Deleting...' : 'Delete'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function Field({ label, children }) {
  return <label className="block text-xs font-medium text-gray-800">{label}{children}</label>
}
