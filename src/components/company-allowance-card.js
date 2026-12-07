'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Check, Clock, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import supabase from '@/config/supabaseClient'
import { toast } from 'sonner'

/**
 * Shows what is needed to create the user's next company, straight from the
 * database (get_company_creation_status). Used on the user dashboard and on the
 * new-company page, so both always say the same thing.
 *
 * Props
 *   status     result of supabase.rpc('get_company_creation_status')
 *   handle     the user handle from the route (params.u), used for links
 *   onChanged  called after a request for approval is sent, so the page can reload the status
 */
export default function CompanyAllowanceCard({ status, handle, onChanged }) {
  const [requesting, setRequesting] = useState(false)

  if (!status) return null

  const steps = status.steps || []
  const unmetKeys = steps.filter((s) => !s.met).map((s) => s.key)
  const ordinal = status.next_ordinal

  // Companies the user can act on to meet the open requirements
  let toFix = []
  if (unmetKeys.includes('all_paid')) toFix = (status.companies || []).filter((c) => !c.ever_paid)
  else if (unmetKeys.includes('active')) toFix = (status.companies || []).filter((c) => !c.active_now)

  const requestApproval = async () => {
    setRequesting(true)
    const { error } = await supabase.rpc('request_company_creation', { p_message: null })
    setRequesting(false)
    if (error) {
      console.error('request_company_creation failed', error)
      toast.error(error.message || 'Could not send your request')
      return
    }
    toast.success('Request sent. We will review it and update you here.')
    onChanged?.()
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
        <h2 className="text-sm font-semibold text-gray-900">Company allowance</h2>
        <span
          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
            status.allowed ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
          }`}
        >
          {status.allowed ? 'READY' : 'LOCKED'}
        </span>
      </div>

      <div className="px-4 py-3">
        <p className="text-xs text-gray-500">
          You own {status.owned_count} {status.owned_count === 1 ? 'company' : 'companies'}.{' '}
          {status.allowed
            ? `You can create your ${ordinal} company now.`
            : `To create your ${ordinal} company, you need:`}
        </p>

        {steps.length > 0 && (
          <ul className="mt-3 space-y-2.5">
            {steps.map((step) => (
              <li key={step.key} className="flex items-start gap-2.5">
                <span
                  className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full ${
                    step.met ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-400'
                  }`}
                >
                  {step.met ? <Check className="size-3" /> : step.key === 'approval' && status.approval_status === 'pending' ? <Clock className="size-3" /> : <X className="size-3" />}
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-gray-800 leading-snug">{step.label}</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">{step.detail}</p>
                  {step.key === 'approval' && !step.met && !status.approval_status && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-2 h-7 text-xs"
                      onClick={requestApproval}
                      disabled={requesting}
                    >
                      {requesting && <Spinner className="mr-1 size-3" spinning={requesting} />}
                      Request approval
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        {toFix.length > 0 && (
          <div className="mt-4 border-t border-gray-100 pt-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400 mb-1.5">
              {unmetKeys.includes('all_paid') ? 'Choose a plan for' : 'Renew a plan for'}
            </p>
            <div className="space-y-1">
              {toFix.map((c) => (
                <Link
                  key={c.id}
                  href={`/users/${handle}/company/${c.id}/subscriptions`}
                  className="group flex items-center justify-between rounded-lg px-2 py-1.5 text-xs text-gray-700 hover:bg-gray-50"
                >
                  <span className="truncate">{c.name}</span>
                  <ArrowRight className="size-3.5 text-gray-300 group-hover:text-core" />
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
