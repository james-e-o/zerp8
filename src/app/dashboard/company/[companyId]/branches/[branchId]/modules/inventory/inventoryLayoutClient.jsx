"use client"

import ModuleShell from "@/components/subscriptions/module-shell"

// The frame, sidebar, header and the single access banner all live in ModuleShell.
export default function InventoryLayoutClient({ params, title, items, basePath, profile, company, branch, access, children }) {
  return (
    <ModuleShell
      params={params}
      title={title}
      items={items}
      basePath={basePath}
      profile={profile}
      company={company}
      branch={branch}
      access={access}
      moduleKey="inventory"
      contentScroll="auto"
    >
      {children}
    </ModuleShell>
  )
}
