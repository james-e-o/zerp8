// app/dashboard/page.js
'use client'

import { useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { DataContext } from './pageLayoutProvider'
import Link from 'next/link'
import { ArrowRight, Handshake, Plus, Receipt } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import UserSidebarLayout from '@/components/user-sidebar-layout'
import CompanyAllowanceCard from '@/components/company-allowance-card'
import supabase from '@/config/supabaseClient'

const PLAN_CHIP = {
  trialing: { label: 'Trial', className: 'bg-amber-50 text-amber-700' },
  active: { label: 'Active', className: 'bg-emerald-50 text-emerald-700' },
  past_due: { label: 'Past due', className: 'bg-orange-50 text-orange-700' },
  expired: { label: 'Expired', className: 'bg-red-50 text-red-700' },
  never_subscribed: { label: 'No plan', className: 'bg-gray-100 text-gray-600' },
}

const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'

function Tile({ label, value, hint }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white px-4 py-3.5">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold font-mono text-gray-900">{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-gray-400">{hint}</p>}
    </div>
  )
}

function ActionTile({ href, icon: Icon, label }) {
  return (
    <Link href={href} className="group rounded-xl border border-gray-200 bg-white p-4 transition-colors hover:border-core/40">
      <div className="mb-3 flex size-8 items-center justify-center rounded-lg bg-gray-100 group-hover:bg-core_light">
        <Icon className="size-4 text-gray-500 group-hover:text-core" />
      </div>
      <p className="text-sm text-gray-800">{label}</p>
    </Link>
  )
}

function UserDashboardContent() {
  const { data, setData } = useContext(DataContext)
  const [pendingInvites, setPendingInvites] = useState([])
  const [showInvitesDialog, setShowInvitesDialog] = useState(false)
  const [loadingInvites, setLoadingInvites] = useState(true)
  const [status, setStatus] = useState(null)
  const [loadingStatus, setLoadingStatus] = useState(true)

  const loadStatus = useCallback(async () => {
    const { data: result, error } = await supabase.rpc('get_company_creation_status')
    if (error) {
      console.error('get_company_creation_status failed', error)
      toast.error(error.message || 'Could not load your company allowance')
    } else {
      setStatus(result)
    }
    setLoadingStatus(false)
  }, [])

  useEffect(() => {
    loadStatus()
  }, [loadStatus])

  useEffect(() => {
    const fetchPendingInvites = async () => {
      if (!data?.profile?.email) return
      try {
        setLoadingInvites(true)
        const { data: invites, error } = await supabase
          .from('company_invites')
          .select('*')
          .eq('email', data.profile.email)
          .in('status', ['pending'])
          .order('created_at', { ascending: false })

        if (error) {
          console.error('Fetching invites failed', error)
          toast.error('Failed to load pending invites')
          return
        }

        setPendingInvites(invites || [])
        setData((prev) => ({
          ...prev,
          pendingInvitesCount: invites?.length || 0,
          pendingInvites: invites || [],
        }))
        if (invites && invites.length > 0) setShowInvitesDialog(true)
      } catch (err) {
        console.error('Unexpected error fetching invites:', err)
        toast.error('Failed to load pending invites')
      } finally {
        setLoadingInvites(false)
      }
    }
    fetchPendingInvites()
  }, [data?.profile?.email, setData])

  const companies = data?.companies || []
  const hasCompanies = companies.length > 0
  const username = data?.profile?.username || 'there'
  const initials = username.slice(0, 2).toUpperCase()

  // plan facts per owned company, from the database
  const planById = useMemo(() => {
    const map = {}
    ;(status?.companies || []).forEach((c) => { map[c.id] = c })
    return map
  }, [status])

  const nextRenewal = useMemo(() => {
    const dates = (status?.companies || [])
      .filter((c) => c.state === 'active' && c.current_period_end)
      .map((c) => new Date(c.current_period_end))
      .filter((d) => d > new Date())
      .sort((a, b) => a - b)
    return dates[0] || null
  }, [status])

  const ownedCount = companies.filter((c) => c.badge === 'owner').length
  const showAllowance = !!status?.enforced
  const inviteCount = data?.pendingInvitesCount ?? pendingInvites.length

  return (
    <>
      <Dialog open={showInvitesDialog} onOpenChange={setShowInvitesDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Pending company invitations</DialogTitle>
            <DialogDescription>
              You have {pendingInvites.length} pending invitation{pendingInvites.length !== 1 ? 's' : ''}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 max-h-96 overflow-y-auto">
            {loadingInvites ? (
              <div className="flex items-center justify-center py-8">
                <Spinner spinning={true} className="size-5 text-core" />
              </div>
            ) : pendingInvites.length > 0 ? (
              pendingInvites.map((invite) => (
                <div key={invite.id} className="p-4 border border-core/20 rounded-lg bg-core_light/40">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      {invite.logo_url && (
                        <img src={invite.logo_url} alt={invite.company_name} className="w-12 h-12 object-contain rounded mb-2" />
                      )}
                      <p className="font-semibold text-sm">{invite.company_name}</p>
                      <p className="text-xs text-gray-500 mt-1">Invited by: {invite.invited_by || 'Company admin'}</p>
                      <p className="text-xs text-gray-400 mt-1">{new Date(invite.created_at).toLocaleDateString()}</p>
                    </div>
                    <div className="text-xs font-semibold px-2 py-1 bg-orange-100 text-orange-700 rounded">PENDING</div>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-center text-gray-500 py-8">No pending invites.</p>
            )}
          </div>

          <div className="flex gap-2 pt-4">
            <Link href={`/dashboard/company-invites`} className="flex-1">
              <Button className="w-full bg-core hover:bg-core/90">View all invites</Button>
            </Link>
            <DialogClose asChild>
              <Button variant="outline" className="flex-1">Dismiss</Button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>

      <div className="w-full max-w-full space-y-3">
        {/* Header */}
        <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-core_light">
              <span className="text-sm font-semibold text-core">{initials}</span>
            </div>
            <div>
              <h1 className="text-lg font-semibold text-gray-900">Welcome, {username}</h1>
              <p className="mt-0.5 font-mono text-[11px] uppercase tracking-wide text-gray-500">
                {ownedCount} {ownedCount === 1 ? 'company' : 'companies'}
                {status ? ` · ${status.active_count} active ${status.active_count === 1 ? 'plan' : 'plans'}` : ''}
              </p>
            </div>
          </div>
          <Link href={`/dashboard/new-company`}>
            <Button className="h-9 gap-1.5 bg-core text-white hover:bg-core/90 hover:text-white dark:text-white">
              <Plus className="size-4" />
              Create company
            </Button>
          </Link>
        </div>

        {/* Tiles */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile label="Companies you own" value={ownedCount} />
          <Tile label="Active plans" value={status ? status.active_count : '—'} />
          <Tile label="Pending invites" value={inviteCount || 0} />
          <Tile label="Next renewal" value={<span className="text-lg">{formatDate(nextRenewal)}</span>} />
        </div>

        {/* Companies + allowance */}
        <div className={`grid gap-3 ${showAllowance ? 'lg:grid-cols-[1fr_340px]' : ''}`}>
          <div className="rounded-xl border border-gray-200 bg-white">
            <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
              <h2 className="text-sm font-semibold text-gray-900">Your companies</h2>
            </div>

            {hasCompanies ? (
              <div className="divide-y divide-gray-100">
                <div className="grid grid-cols-[1fr_110px_110px] px-4 py-2 text-xs text-gray-500 sm:grid-cols-[1fr_140px_140px]">
                  <span>Name</span>
                  <span>Role</span>
                  <span className="text-right">Plan</span>
                </div>
                {companies.map((company, index) => {
                  const plan = planById[company.id]
                  const chip = company.badge === 'owner' ? PLAN_CHIP[plan?.state] || PLAN_CHIP.never_subscribed : null
                  return (
                    <Link
                      key={company.id || index}
                      href={`/dashboard/company/${company.id}`}
                      className="grid grid-cols-[1fr_110px_110px] items-center px-4 py-3 text-sm hover:bg-gray-50 sm:grid-cols-[1fr_140px_140px]"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        {company.logo ? (
                          <img src={company.logo} alt={company.name} className="size-7 shrink-0 rounded-md border border-gray-100 object-cover" />
                        ) : (
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-core_light text-[10px] font-semibold text-core">
                            {(company.name || '?').slice(0, 2).toUpperCase()}
                          </span>
                        )}
                        <span className="truncate text-gray-900">{company.name}</span>
                      </span>
                      <span className="inline-flex">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${company.badge === 'owner' ? 'bg-core text-white' : 'bg-[orange]/70 text-orange-800 dark:bg-orange-900/40 dark:text-orange-200'}`}>
                          {company.badge === 'owner' ? 'Owner' : 'Staff'}
                        </span>
                      </span>
                      <span className="flex justify-end">
                        {chip ? (
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${chip.className}`}>
                            {chip.label}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-300">—</span>
                        )}
                      </span>
                    </Link>
                  )
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
                <div>
                  <h3 className="text-sm font-medium text-gray-900">Start your first company</h3>
                  <p className="mx-auto mt-1 max-w-md text-xs text-gray-500">
                    It takes a few minutes. You will set up the company and its head office, then choose a plan and invite your team.
                  </p>
                </div>
                <ol className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-gray-500">
                  <li>1. Create the company</li>
                  <li>2. Choose a plan</li>
                  <li>3. Invite your team</li>
                </ol>
                <Link href={`/dashboard/new-company`}>
                  <Button className="h-9 gap-1.5 bg-core text-white hover:bg-core/90 hover:text-white dark:text-white">
                    <Plus className="size-4" />
                    Create company
                  </Button>
                </Link>
              </div>
            )}
          </div>

          {showAllowance && (
            <CompanyAllowanceCard status={status} onChanged={loadStatus} />
          )}
        </div>

        {loadingStatus && (
          <div className="flex justify-center py-2">
            <Spinner spinning={true} className="size-4 text-core" />
          </div>
        )}

        {/* Actions */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <ActionTile href={`/dashboard/new-company`} icon={Plus} label="Create company" />
          <ActionTile href={`/dashboard/company-invites`} icon={Handshake} label="Company invites" />
          <ActionTile href={`/dashboard/billing`} icon={Receipt} label="Billing & plans" />
        </div>

        {companies.some((c) => c.badge === 'staff') && (
          <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
            <Handshake className="size-4 shrink-0 text-gray-400" />
            <p className="text-xs text-gray-500">
              Companies marked <span className="font-medium text-orange-700">staff</span> are ones you have been invited to join. Your access there is set by that company&apos;s admin.
            </p>
          </div>
        )}
      </div>
    </>
  )
}

export default function AdminUserPage() {
  return (
    <UserSidebarLayout>
      <UserDashboardContent />
    </UserSidebarLayout>
  )
}
