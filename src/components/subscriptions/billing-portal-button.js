'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { callBillingFunction } from './billing-api'

// Opens the payment provider's hosted billing portal (update card, see invoices).
export default function BillingPortalButton({
  companyId,
  label = 'Manage payment method',
  variant = 'outline',
  size = 'sm',
  className = '',
}) {
  const [loading, setLoading] = useState(false)

  const open = async () => {
    setLoading(true)
    try {
      const data = await callBillingFunction('billing-actions', { action: 'portal', company_id: companyId })
      if (!data?.url) throw new Error('The billing portal could not be opened.')
      toast.success('Opening your billing portal…')
      window.location.assign(data.url)
    } catch (err) {
      console.error('Billing portal error:', err)
      toast.error(err?.message || 'Could not open the billing portal.')
      setLoading(false)
    }
  }

  return (
    <Button type="button" variant={variant} size={size} className={className} disabled={loading} onClick={open}>
      {loading ? 'Opening…' : label}
    </Button>
  )
}
