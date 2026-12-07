// Shared helpers for the subscription pages: calling an edge function with readable errors,
// and the labels used on the History and Billing pages.
import supabase from '@/config/supabaseClient'

// Calls a Supabase Edge Function and returns its data. A non-2xx reply carries the function's own
// message in the response body, so that message (not the generic one) is what the Error holds.
export async function callBillingFunction(name, body) {
  const { data, error } = await supabase.functions.invoke(name, { body })
  if (error) {
    let message = error.message
    try {
      const reply = await error.context?.json?.()
      if (reply?.error) message = reply.error
    } catch {
      // keep the generic message
    }
    throw new Error(message)
  }
  return data
}

export const formatDate = (date) =>
  date ? new Date(date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '—'

export const KIND_LABEL = {
  new_subscription: 'New subscription',
  renewal: 'Renewal',
  extend: 'Renewal',
  change: 'Plan change',
  provider_renewal: 'Automatic renewal',
}

export const METHOD_LABEL = {
  card: 'Card',
  crypto: 'Crypto',
  mobile_money: 'Mobile money',
  bank_transfer: 'Bank transfer',
}

export const intervalUnit = (interval) => (interval === 'annual' ? 'yr' : 'mo')
export const intervalWord = (interval) => (interval === 'annual' ? 'year' : 'month')
