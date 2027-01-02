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
  const [requireAccount, setRequireAccount] = useState(true)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    ;(async () => {
      const { data, error } = await supabase
        .from('acct_company_settings')
        .select('carriage_inwards_mode, carriage_capitalise_min, require_settlement_account')
        .eq('company', companyId)
        .maybeSingle()
      if (error) toast.error(error.message || 'Could not load the settings')
      else if (data) {
        setMode(data.carriage_inwards_mode)
        setMin(String(data.carriage_capitalise_min))
        setRequireAccount(data.require_settlement_account !== false)
      }
      setLoading(false)
    })()
  }, [companyId])

  async function save(e) {
    e.preventDefault()
    setSaving(true)
    const first = await supabase.rpc('acct_save_company_settings', { p_company: companyId, p_carriage_mode: mode, p_carriage_min: Number(min) || 0 })
    if (first.error) {
      setSaving(false)
      return toast.error(first.error.message || 'Could not save the settings')
    }
    const second = await supabase.rpc('acct_set_require_settlement', { p_company: companyId, p_value: requireAccount })
    setSaving(false)
    if (second.error) return toast.error(second.error.message || 'Could not save the payment setting')
    toast.success('Settings saved')
  }

  if (loading) return <PageBody><Empty>Loading…</Empty></PageBody>
  return (
    <PageBody className="font-sans">
      <form onSubmit={save} className="max-w-xl space-y-3">
        <Card className="space-y-3 p-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Payments</h2>
            <p className="mt-0.5 text-xs text-gray-500">How money paid to suppliers is recorded in the books.</p>
          </div>
          <label className="flex items-start gap-2 text-xs text-slate-800">
            <input type="checkbox" className="mt-0.5" checked={requireAccount} onChange={(e) => setRequireAccount(e.target.checked)} />
            <span>
              Require a bank account for bank payments
              <span className="mt-0.5 block text-[11px] text-gray-400">
                When on, a bank transfer, cheque or card payment must say which bank account it went through. Cash needs no account.
                Payments recorded as Other wait in Unallocated until you assign them. When off, bank-type payments without an account are held in Unallocated too.
              </span>
            </span>
          </label>
        </Card>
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
