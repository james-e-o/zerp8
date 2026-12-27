'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { Card, Empty, Field, PageBody, btnCls, inputCls } from '@/components/modules/accounting/ui'

export default function AccountingGeneralSettingsPage() {
  const { companyId } = useParams()
  const [mode, setMode] = useState('cost_of_sales')
  const [min, setMin] = useState('0')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    ;(async () => {
      const { data, error } = await supabase.from('acct_company_settings').select('carriage_inwards_mode, carriage_capitalise_min').eq('company', companyId).maybeSingle()
      if (error) toast.error(error.message || 'Could not load the settings')
      else if (data) { setMode(data.carriage_inwards_mode); setMin(String(data.carriage_capitalise_min)) }
      setLoading(false)
    })()
  }, [companyId])

  async function save(e) {
    e.preventDefault()
    setSaving(true)
    const { error } = await supabase.rpc('acct_save_company_settings', { p_company: companyId, p_carriage_mode: mode, p_carriage_min: Number(min) || 0 })
    setSaving(false)
    if (error) return toast.error(error.message || 'Could not save the settings')
    toast.success('Settings saved')
  }

  if (loading) return <PageBody><Empty>Loading…</Empty></PageBody>
  return (
    <PageBody className="font-sans">
      <form onSubmit={save} className="max-w-xl space-y-3">
        <Card className="space-y-3 p-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Carriage inwards</h2>
            <p className="mt-0.5 text-xs text-gray-500">Delivery charges a supplier bills you for goods you buy. They apply from the next bill posted.</p>
          </div>
          <Field label="Where carriage inwards goes">
            <select className={inputCls} value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="cost_of_sales">Cost of sales (account 5040)</option>
              <option value="capitalise">Added to the cost of the stock</option>
            </select>
          </Field>
          {mode === 'capitalise' && (
            <Field label="Add to stock cost only when carriage on a bill is at least">
              <input type="number" min="0" step="0.01" className={`${inputCls} w-40`} value={min} onChange={(e) => setMin(e.target.value)} />
            </Field>
          )}
          <p className="text-[11px] text-gray-400">
            {mode === 'cost_of_sales' ? 'Simplest: carriage is an expense in the month it is billed.' : 'Smaller carriage amounts still go to cost of sales, so trivial charges do not clutter stock valuation.'}
          </p>
        </Card>
        <button type="submit" className={btnCls} disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button>
      </form>
    </PageBody>
  )
}
