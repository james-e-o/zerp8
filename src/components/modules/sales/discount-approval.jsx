'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

// A discount above the branch limit, given by someone who cannot change prices, has to be approved before the
// document is completed (invoice issued / pro forma converted). The approval belongs to that one document.
//
// state: 'not_needed' | 'not_sent' | 'pending' | 'approved' | 'rejected' | 'closed'
export function useDiscountApproval(needs, requestId, refreshKey = 0) {
  const [state, setState] = useState(needs ? 'not_sent' : 'not_needed')

  useEffect(() => {
    let cancelled = false
    async function run() {
      if (!needs) return setState('not_needed')
      if (!requestId) return setState('not_sent')
      const { data, error } = await supabase.from('approval_requests').select('status, consumed_at').eq('id', requestId).maybeSingle()
      if (cancelled) return
      if (error) {
        console.error('Failed to load the approval status:', error)
        toast.error(error.message || 'Could not load the approval status.')
        return
      }
      if (!data) return setState('not_sent')
      if (data.consumed_at) return setState('closed')
      if (data.status === 'approved') return setState('approved')
      if (data.status === 'pending') return setState('pending')
      if (data.status === 'rejected') return setState('rejected')
      setState('not_sent')
    }
    run()
    return () => { cancelled = true }
  }, [needs, requestId, refreshKey])

  return state
}

export function DiscountApprovalDialog({ open, onOpenChange, docType, docId, onDone }) {
  const [reason, setReason] = useState('')
  const [sending, setSending] = useState(false)

  const send = useCallback(async () => {
    setSending(true)
    const { data, error } = await supabase.rpc('request_sales_discount_approval', { p_doc_type: docType, p_doc: docId, p_reason: reason || null })
    setSending(false)
    if (error || !data?.success) {
      const message = error?.message || data?.error || 'Could not send the request.'
      console.error('request_sales_discount_approval failed:', error || data)
      toast.error(message)
      return
    }
    toast.success('Sent for approval.')
    setReason('')
    onOpenChange(false)
    onDone?.()
  }, [docType, docId, reason, onOpenChange, onDone])

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!sending) onOpenChange(isOpen) }}>
      <DialogContent className="max-w-md text-xs">
        <DialogHeader>
          <DialogTitle>This discount needs approval</DialogTitle>
          <DialogDescription className="text-xs">
            The discount is above this branch&apos;s limit and you are not allowed to go higher. The document stays a draft and cannot be
            completed until someone in line to approve it says yes. The approval covers this document only, and changing the discount later cancels it.
          </DialogDescription>
        </DialogHeader>
        <Textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Why does the customer need this discount? (optional)" className="min-h-20 text-xs" />
        <DialogFooter>
          <Button type="button" variant="outline" className="h-8 text-xs" disabled={sending} onClick={() => onOpenChange(false)}>Not now</Button>
          <Button type="button" className="h-8 bg-core text-xs text-white" disabled={sending} onClick={send}>{sending ? 'Sending...' : 'Send for approval'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const MESSAGES = {
  not_sent: 'The discount on this document is above the branch limit. It cannot be completed until it is approved.',
  pending: 'Discount awaiting approval. The document cannot be completed until it is approved.',
  approved: 'Discount approved. You can complete this document now.',
  rejected: 'The discount was rejected. Lower the discount (edit the document) or send it for approval again.',
  closed: 'The earlier approval has been used or is no longer valid. Send it for approval again.',
}

export function DiscountApprovalNotice({ docType, docId, state, onChanged }) {
  const [open, setOpen] = useState(false)
  if (state === 'not_needed') return null
  const canSend = ['not_sent', 'rejected', 'closed'].includes(state)
  return (
    <div className={`flex flex-wrap items-center justify-between gap-2 rounded-sm border p-3 text-xs ${state === 'approved' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
      <span>{MESSAGES[state]}</span>
      {canSend && <Button type="button" variant="outline" className="h-7 bg-white text-xs" onClick={() => setOpen(true)}>Send for approval</Button>}
      <DiscountApprovalDialog open={open} onOpenChange={setOpen} docType={docType} docId={docId} onDone={onChanged} />
    </div>
  )
}
