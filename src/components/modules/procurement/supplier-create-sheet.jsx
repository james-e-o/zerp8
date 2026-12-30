'use client'

import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import supabase from '@/config/supabaseClient'

export default function SupplierCreateSheet({ open, onOpenChange, companyId, branchId, onCreated }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [paymentTerms, setPaymentTerms] = useState('Net 30')
  const [status, setStatus] = useState('active')
  const [saving, setSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const handleOpenChange = (nextOpen) => {
    if (!saving) onOpenChange(nextOpen)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setErrorMessage('')

    if (!name.trim()) {
      setErrorMessage('Give this supplier a name before saving.')
      return
    }

    setSaving(true)
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser()
      if (userError) throw userError

      const { data, error } = await supabase
        .from('suppliers')
        .insert({
          company: companyId,
          branch: branchId,
          name: name.trim(),
          email: email.trim() || null,
          phone: phone.trim() || null,
          address: address.trim() || null,
          payment_terms: paymentTerms,
          status,
          created_by: userData?.user?.id || null,
        })
        .select('id, name, payment_terms, email, phone')
        .single()

      if (error) throw error

      onCreated(data)
      toast.success('Supplier created')
      onOpenChange(false)
      setName('')
      setEmail('')
      setPhone('')
      setAddress('')
      setPaymentTerms('Net 30')
      setStatus('active')
    } catch (error) {
      console.error('Failed to create supplier from RFQ:', error)
      setErrorMessage(error.message || 'Could not create this supplier.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Add supplier</SheetTitle>
          <SheetDescription>
            Create a supplier without leaving this RFQ. The new supplier will be selected automatically.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4">
          {errorMessage && (
            <p role="alert" className="border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {errorMessage}
            </p>
          )}

          <label className="block text-xs font-medium text-foreground">
            Supplier name <span className="text-red-500">*</span>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Dangote Cement Plc"
              className="mt-1 h-auto w-full text-sm"
              required
            />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="text-xs font-medium text-foreground">
              Email
              <Input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-1 h-auto w-full text-sm"
              />
            </label>
            <label className="text-xs font-medium text-foreground">
              Phone
              <Input
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                className="mt-1 h-auto w-full text-sm"
              />
            </label>
          </div>

          <label className="block text-xs font-medium text-foreground">
            Address
            <Textarea value={address} onChange={(event) => setAddress(event.target.value)} rows={2} className="mt-1 min-h-16 w-full text-sm" />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="text-xs font-medium text-foreground">
              Payment terms
              <Select value={paymentTerms} onValueChange={setPaymentTerms}>
                <SelectTrigger className="mt-1 h-auto w-full text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Due on receipt">Due on receipt</SelectItem>
                  <SelectItem value="Net 15">Net 15</SelectItem>
                  <SelectItem value="Net 30">Net 30</SelectItem>
                  <SelectItem value="Net 60">Net 60</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <label className="text-xs font-medium text-foreground">
              Status
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="mt-1 h-auto w-full text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </label>
          </div>

          <SheetFooter className="flex-row justify-end gap-2 p-0">
            <Button type="button" variant="outline" disabled={saving} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" className="bg-core text-white" disabled={saving}>
              {saving ? 'Creating...' : 'Create supplier'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
