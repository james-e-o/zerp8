'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { Receipt } from 'lucide-react'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

const DIRECTION_LABEL = { input: 'Purchases (input)', output: 'Sales (output)', both: 'Both' }
const TREATMENT_LABEL = {
  standard: 'Standard-rated',
  reduced: 'Reduced-rated',
  zero_rated: 'Zero-rated',
  exempt: 'Exempt',
  out_of_scope: 'Out of scope',
}
// One plain line under the dropdown, so nobody has to guess what a treatment means.
const TREATMENT_HINT = {
  standard: 'Tax is charged at the normal rate.',
  reduced: 'Tax is charged at a rate lower than the normal rate.',
  zero_rated: 'Taxable, but at 0%. Tax paid on costs is normally recoverable.',
  exempt: 'No tax is charged. Tax paid on costs is normally not fully recoverable.',
  out_of_scope: 'Outside this tax system altogether. Not the same as exempt.',
}
const RATED = ['standard', 'reduced']
const RECOVERY_LABEL = { recoverable: 'Recoverable', non_recoverable: 'Not recoverable', partial: 'Partial' }

const EMPTY_FORM = {
  code: '',
  name: '',
  rate: '',
  direction: 'both',
  tax_treatment: 'standard',
  input_recovery: 'recoverable',
  recovery_percent: '',
  valid_from: '',
  valid_to: '',
  default_input: false,
  default_output: false,
}

const formatRate = (rate) => `${Number(rate)}%`
const formatRecovery = (code) => {
  if (code.direction === 'output') return '—'
  if (code.input_recovery === 'partial') return `Partial ${Number(code.recovery_percent)}%`
  return RECOVERY_LABEL[code.input_recovery] || '—'
}
const formatDay = (value) => (value ? value : '—')

// Tax codes of ONE branch. Documents (bills, orders, invoices...) never take a typed tax figure:
// they pick a code from this list. Everything here is written through database functions.
export default function TaxCodesPage() {
  const { branchId } = useParams()

  const [codes, setCodes] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null) // the code being edited, or null for a new one
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [deleting, setDeleting] = useState(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('tax_codes')
      .select('*')
      .eq('branch', branchId)
      .order('code', { ascending: true })
    if (error) {
      console.error('Failed to load tax codes:', error)
      toast.error(error.message || 'Could not load the tax codes.', { id: 'tax-codes-load-error' })
    } else {
      setCodes(data || [])
    }
    setLoading(false)
  }, [branchId])

  useEffect(() => {
    if (branchId) load()
  }, [branchId, load])

  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormError('')
    setFormOpen(true)
  }

  const openEdit = (code) => {
    setEditing(code)
    setForm({
      code: code.code,
      name: code.name,
      rate: String(Number(code.rate)),
      direction: code.direction,
      tax_treatment: code.tax_treatment,
      input_recovery: code.input_recovery || 'recoverable',
      recovery_percent: code.input_recovery === 'partial' ? String(Number(code.recovery_percent)) : '',
      valid_from: code.valid_from || '',
      valid_to: code.valid_to || '',
      default_input: code.is_default_input,
      default_output: code.is_default_output,
    })
    setFormError('')
    setFormOpen(true)
  }

  const changeTreatment = (value) => {
    setForm((current) => ({
      ...current,
      tax_treatment: value,
      // 0% treatments lock the rate at 0. Moving back to a rated one clears the 0 so a rate must be typed.
      rate: RATED.includes(value) ? (current.rate === '0' ? '' : current.rate) : '0',
    }))
  }

  const fail = (error, fallback) => {
    const message = error?.message || fallback
    console.error(fallback, error)
    toast.error(message)
    return message
  }

  const handleSave = async () => {
    setFormError('')
    if (!form.name.trim()) {
      const message = 'Give the tax code a name.'
      setFormError(message)
      toast.error(message)
      return
    }
    const rated = RATED.includes(form.tax_treatment)
    const rate = rated ? Number(form.rate) : 0
    if (rated && (!(rate > 0) || rate > 100)) {
      const message = 'A standard or reduced-rated code needs a rate above 0 and up to 100.'
      setFormError(message)
      toast.error(message)
      return
    }
    const appliesToPurchases = form.direction !== 'output'
    const recovery = appliesToPurchases ? form.input_recovery : 'recoverable'
    const recoveryPercent = recovery === 'partial' ? Number(form.recovery_percent) : null
    if (recovery === 'partial' && !(recoveryPercent > 0 && recoveryPercent < 100)) {
      const message = 'For partial recovery, enter a percentage above 0 and below 100.'
      setFormError(message)
      toast.error(message)
      return
    }

    setSaving(true)
    let error = null
    if (editing) {
      const result = await supabase.rpc('update_tax_code', {
        p_id: editing.id,
        p_name: form.name,
        p_rate: rate,
        p_direction: form.direction,
        p_tax_treatment: form.tax_treatment,
        p_input_recovery: recovery,
        p_recovery_percent: recoveryPercent,
        p_valid_from: form.valid_from || null,
        p_valid_to: form.valid_to || null,
      })
      error = result.error
    } else {
      const result = await supabase.rpc('create_tax_code', {
        p_branch: branchId,
        p_code: form.code,
        p_name: form.name,
        p_rate: rate,
        p_direction: form.direction,
        p_tax_treatment: form.tax_treatment,
        p_input_recovery: recovery,
        p_recovery_percent: recoveryPercent,
        p_valid_from: form.valid_from || null,
        p_valid_to: form.valid_to || null,
        p_default_input: form.default_input,
        p_default_output: form.default_output,
      })
      error = result.error
    }
    setSaving(false)

    if (error) {
      setFormError(fail(error, 'Could not save the tax code.'))
      return
    }
    toast.success(editing ? 'Tax code updated.' : 'Tax code created.')
    setFormOpen(false)
    await load()
  }

  const runAction = async (code, rpcName, args, successMessage) => {
    setBusyId(code.id)
    const { error } = await supabase.rpc(rpcName, args)
    setBusyId(null)
    if (error) {
      fail(error, 'Tax code action failed.')
      return
    }
    toast.success(successMessage)
    await load()
  }

  const handleToggleActive = (code) =>
    runAction(
      code,
      'set_tax_code_active',
      { p_id: code.id, p_active: !code.is_active },
      code.is_active ? `${code.code} switched off.` : `${code.code} switched on.`
    )

  const handleDefault = (code, side) =>
    runAction(
      code,
      'set_default_tax_code',
      { p_id: code.id, p_side: side },
      `${code.code} is now the default for ${side === 'input' ? 'purchases' : 'sales'}.`
    )

  const confirmDelete = async () => {
    if (!deleting) return
    setBusyId(deleting.id)
    const { error } = await supabase.rpc('delete_tax_code', { p_id: deleting.id })
    setBusyId(null)
    if (error) {
      fail(error, 'Could not delete the tax code.')
      return
    }
    toast.success(`${deleting.code} deleted.`)
    setDeleting(null)
    await load()
  }

  return (
    <main className="space-y-4 p-2">
      <header>
        <h1 className="text-base font-semibold tracking-tight text-core">Tax configuration</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Configure tax codes, rates, and defaults for this branch.
        </p>
      </header>

      <section className="max-w-6xl rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="mb-3 flex flex-col gap-3 border-b border-border pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2">
            <Receipt className="mt-0.5 size-4 shrink-0 text-core" />
            <div>
              <h2 className="text-sm font-semibold text-foreground">Tax codes</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                One list for this branch. Bills, orders and invoices pick a code from here; tax is never typed in by hand. A line with no code has no tax.
              </p>
            </div>
          </div>
          <Button className="h-8 shrink-0 bg-core text-xs text-white hover:bg-core/85" onClick={openCreate}>
            New tax code
          </Button>
        </div>

        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full min-w-[1080px] text-xs">
            <thead>
              <tr className="bg-muted text-left text-[11px] uppercase text-muted-foreground">
                <th className="px-4 py-2.5 font-semibold">Code</th>
                <th className="px-4 py-2.5 font-semibold">Name</th>
                <th className="px-4 py-2.5 font-semibold">Rate</th>
                <th className="px-4 py-2.5 font-semibold">Applies to</th>
                <th className="px-4 py-2.5 font-semibold">Tax treatment</th>
                <th className="px-4 py-2.5 font-semibold">Input tax</th>
                <th className="px-4 py-2.5 font-semibold">Valid</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 text-right font-semibold" />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-6 text-center text-muted-foreground">Loading…</td>
                </tr>
              ) : codes.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-6 text-center text-muted-foreground">
                    No tax codes yet. A line with no tax code has no tax.
                  </td>
                </tr>
              ) : (
                codes.map((code) => (
                  <tr key={code.id} className="border-t border-border align-top">
                    <td className="px-4 py-2.5 font-semibold text-foreground">{code.code}</td>
                    <td className="px-4 py-2.5 text-foreground">
                      {code.name}
                      <div className="mt-0.5 flex flex-wrap gap-1">
                        {code.is_default_input && (
                          <span className="rounded-full bg-core/10 px-2 py-0.5 text-[10px] font-semibold text-core">
                            Default for purchases
                          </span>
                        )}
                        {code.is_default_output && (
                          <span className="rounded-full bg-core/10 px-2 py-0.5 text-[10px] font-semibold text-core">
                            Default for sales
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-foreground">{formatRate(code.rate)}</td>
                    <td className="px-4 py-2.5 text-foreground">{DIRECTION_LABEL[code.direction]}</td>
                    <td className="px-4 py-2.5 text-foreground">{TREATMENT_LABEL[code.tax_treatment]}</td>
                    <td className="px-4 py-2.5 text-foreground">{formatRecovery(code)}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {formatDay(code.valid_from)} → {formatDay(code.valid_to)}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                        <span className={`h-1.5 w-1.5 rounded-full ${code.is_active ? 'bg-green-500' : 'bg-gray-400'}`} />
                        {code.is_active ? 'Active' : 'Off'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap justify-end gap-x-3 gap-y-1">
                        <button type="button" className="font-semibold text-core hover:underline" onClick={() => openEdit(code)}>
                          Edit
                        </button>
                        {code.is_active && !code.is_default_input && code.direction !== 'output' && (
                          <button
                            type="button"
                            disabled={busyId === code.id}
                            className="font-semibold text-core hover:underline disabled:opacity-50"
                            onClick={() => handleDefault(code, 'input')}
                          >
                            Default for purchases
                          </button>
                        )}
                        {code.is_active && !code.is_default_output && code.direction !== 'input' && (
                          <button
                            type="button"
                            disabled={busyId === code.id}
                            className="font-semibold text-core hover:underline disabled:opacity-50"
                            onClick={() => handleDefault(code, 'output')}
                          >
                            Default for sales
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === code.id}
                          className="font-semibold text-muted-foreground hover:underline disabled:opacity-50"
                          onClick={() => handleToggleActive(code)}
                        >
                          {code.is_active ? 'Switch off' : 'Switch on'}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === code.id}
                          className="font-semibold text-red-600 hover:underline disabled:opacity-50"
                          onClick={() => setDeleting(code)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Dialog open={formOpen} onOpenChange={(open) => !saving && setFormOpen(open)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold text-foreground">
              {editing ? `Edit ${editing.code}` : 'New tax code'}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {editing
                ? 'A code that is already used on documents keeps its rate. End-date it and create a new code instead.'
                : 'Purchase documents can use Purchases and Both codes. Sales documents can use Sales and Both codes.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="font-medium text-foreground">Code</span>
                <Input
                  value={form.code}
                  disabled={Boolean(editing)}
                  placeholder="VAT7_5"
                  maxLength={20}
                  onChange={(event) => setField('code', event.target.value.toUpperCase())}
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-foreground">Rate (%)</span>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={form.rate}
                  disabled={!RATED.includes(form.tax_treatment)}
                  onChange={(event) => setField('rate', event.target.value)}
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="font-medium text-foreground">Name</span>
              <Input
                value={form.name}
                placeholder="VAT 7.5%"
                maxLength={80}
                onChange={(event) => setField('name', event.target.value)}
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="font-medium text-foreground">Applies to</span>
                <Select value={form.direction} onValueChange={(value) => setField('direction', value)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="both">Both</SelectItem>
                    <SelectItem value="input">Purchases (input)</SelectItem>
                    <SelectItem value="output">Sales (output)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <span className="font-medium text-foreground">Tax treatment</span>
                <Select value={form.tax_treatment} onValueChange={changeTreatment}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(TREATMENT_LABEL).map(([value, label]) => (
                      <SelectItem key={value} value={value}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <p className="-mt-1 text-[11px] text-muted-foreground">{TREATMENT_HINT[form.tax_treatment]}</p>

            {form.direction !== 'output' && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="font-medium text-foreground">Input tax recovery</span>
                  <Select value={form.input_recovery} onValueChange={(value) => setField('input_recovery', value)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="recoverable">Recoverable</SelectItem>
                      <SelectItem value="non_recoverable">Not recoverable (becomes part of the cost)</SelectItem>
                      <SelectItem value="partial">Partial</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {form.input_recovery === 'partial' && (
                  <label className="block space-y-1">
                    <span className="font-medium text-foreground">Recoverable share (%)</span>
                    <Input
                      type="number"
                      min="1"
                      max="99"
                      step="0.01"
                      value={form.recovery_percent}
                      placeholder="60"
                      onChange={(event) => setField('recovery_percent', event.target.value)}
                    />
                  </label>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="font-medium text-foreground">Valid from</span>
                <Input type="date" value={form.valid_from} onChange={(event) => setField('valid_from', event.target.value)} />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-foreground">Valid to (optional)</span>
                <Input type="date" value={form.valid_to} onChange={(event) => setField('valid_to', event.target.value)} />
              </label>
            </div>

            {!editing && (
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-foreground">
                  <input
                    type="checkbox"
                    checked={form.default_input}
                    disabled={form.direction === 'output'}
                    onChange={(event) => setField('default_input', event.target.checked)}
                  />
                  Default for purchases
                </label>
                <label className="flex items-center gap-2 text-foreground">
                  <input
                    type="checkbox"
                    checked={form.default_output}
                    disabled={form.direction === 'input'}
                    onChange={(event) => setField('default_output', event.target.checked)}
                  />
                  Default for sales
                </label>
              </div>
            )}

            {formError && <p className="text-xs text-red-600">{formError}</p>}
          </div>

          <DialogFooter>
            <Button variant="outline" className="h-8 text-xs" disabled={saving} onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button className="h-8 bg-core text-xs text-white hover:bg-core/85" disabled={saving} onClick={handleSave}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleting)} onOpenChange={(open) => !open && !busyId && setDeleting(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold text-foreground">
              Delete {deleting?.code}?
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Only a code that no document uses can be deleted. If it is used, switch it off instead.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="h-8 text-xs" disabled={Boolean(busyId)} onClick={() => setDeleting(null)}>Cancel</Button>
            <Button variant="destructive" className="h-8 text-xs" disabled={Boolean(busyId)} onClick={confirmDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  )
}