'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'

// "Paid into": the BANK account a payment, receipt or refund went through (bank accounts only for now).
// The list comes from Accounting; until bank accounts exist it is empty and the field stays optional.
// Once Accounting is switched on for the branch the database requires the account.
export function usePaymentAccounts(branchId) {
  const [accounts, setAccounts] = useState([])

  useEffect(() => {
    if (!branchId) return
    let cancelled = false
    async function load() {
      const { data, error } = await supabase.rpc('get_sales_payment_accounts', { p_branch: branchId })
      if (cancelled) return
      if (error) {
        console.error('Failed to load bank accounts:', error)
        toast.error(error.message || 'Could not load the bank accounts.')
        return
      }
      setAccounts(Array.isArray(data) ? data : [])
    }
    load()
    return () => { cancelled = true }
  }, [branchId])

  return accounts
}

export function PaidIntoField({ accounts, value, onChange, className = '' }) {
  return (
    <label className={`block text-[10px] text-muted-foreground ${className}`}>
      Paid into (bank account)
      <select
        value={value || ''}
        onChange={(event) => onChange(event.target.value)}
        disabled={accounts.length === 0}
        className="mt-0.5 h-8 w-full rounded-md border border-input bg-background px-2 text-xs disabled:opacity-60"
      >
        <option value="">{accounts.length === 0 ? 'No bank accounts set up yet' : 'Choose the bank account'}</option>
        {accounts.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
      </select>
    </label>
  )
}