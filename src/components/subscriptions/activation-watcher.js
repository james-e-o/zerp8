'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import supabase from '@/config/supabaseClient'

const POLL_MS = 3000
const MAX_TRIES = 40 // about two minutes

// Shown on the Overview page when the customer comes back from the payment page
// (?checkout_id=...). The payment provider tells our server the payment worked; this waits for
// that to finish, then refreshes the page. It never activates anything itself.
export default function ActivationWatcher({ companyId, checkoutId, baseUrl }) {
  const router = useRouter()
  const [state, setState] = useState('waiting') // waiting | problem | slow
  const tries = useRef(0)

  useEffect(() => {
    let cancelled = false
    let timer

    async function check() {
      tries.current += 1
      const { data, error } = await supabase.rpc('get_checkout_status', {
        p_company_id: companyId,
        p_checkout_id: checkoutId,
      })
      if (cancelled) return

      if (!error && data) {
        const status = data.status
        if (status === 'completed') {
          toast.success('Your plan is active.')
          router.replace(baseUrl)
          router.refresh()
          return
        }
        if (status === 'mismatch' || status === 'duplicate') {
          toast.error(
            'We received your payment but could not activate it automatically. Please contact support with your payment receipt.',
            { duration: 12000 }
          )
          setState('problem')
          return
        }
        if (status === 'expired' || status === 'failed') {
          toast.error('The payment was not completed.')
          router.replace(baseUrl)
          return
        }
      }

      if (tries.current >= MAX_TRIES) {
        toast.info('Your payment is taking longer than usual to confirm. Your plan will appear here shortly.')
        setState('slow')
        return
      }
      timer = setTimeout(check, POLL_MS)
    }

    check()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [companyId, checkoutId, baseUrl, router])

  if (state === 'waiting') {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-core/20 bg-core_light p-4 font-sans">
        <Loader2 className="size-5 shrink-0 animate-spin text-core" />
        <div>
          <p className="text-sm font-semibold text-slate-900">Activating your plan…</p>
          <p className="text-xs text-gray-600">Your payment went through. This usually takes a few seconds.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-start gap-3 rounded-lg border border-yellow-200 bg-yellow-50 p-4 font-sans">
      <AlertTriangle className="mt-0.5 size-5 shrink-0 text-yellow-600" />
      <div>
        <p className="text-sm font-semibold text-slate-900">
          {state === 'problem' ? 'We need to look at your payment' : 'Still confirming your payment'}
        </p>
        <p className="text-xs text-gray-600">
          {state === 'problem'
            ? 'Your payment was received but the plan could not be activated automatically. Please contact support.'
            : 'It is taking longer than usual. Refresh this page in a minute; your plan will appear once the payment is confirmed.'}
        </p>
      </div>
    </div>
  )
}
