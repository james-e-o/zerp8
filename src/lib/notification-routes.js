// The ONE place that knows where a notification or a "waiting for me" item leads.
// If a page moves, fix it here.

const branchBase = (companyId, branchId) => `/dashboard/company/${companyId}/branches/${branchId}`
const acct = (companyId, branchId) => `${branchBase(companyId, branchId)}/modules/accounting`

const CHANGE_PAGE = {
  change_go_live: 'settings/go-live',
  cancel_go_live: 'settings/go-live',
  period_set: 'settings/periods',
  year_close: 'settings/year-end',
  post_closing_adjustment: 'settings/periods',
}

// entityType: 'approval_request' | 'acct_change_request' | 'budget'
// data: { action?, scope_key? } (from the notification's data, or the activity row)
export function routeFor({ companyId, branchId, entityType, entityId, data = {} }) {
  if (!companyId) return null

  if (entityType === 'budget') {
    return branchId ? `${acct(companyId, branchId)}/budgeting/${entityId}` : `/dashboard/company/${companyId}/accounting`
  }

  if (entityType === 'acct_change_request') {
    const page = CHANGE_PAGE[data.action]
    if (branchId && page) return `${acct(companyId, branchId)}/${page}`
    if (data.action === 'change_year_start' || data.action === 'change_approval_rules' || data.action === 'cancel_year') {
      return `/dashboard/company/${companyId}/accounting/settings`
    }
    if (data.action && /currency|rate/.test(data.action)) return `/dashboard/company/${companyId}/accounting/currency-rates`
    return branchId ? `${acct(companyId, branchId)}/settings/periods` : `/dashboard/company/${companyId}/accounting/settings`
  }

  // Accounting reminders: the branch is in the notification; go to where the person acts.
  if (entityType === 'acct_setup') {
    return branchId ? `${acct(companyId, branchId)}/settings/go-live` : `/dashboard/company/${companyId}/accounting`
  }
  if (entityType === 'acct_year') {
    return branchId ? `${acct(companyId, branchId)}/settings/year-end` : `/dashboard/company/${companyId}/accounting`
  }

  if (entityType === 'staff_onboarding') return `/dashboard/company/${companyId}/staff/onboarding`

  if (entityType === 'approval_request') {
    const scope = String(data.scope_key || '')
    if (branchId) {
      if (scope.startsWith('sales') || scope === 'customers') return `${branchBase(companyId, branchId)}/modules/sales`
      if (scope.startsWith('purchase') || scope === 'suppliers') return `${branchBase(companyId, branchId)}/modules/procurement`
      return branchBase(companyId, branchId)
    }
    return `/dashboard/company/${companyId}`
  }

  return branchId ? branchBase(companyId, branchId) : `/dashboard/company/${companyId}`
}

export function timeAgo(value) {
  if (!value) return ''
  const diff = Date.now() - new Date(value).getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min}m ago`
  const hours = Math.floor(min / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(value).toLocaleDateString()
}