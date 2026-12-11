// The one place that knows the route prefix.
// Routing: /dashboard/company/[companyId]/branches/[branchId]/<modules>
// Company Accounting lives at /dashboard/company/[companyId]/accounting.
// If your branch modules sit directly under [branchId] (no "modules" folder), set this to ''.
export const BRANCH_MODULES_SEGMENT = 'modules'

export function accountingRoots({ companyId, branchId }) {
  const company = `/dashboard/company/${companyId}`
  const segment = BRANCH_MODULES_SEGMENT ? `/${BRANCH_MODULES_SEGMENT}` : ''
  return {
    company: `${company}/accounting`,
    branch: branchId ? `${company}/branches/${branchId}${segment}/accounting` : null,
  }
}
