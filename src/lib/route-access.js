// lib/route-access.js
// ONE place that says what a page needs. The route guard and the sidebars both read it, so a menu item and its URL can
// never disagree. A page with no rule here is open (the database still enforces everything). To protect a new page,
// add a line below. Checks are "any of": the person needs at least one.
const M = "module"
const C = "core"
const view = (scope, category = M) => ({ scopeKey: scope, permissionKey: "view", category })

const ACCOUNTING_ANY = ["accounting", "accounting_assets", "accounting_taxation", "accounting_reports", "accounting_settings", "accounting_period", "accounting_budgets"].map((s) => view(s))

// Module root: what lets someone into (and see the menu button for) a module. Keyed by modules.key.
const MODULE_ROOT = {
  accounting: ACCOUNTING_ANY,
  products: [view("products"), view("brands"), view("media")],
  inventory: [view("inventory"), view("inventory_operations"), view("inventory_warehouses"), view("inventory_settings")],
  sales: [view("sales"), view("sales_invoices"), view("sales_pos"), view("sales_settings")],
  purchases: [view("purchase_orders"), view("purchase_requests"), view("purchase_bills"), view("purchase_settings"), view("suppliers"), view("supplier_payments")],
  procurement: [view("purchase_orders"), view("purchase_requests"), view("purchase_bills"), view("purchase_settings"), view("suppliers"), view("supplier_payments")],
}

// Sections inside a module, most specific first. `test` runs on the path after /modules/<key>.
const ACCOUNTING_SECTIONS = [
  [/^\/budgeting(\/|$)/, [view("accounting_budgets")]],
  [/^\/assets(\/|$)/, [view("accounting_assets")]],
  [/^\/taxation(\/|$)/, [view("accounting_taxation")]],
  [/^\/reports(\/|$)/, [view("accounting_reports")]],
  [/^\/settings\/(go-live|periods|year-end)(\/|$)/, [view("accounting_period")]],
  [/^\/settings(\/|$)/, [view("accounting_settings")]],
]

export function moduleChecks(moduleKey) {
  return MODULE_ROOT[moduleKey] || null
}

// Company-level modules (the company sidebar links to /dashboard/company/<id>/<key>). A module with no entry is shown.
const COMPANY_MODULE_ROOT = {
  accounting: [view("accounting_company")],
}

export function companyModuleChecks(moduleKey) {
  return COMPANY_MODULE_ROOT[moduleKey] || null
}

// What the page at this URL needs, or null if it is open
export function requiredChecks(pathname) {
  if (!pathname) return null
  const m = pathname.match(/^\/dashboard\/company\/[^/]+(\/.*)?$/)
  const rest = m?.[1] || ""

  const mod = rest.match(/^\/branches\/[^/]+\/modules\/([^/]+)(\/.*)?$/)
  if (mod) {
    const key = mod[1]
    const inner = mod[2] || ""
    if (key === "accounting") {
      for (const [test, checks] of ACCOUNTING_SECTIONS) if (test.test(inner)) return checks
    }
    return moduleChecks(key)
  }

  if (/^\/branches\/[^/]+\/settings(\/|$)/.test(rest)) return [view("branch_info", C)]

  // Company level
  if (/^\/accounting(\/|$)/.test(rest)) return [view("accounting_company")]
  if (/^\/(settings|modules-manager|subscriptions)(\/|$)/.test(rest)) return [view("company_info", C)]
  if (/^\/staff(\/|$)/.test(rest)) return [view("staff_info", C)]
  return null
}