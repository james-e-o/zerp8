'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import supabase from '@/config/supabaseClient'
import { PAYMENT_METHODS } from '@/components/modules/procurement/supplier-credit-shared'

// Payment fields shared by every place a supplier is paid (the bill page and the supplier's Pay page), so the
// method list, the bank account choice and the rules for "Other" are the same everywhere.
//
//   cash            posts to Cash on hand, no account to choose
//   bank_transfer   }
//   cheque          }  need a bank account while Accounting is live (the rule can be switched off in Accounting settings)
//   card            }
//   other           needs a note, and is held as "unallocated" until finance assigns it to a bank or cash account
//
// Without Accounting nothing is posted, so there is no bank picker: the payment is a record with a reference.

export const BANK_METHODS = ['bank_transfer', 'cheque', 'card']

const EMPTY_SETUP = { active: false, require_account: false, accounts: [] }

export function usePaymentSetup(branchId) {
  const [setup, setSetup] = useState(EMPTY_SETUP)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    if (!branchId) {
      setSetup(EMPTY_SETUP)
      setLoading(false)
      return undefined
    }
    setLoading(true)
    supabase.rpc('acct_payment_setup', { p_branch: branchId }).then(({ data, error }) => {
      if (cancelled) return
      if (error) {
        console.error('Could not load the payment options:', error)
        toast.error(error.message || 'Could not load the bank and cash accounts.')
        setSetup(EMPTY_SETUP)
      } else {
        setSetup({ ...EMPTY_SETUP, ...(data || {}), accounts: Array.isArray(data?.accounts) ? data.accounts : [] })
      }
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [branchId])

  return { setup, loading }
}

// The message to show before saving, or '' when the payment is fine.
export function paymentProblem({ method, account, note, setup }) {
  if (!method) return 'Choose how this was paid.'
  if (method === 'other' && !String(note || '').trim()) {
    return 'Add a note saying how this was paid. It is held as unallocated until finance assigns it to a bank or cash account.'
  }
  if (setup.active && BANK_METHODS.includes(method) && setup.require_account) {
    if (setup.accounts.filter((entry) => entry.kind === 'bank').length === 0) {
      return 'No bank account has been set up in Accounting yet. Ask finance to create one, or record this payment as Other with a note.'
    }
    if (!account) return 'Choose the bank account this payment goes through.'
  }
  return ''
}

export function PaymentMethodSelect({ value, onChange, className = '' }) {
  return (
    <label className={`block text-[11px] font-medium text-gray-700 ${className}`}>
      Method <span className="text-red-500">*</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="mt-0.5 h-7 w-full text-xs">
          <SelectValue placeholder="Select a method" />
        </SelectTrigger>
        <SelectContent>
          {PAYMENT_METHODS.map((entry) => (
            <SelectItem key={entry.value} value={entry.value}>
              {entry.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  )
}

// The bank account (for bank-type methods), the note for "Other", and the below-zero warning.
// `note` fields are hidden with showNote={false} when the page already has its own Notes box.
export function PaymentAccountFields({
  branchId,
  setup,
  method,
  account,
  onAccount,
  note,
  onNote,
  amount,
  showNote = true,
  className = '',
}) {
  const isBank = BANK_METHODS.includes(method)
  const banks = setup.accounts.filter((entry) => entry.kind === 'bank')
  const cashAccount = setup.accounts.find((entry) => entry.code === '1010')
  const checkedAccount = isBank ? account : method === 'cash' ? cashAccount?.id : ''
  const [belowZero, setBelowZero] = useState(false)

  useEffect(() => {
    let cancelled = false
    setBelowZero(false)
    const value = Number(amount || 0)
    if (!setup.active || !checkedAccount || !(value > 0)) return undefined
    const timer = setTimeout(() => {
      supabase
        .rpc('acct_payment_goes_below_zero', { p_branch: branchId, p_account: checkedAccount, p_amount: value })
        .then(({ data, error }) => {
          if (cancelled) return
          if (error) {
            console.error('Could not check the account balance:', error)
            return
          }
          setBelowZero(data === true)
        })
    }, 400)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [branchId, setup.active, checkedAccount, amount])

  const showAccount = setup.active && isBank
  const showOtherNote = showNote && method === 'other'
  if (!showAccount && !showOtherNote && !(setup.active && belowZero)) return null

  return (
    <div className={`space-y-2 ${className}`}>
      {showAccount && (
        <label className="block text-[11px] font-medium text-gray-700">
          Paid from (bank account) {setup.require_account && <span className="text-red-500">*</span>}
          {banks.length > 0 ? (
            <Select value={account} onValueChange={onAccount}>
              <SelectTrigger className="mt-0.5 h-7 w-full text-xs">
                <SelectValue placeholder="Choose the bank account" />
              </SelectTrigger>
              <SelectContent>
                {banks.map((entry) => (
                  <SelectItem key={entry.id} value={entry.id}>
                    {entry.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <span className="mt-1 block rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-[11px] font-normal text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              No bank account has been set up in Accounting yet. Ask finance to create one, or choose Other and add a note.
            </span>
          )}
        </label>
      )}

      {showOtherNote && (
        <label className="block text-[11px] font-medium text-gray-700">
          How was this paid? <span className="text-red-500">*</span>
          <Input
            value={note}
            onChange={(event) => onNote(event.target.value)}
            placeholder="For example: crypto wallet, mobile money, or the account is not set up yet"
            className="mt-0.5 h-7 w-full text-xs"
          />
          {setup.active && (
            <span className="mt-0.5 block text-[10px] font-normal text-gray-400">
              Held as unallocated until finance assigns it to a bank or cash account.
            </span>
          )}
        </label>
      )}

      {setup.active && belowZero && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-[11px] text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          This account's balance will go below zero. Make sure its opening balance has been entered.
        </p>
      )}
    </div>
  )
}
