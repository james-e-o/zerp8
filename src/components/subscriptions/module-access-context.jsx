"use client"

import { createContext, useContext, useMemo } from "react"

const FULL = { level: "full", readOnly: false, reason: null, graceEndsAt: null, moduleKey: null, moduleName: null }

const ModuleAccessContext = createContext(FULL)

// Wraps one module. `access` is what getBranchModuleAccessServer returned to the layout.
export function ModuleAccessProvider({ access, moduleKey, moduleName, children }) {
  const value = useMemo(
    () => ({
      level: access?.level ?? "full",
      readOnly: access?.level === "read_only",
      reason: access?.reason ?? null,
      graceEndsAt: access?.graceEndsAt ?? null,
      moduleKey: moduleKey ?? null,
      moduleName: moduleName ?? null,
    }),
    [access?.level, access?.reason, access?.graceEndsAt, moduleKey, moduleName]
  )
  return <ModuleAccessContext.Provider value={value}>{children}</ModuleAccessContext.Provider>
}

// { level, readOnly, reason, graceEndsAt }. Use `readOnly` to disable buttons; the database
// still refuses the save, so this is only for a clean screen.
export function useModuleAccess() {
  return useContext(ModuleAccessContext)
}