'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'

export function useBranchCurrencySymbol(currencyCode) {
  const [currencyRow, setCurrencyRow] = useState(null)

  useEffect(() => {
    let cancelled = false

    async function loadCurrencySymbol() {
      const { data, error } = await supabase
        .from('currencies')
        .select('code, symbol')
        .eq('code', currencyCode)
        .maybeSingle()

      if (cancelled) return
      if (error || !data?.symbol) {
        const lookupError = error || new Error(`No symbol found for currency ${currencyCode}.`)
        console.error('Failed to load branch currency symbol:', lookupError)
        toast.error(`Could not load the symbol for ${currencyCode}. Amounts are shown with the currency code.`, {
          id: 'sales-currency-symbol-error',
        })
        return
      }

      setCurrencyRow(data)
    }

    if (currencyCode) loadCurrencySymbol()
    return () => {
      cancelled = true
    }
  }, [currencyCode])

  return currencyRow?.code === currencyCode ? currencyRow.symbol : ''
}
