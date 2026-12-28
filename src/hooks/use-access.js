// hooks/use-access.js
// Same API as before. The lookup now runs ONCE per company (in AccessProvider) and every useAccess() call reads the result,
// instead of each caller making its own two requests. Role defaults and per-person overrides are both applied here.
"use client"

import { createContext, useContext, useEffect, useMemo, useState } from "react"
import { CompanyInfoContext } from "@/app/dashboard/company/[companyId]/companyInfoProvider"
import supabase from "@/config/supabaseClient"

const AccessContext = createContext(null)

function permKey(category, scopeKey, permissionKey) {
  return `${category}:${scopeKey}:${permissionKey}`
}

// Must be rendered inside CompanyInfoContext.Provider
export function AccessProvider({ children }) {
  const context = useContext(CompanyInfoContext)
  if (!context) throw new Error("AccessProvider must be used within CompanyInfoContext provider")

  const { accessLevel, accessLevelScope, branchId, suspended, staff_id, company_id } = context
  const isOwner = accessLevel === "owner"
  const isSuspended = suspended === true

  const [permissions, setPermissions] = useState({})
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    // Not a staff member or owner (no level to resolve): nothing to load, nothing allowed
    if (!accessLevel) { setPermissions({}); setIsLoading(false); return }

    if (isOwner) {
      setPermissions({})
      setIsLoading(false)
      return
    }

    let cancelled = false
    async function resolve() {
      setIsLoading(true)
      setError(null)
      try {
        // A permission's identity is (category, scope_key, permission_key), not permission_key alone.
        const { data: roleDefaults, error: roleError } = await supabase
          .from("access_level_permissions")
          .select("category, scope_key, permission_key, allowed")
          .eq("access_level_key", accessLevel)
        if (roleError) throw roleError

        const base = {}
        ;(roleDefaults || []).forEach(({ category, scope_key, permission_key, allowed }) => {
          base[permKey(category, scope_key, permission_key)] = allowed
        })

        // Personal overrides win over the role default. staff_id must be the staff ROW id, not the user id.
        const overrides = {}
        if (staff_id && company_id) {
          const { data: overrideRows, error: overrideError } = await supabase
            .from("staff_permission_overrides")
            .select("category, scope_key, permission_key, allowed")
            .eq("staff_id", staff_id)
            .eq("company_id", company_id)
          if (overrideError) throw overrideError
          ;(overrideRows || []).forEach(({ category, scope_key, permission_key, allowed }) => {
            overrides[permKey(category, scope_key, permission_key)] = allowed
          })
        }

        const resolved = { ...base, ...overrides }
        if (isSuspended) Object.keys(resolved).forEach((k) => { resolved[k] = false })

        if (!cancelled) setPermissions(resolved)
      } catch (err) {
        console.error("Error resolving permissions:", err)
        if (!cancelled) { setError(err.message); setPermissions({}) }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }
    resolve()
    return () => { cancelled = true }
  }, [accessLevel, staff_id, company_id, isSuspended, isOwner])

  const value = useMemo(() => {
    // 'manage' implies every other verb, matching the backend has_permission()
    const checkOne = (scopeKey, permissionKey, category = "core") => {
      if (isOwner) return true
      if (isSuspended) return false
      return (
        permissions[permKey(category, scopeKey, permissionKey)] === true ||
        permissions[permKey(category, scopeKey, "manage")] === true
      )
    }
    return {
      permissions,
      isLoading,
      error,
      isOwner,
      isSuspended,
      accessLevel,
      accessLevelScope,
      branchId,
      isCompanyLevel: accessLevelScope === "company",
      isBranchLevel: accessLevelScope === "branch",
      hasPermission: (scopeKey, permissionKey, category = "core") => checkOne(scopeKey, permissionKey, category),
      // Each check is { scopeKey, permissionKey, category? }
      hasAnyPermission: (checks = []) => (isOwner ? true : isSuspended ? false : checks.some((c) => checkOne(c.scopeKey, c.permissionKey, c.category))),
      hasAllPermissions: (checks = []) => (isOwner ? true : isSuspended ? false : checks.every((c) => checkOne(c.scopeKey, c.permissionKey, c.category))),
    }
  }, [permissions, isLoading, error, isOwner, isSuspended, accessLevel, accessLevelScope, branchId])

  return <AccessContext.Provider value={value}>{children}</AccessContext.Provider>
}

export function useAccess() {
  const value = useContext(AccessContext)
  if (!value) throw new Error("useAccess must be used within AccessProvider (inside the company layout)")
  return value
}

export default useAccess
